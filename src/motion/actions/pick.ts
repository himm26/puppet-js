// Picking a thing up and putting it down, one hand or both. A pick-up is three beats (reach, grip, lift), a put-down three
// (lower, release, back). Each beat is a key on the arm channel (the hand reaching, the hand closing on one frame, the
// thing coming in to the carry spot) built from the same acts a scene uses: reach, the two-handed hold and the arm.
//
// `from` and `to` name where the thing lies: the surface point under it (a scene point: px, or metres with a camera, where
// a 2D point is on the ground, at the ground's height there). The thing's drawing origin sits `Thing.base` above it.

import {Side, Hand} from '../../body/pose';
import {Thing} from '../../draw/grips';
import {solve} from '../../body/skeleton';
import {V3, mul3, clamp} from '../../math';
import {Act, ArmOut, Env, Pt, sgn} from '../env';
import {checkName, unknownName, outOfRange} from '../names';
import {Lock} from './follow';
import {reachAct} from './arms';
import {pairAct, PairOpts} from './pair';
import {aimHand, aimPalm} from './aim';
import {applyFollow} from './follow';
import {placedIn} from '../../draw/points';
import type {ValueInfo} from '../beats';

/** What a pick-up or put-down takes besides its beats. */
export type PickOpts = {
  /** pickUp: the surface point the thing lies on. putDown: use `to`. */
  from?: Pt;
  /** putDown: the surface point the thing is set down on. */
  to?: Pt;
  /** The grip to hold it by: a name for one hand, [left, right] for both (default: its first grip, or 'L' and 'R'). */
  by?: string | [string, string];
  /** 0..1: how much the body helps the reach (default 1). */
  follow?: number;
  lock?: Lock[];
  /** false: he does not look at the thing (default: he looks at it while reaching and lowering, unless the scene set a look). */
  look?: boolean;
  /** Beat values. A beat takes the values below; `to` may be a function of the beat's progress. */
  reach?: {dur?: number; follow?: number};
  grip?: {dur?: number};
  lift?: {dur?: number; to?: V3 | ((u: number) => V3)};
  lower?: {dur?: number; follow?: number};
  release?: {dur?: number};
  back?: {dur?: number};
};

const num = (n: number) => String(n);
/** The built-in values, and the beat list's words for them (beats.ts reads these). */
export const PICK_DEFAULTS = {reach: 16, grip: 14, lift: 16, lower: 16, release: 14, back: 16};
export const PICK_VALUES: Record<'pickUp' | 'putDown', Record<string, Record<string, ValueInfo>>> = {
  pickUp: {
    reach: {
      dur: {description: 'How long the hand takes to get to the thing. The body helps (squats for the floor) as for reach.', units: 'frames', range: [2, 90], example: 20},
      follow: {description: 'How much the body helps the reach (0 = the arm alone).', units: 'share, 0..1', range: [0, 1], example: 0.5},
    },
    grip: {dur: {description: 'How long the hand stays closed on the thing before it lifts. The thing is his from the first of these frames.', units: 'frames', range: [1, 60], example: 6}},
    lift: {
      dur: {description: 'How long the thing takes to come in to the carry spot.', units: 'frames', range: [2, 90], example: 20},
      to: {description: 'Where the thing is carried to, in chest space [forward, up, toward the hand\'s side] in arm lengths (for both hands [forward, up, left]); or a function of the beat\'s progress 0..1 giving that.', units: 'arm lengths', range: [-2, 2], example: [0.62, -0.95, 0.2], list: true},
    },
  },
  putDown: {
    lower: {
      dur: {description: 'How long the thing takes to go down to where it is set.', units: 'frames', range: [2, 90], example: 20},
      follow: {description: 'How much the body helps the reach (0 = the arm alone).', units: 'share, 0..1', range: [0, 1], example: 0.5},
    },
    release: {dur: {description: 'How long the hand stays on the thing before it lets go. The thing is let go on the first of these frames.', units: 'frames', range: [1, 60], example: 6}},
    back: {dur: {description: 'How long the arm takes to go back to the body.', units: 'frames', range: [2, 90], example: 20}},
  },
};
export const PICK_BEATS = {pickUp: ['reach', 'grip', 'lift'], putDown: ['lower', 'release', 'back']} as const;
export const builtInPick = (path: string): string => num(PICK_DEFAULTS[path.split('.')[0] as keyof typeof PICK_DEFAULTS] ?? 0);

/** The frames of each beat of a pick-up or put-down, relative to its start, and its length. */
export const pickTimes = (kind: 'pickUp' | 'putDown', o: PickOpts) => {
  const d = (b: {dur?: number} | undefined, k: keyof typeof PICK_DEFAULTS) => Math.max(1, Math.round(b?.dur ?? PICK_DEFAULTS[k]));
  if (kind === 'pickUp') {
    const r = d(o.reach, 'reach'), g = d(o.grip, 'grip'), l = d(o.lift, 'lift');
    return {beats: {reach: 0, grip: r, lift: r + g} as Record<string, number>, length: r + g + l, a: r, b: g, c: l};
  }
  const r = d(o.lower, 'lower'), g = d(o.release, 'release'), l = d(o.back, 'back');
  return {beats: {lower: 0, release: r, back: r + g} as Record<string, number>, length: r + g + l, a: r, b: g, c: l};
};

/** Throw for a beat name or a value outside its range (plan-1 style); `call`/`frame`: where it was asked. */
export const checkPick = (kind: 'pickUp' | 'putDown', o: PickOpts, frame: number) => {
  const allowed = ['from', 'to', 'by', 'follow', 'lock', 'look', ...PICK_BEATS[kind]], call = kind;
  for (const k of Object.keys(o)) if (!allowed.includes(k)) unknownName(`${call} option`, k, allowed, call, frame);
  if (kind === 'pickUp' && o.from === undefined) throw new Error(`pickUp() at frame ${frame}: from is missing. Say where the thing lies: from: [x, y] (the surface point under it; metres [X, Z] on the ground with a camera).`);
  if (kind === 'putDown' && o.to === undefined) throw new Error(`putDown() at frame ${frame}: to is missing. Say where to set it down: to: [x, y] (the surface point; metres [X, Z] on the ground with a camera).`);
  for (const b of PICK_BEATS[kind]) {
    const v = (o as Record<string, unknown>)[b];
    if (v === undefined) continue;
    if (!v || typeof v !== 'object') throw new Error(`${call}() at frame ${frame}: ${b} takes values, like {dur: 20}; got ${JSON.stringify(v)}.`);
    const vals = PICK_VALUES[kind][b];
    for (const [k, x] of Object.entries(v)) {
      const info = vals[k] ?? unknownName(`${b} value`, k, Object.keys(vals), call, frame);
      if (typeof x === 'number') { const [lo, hi] = info.range as [number, number]; if (!(x >= lo && x <= hi)) outOfRange(`${b}.${k}`, x, lo, hi, call, frame); }
    }
  }
};

/** The grips for the sides asked, checked: for one hand its grip (default the first), for both 'L' and 'R'. */
export const pickGrips = (things: Record<string, Thing> | undefined, name: string, side: Side | 'both', by: PickOpts['by'], call: string, frame: number): {thing: Thing; by: string | undefined | [string, string]} => {
  if (!things || !Object.keys(things).length)
    throw new Error(`${call}() at frame ${frame}: this character does not know any things yet, so it cannot find the grips of ${JSON.stringify(name)}. Tell it first: kai.things({${name}}) (the same things you give heldIn).`);
  const thing = things[name] ?? unknownName('thing', name, Object.keys(things), call, frame);
  const names = Object.keys(thing.grips);
  if (side === 'both') {
    if (by !== undefined && !(Array.isArray(by) && by.length === 2)) throw new Error(`${call}() at frame ${frame}: by must be two grip names, [left hand, right hand], for both hands; got ${JSON.stringify(by)}. Allowed grips: ${names.map((g) => `'${g}'`).join(', ')}.`);
    const pick = (given: string | undefined, s: Side): string => {
      if (given !== undefined) return checkName('grip', given, names, call, frame);
      if (!names.includes(s)) throw new Error(`${call}() at frame ${frame}: ${JSON.stringify(name)} has no grip '${s}' for the ${s === 'L' ? 'left' : 'right'} hand. Name the grips: by: [left, right]. Allowed grips: ${names.map((g) => `'${g}'`).join(', ')}.`);
      return s;
    };
    return {thing, by: [pick((by as [string, string] | undefined)?.[0], 'L'), pick((by as [string, string] | undefined)?.[1], 'R')]};
  }
  if (by !== undefined && typeof by !== 'string') throw new Error(`${call}() at frame ${frame}: by must be one grip name for one hand; got ${JSON.stringify(by)}. Allowed grips: ${names.map((g) => `'${g}'`).join(', ')}.`);
  return {thing, by: by === undefined ? undefined : checkName('grip', by, names, call, frame)};
};

// ---- Where things lie, in the scene's own units ----

/** The surface point as a scene point: a 2D point is in his mid-plane (px), or on the ground (metres) with a camera. */
export const surfaceAt = (env: Env, f: number, pt: Pt): V3 => {
  if (pt.length === 3) return pt;
  if (env.place.cam) return [pt[0], env.place.ground?.heightAt(pt[0], pt[1]) ?? 0, pt[1]];
  return [pt[0], pt[1], solve(env.body, env.bodyAt(f).pose, env.place).s.chest[2]];
};
/** Scene units per drawing unit, and which way up goes (+1 for metres, -1 for px). */
const unitsOf = (env: Env) => (env.place.cam ? {u: env.place.cam.mph / 100, up: 1} : {u: env.place.scale / 100, up: -1});
/** The thing's drawing origin: `base` above the surface point. */
export const originAt = (env: Env, f: number, pt: Pt, thing: Thing): V3 => {
  const s = surfaceAt(env, f, pt), k = unitsOf(env);
  return [s[0], s[1] + k.up * (thing.base ?? 0) * k.u, s[2]];
};
/** A point of the drawing, given by its units from the origin, for a thing lying upright, in the scene's units. */
export const onLying = (env: Env, origin: V3, p: [number, number]): V3 => {
  const k = unitsOf(env);
  return [origin[0] + p[0] * k.u, origin[1] - k.up * p[1] * k.u, origin[2]];
};

// ---- The beats as arm acts ----

/** What one hand does in a beat: reach the thing's grip with the hand `hand`, holding `held` or not. */
const oneHand = (side: Side, grabbed: boolean, spot: Pt, nameOf: (from: () => ArmOut) => string, by: string | undefined, hand: 'open' | 'grip', o: PickOpts, follow: number | undefined, call: string, frame: number, window?: [number, number]): Act<ArmOut> => (t, f, env, from) => {
  const name = nameOf(from), thing = env.things![name], g = thing.grips[by ?? Object.keys(thing.grips)[0]];
  // A small thing held in the fingertips is taken in a pinch; the rest in the palm.
  const pinch = g.in === 'tips';
  const hd: Hand = pinch ? aimHand('pinch') : {pose: hand, wrist: 0};
  // The grip is where the drawing has it; if the hand draws the thing mirrored (a mug's handle on the other side), the other side.
  const target = (mirror: boolean) => (ff: number) => onLying(env, originAt(env, ff, spot, thing), [mirror ? -g.at[0] : g.at[0], g.at[1]]);
  const go = (mirror: boolean) => reachAct(side, target(mirror), hd, () => (grabbed ? name : undefined), follow, {lock: o.lock, call: `${call}('${side}')`, frame, ...(pinch ? {with: 'pinch', held: grabbed ? name : undefined} : {})})(t, f, env, from);
  let out = go(false);
  // In the palm: the grip's seat in the hand (not the palm) lands on the grip, so the thing is where the scene drew it.
  let res = out;
  if (!pinch && 'to' in out.limb) {
    const base = env.bodyAt(f).pose, holding = {thing, by, level: 1};
    const seat = (o2: ArmOut, mirror: boolean) => {
      const at = solve(env.body, base, env.place).fromWorld(target(mirror)(f)), pole = (o2.limb as {pole?: V3}).pole;
      return {at, to: aimPalm(env, applyFollow(env.body, base, o2.body), side, at, (o2.limb as {to: V3}).to, (x) => ({to: x, pole}), o2.hand, holding, 'seat')};
    };
    let m = false, s1 = seat(out, false);
    // Does the hand there draw it mirrored? Then it takes the grip on the other side of the drawing.
    const probe = solve(env.body, {...applyFollow(env.body, base, out.body), ...(side === 'L' ? {armL: {to: s1.to, pole: (out.limb as {pole?: V3}).pole}, handL: out.hand} : {armR: {to: s1.to, pole: (out.limb as {pole?: V3}).pole}, handR: out.hand})}, env.place);
    if (placedIn(probe, side, out.hand, holding).mirror) { m = true; out = go(true); s1 = seat(out, true); }
    // The miss report checks the grip's seat against the grip on the thing (not the palm).
    res = {...out, limb: {...out.limb, to: s1.to}, ...(out.aim ? {aim: grabbed ? {...out.aim, what: 'seat', target: s1.at, holding: {thing, by}} : {...out.aim, target: s1.to}} : {})};
    void m;
  }
  if (window && !(t >= window[0] && t <= window[1])) { const waiting = res.aim ? {...res, aim: {...res.aim, wait: true}} : res; return grabbed ? {...waiting, by, src: {call, frame}} : waiting; }
  return grabbed ? {...res, by, src: {call, frame}} : res;
};

/** The thing coming in to the carry spot (low in front), the hand closed on it, kept upright. */
const carryOne = (side: Side, name: string, by: string | undefined, to: PickOpts['lift'], dur: number, call: string, frame: number): Act<ArmOut> => (t, f, env) => {
  const g = sgn(side), k = (env.body.upperArm + env.body.forearm) / 1.35, u = clamp(t / dur);
  const at = typeof to?.to === 'function' ? to.to(u) : to?.to ?? [0.62, -0.95, g * 0.26];
  return {limb: {to: mul3(at, k), space: 'chest', pole: [-0.4, -1, g]}, hand: {pose: 'grip', wrist: 0}, held: name, by, src: {call, frame}, level: 1};
};

/** One arm of a two-handed pick-up or put-down: the grips of the thing lying at `spot`, or carried at the chest. */
const pairHand = (side: Side, id: number, nameOf: (from: () => ArmOut) => string, by: [string, string], grab: boolean, where: {spot: Pt} | {chest?: V3 | ((u: number) => V3); dur: number}, o: PickOpts, follow: number | undefined, call: string, frame: number, window?: [number, number]): Act<ArmOut> => (t, f, env, from) => {
  const name = nameOf(from), thing = env.things![name];
  const po: PairOpts = 'spot' in where
    ? {space: 'scene', at: (e: Env, ff: number) => { const s = originAt(e, ff, where.spot, thing); return s; }, follow, lock: o.lock, grab, call: `${call}('both')`}
    : {at: typeof where.chest === 'function' ? where.chest(clamp(t / where.dur)) : where.chest, follow: 0, grab, call: `${call}('both')`};
  const out = pairAct(side, id, name, by, po, frame)(t, f, env, from);
  // The hand is still closing on the grip for a few frames: the miss report waits until it has.
  const noAim = out.aim ? {...out, aim: {...out.aim, wait: true}} : out;
  // While the hand closes on the grip, and as the arm starts to leave, the miss report waits; elsewhere it looks.
  const shown = !window || (t >= window[0] && t <= window[1]) ? out : noAim;
  return grab ? {...shown, src: {call, frame}} : shown;
};

export {oneHand, carryOne, pairHand};
