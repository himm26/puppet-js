// Press, write, unlock: a fingertip on a button, a pen tip tracing a line on a surface, a key tip into a lock. Each is a few
// beats, each beat a key on the arm channel built from reach: the point of the hand (index, or `tip` on the held thing) is
// aimed at the target and the target moves a little (in and out along the reach line, along the surface) as the beat goes.
//
// Targets are scene points, read as pickUp reads them: a 2D point is in his mid-plane (px), or on the ground with a camera;
// a 3D point is [x, y, depth] in px, or [X, Y up, Z] in metres with a camera.

import {Side} from '../../body/pose';
import {Thing} from '../../draw/grips';
import {V3, add3, sub3, mul3, norm3, clamp, cross3, dot3} from '../../math';
import {personHeight, solve} from '../../body/skeleton';
import {withArm} from '../env';
import {Act, ArmOut, Env, Pt} from '../env';
import {unknownName, outOfRange} from '../names';
import {Lock} from './follow';
import {reachAct, lowAct, restAct} from './arms';
import {aimHand, aimPalm} from './aim';
import {pointIn} from '../../draw/points';
import {applyFollow} from './follow';
import {surfaceAt} from './pick';
import {ease} from '../kit';
import type {ValueInfo} from '../beats';

export type TouchKind = 'press' | 'write' | 'unlock';

/** The surface a pen writes on: where the line starts, which way it runs and which way is out of the surface. */
export type Surface = {
  /** Where the tip first touches (a scene point). */
  at: Pt;
  /** The direction of the line, a scene vector (default screen right [1, 0]; with a camera [1, 0, 0]). Lies in the surface. */
  along?: V3 | [number, number];
  /** Which way is out of the surface (default up: [0, -1] in px, [0, 1, 0] with a camera, a desk top). The tip stays in the plane through `at` square to it. */
  normal?: V3 | [number, number];
};

/** What the three moves take besides their beats. */
export type TouchOpts = {
  /** press, unlock: where the button / the lock is (a scene point). */
  at?: Pt;
  /** write: the surface. */
  on?: Surface;
  /** The grip the held thing is held by (default its first). */
  by?: string;
  /** The point on the held thing that lands on the target (default 'tip'). */
  point?: string;
  /** write: how far the wrist sits above the surface, cm (default 3.5): the heel of the hand rests near the paper, the forearm low, and the wrist bends to keep it there while the tip goes where it must. false: the hand floats. */
  heel?: number | false;
  /** write: what the other hand does (default 'paper'): lies flat on the surface beside the line; 'rest' lies relaxed on the desk further back; false leaves it alone. */
  other?: 'paper' | 'rest' | false;
  /** write, unlock: tilt of the held thing, degrees, + = its tip leans forward, the way he faces (defaults: pen 60, leaning back over the knuckles toward his shoulder; key 90, level with the lock). */
  angle?: number;
  /** 0..1: how much the body helps the reach (default 1). */
  follow?: number;
  lock?: Lock[];
  /** false: he does not look at the target (default: he looks at it, unless the scene set a look). */
  look?: boolean;
  reach?: {dur?: number; follow?: number; gap?: number};
  push?: {dur?: number; depth?: number | ((u: number) => number)};
  write?: {dur?: number; width?: number; loops?: number; size?: number};
  insert?: {dur?: number};
  turn?: {dur?: number; degrees?: number | ((u: number) => number)};
  pull?: {dur?: number};
  back?: {dur?: number};
};

export const TOUCH_BEATS: Record<TouchKind, string[]> = {press: ['reach', 'push', 'back'], write: ['reach', 'write', 'back'], unlock: ['reach', 'insert', 'turn', 'pull', 'back']};
export const TOUCH_DEFAULTS: Record<TouchKind, Record<string, number>> = {
  press: {reach: 16, push: 8, back: 16},
  write: {reach: 16, write: 48, back: 16},
  unlock: {reach: 16, insert: 10, turn: 18, pull: 10, back: 16},
};
const DEFAULT_VALUES: Record<TouchKind, Record<string, Record<string, number>>> = {
  press: {reach: {follow: 1}, push: {depth: 1}},
  write: {reach: {follow: 1}, write: {width: 8, loops: 6, size: 0.4}},
  unlock: {reach: {follow: 1, gap: 3}, turn: {degrees: 90}},
};
const dur = (what: string, example: number, text: string): ValueInfo => ({description: text, units: 'frames', range: [1, what === 'write' ? 300 : 90], example});
const follow: ValueInfo = {description: 'How much the body helps the reach (0 = the arm alone).', units: 'share, 0..1', range: [0, 1], example: 0.5};
export const TOUCH_VALUES: Record<TouchKind, Record<string, Record<string, ValueInfo>>> = {
  press: {
    reach: {dur: dur('reach', 20, 'How long the fingertip takes to get to the button.'), follow},
    push: {
      dur: dur('push', 10, 'How long the push takes, in and out again. The fingertip is on the button throughout.'),
      depth: {description: 'How far the fingertip goes in, along the line from his shoulder to the button; or a function of the beat\'s progress 0..1 giving it.', units: 'centimetres', range: [0, 5], example: 1.5},
    },
    back: {dur: dur('back', 20, 'How long the arm takes to come back to the body.')},
  },
  write: {
    reach: {dur: dur('reach', 20, 'How long the pen tip takes to get to the surface.'), follow},
    write: {
      dur: dur('write', 60, 'How long the writing lasts: the tip moves along the line in small loops, in the surface.'),
      width: {description: 'How far along the line the writing runs (a few words\' width).', units: 'centimetres', range: [1, 40], example: 10},
      loops: {description: 'How many small loops the tip makes along the way.', units: 'loops', range: [1, 40], example: 8},
      size: {description: 'How big each loop is (its radius).', units: 'centimetres', range: [0, 3], example: 0.5},
    },
    back: {dur: dur('back', 20, 'How long the hand takes to lift the pen away and come back to low in front.')},
  },
  unlock: {
    reach: {
      dur: dur('reach', 20, 'How long the key tip takes to get to the lock.'), follow,
      gap: {description: 'How far in front of the lock the key tip stops, along the line from his shoulder to the lock, before it goes in.', units: 'centimetres', range: [0.5, 10], example: 4},
    },
    insert: {dur: dur('insert', 12, 'How long the key takes to go in, along its own axis.')},
    turn: {
      dur: dur('turn', 20, 'How long the key takes to turn and turn back (it holds in between).'),
      degrees: {description: 'How far the key turns about its own axis; or a function of the beat\'s progress 0..1 giving it.', units: 'degrees', range: [-180, 180], example: 90},
    },
    pull: {dur: dur('pull', 12, 'How long the key takes to come out.')},
    back: {dur: dur('back', 20, 'How long the hand takes to come back to low in front.')},
  },
};
export const touchBuiltIn = (kind: TouchKind, beat: string, path: string): string =>
  path === 'dur' ? String(TOUCH_DEFAULTS[kind][beat]) : String(DEFAULT_VALUES[kind][beat]?.[path] ?? '');

/** The frames of each beat relative to the call's start, and the length. */
export const touchTimes = (kind: TouchKind, o: TouchOpts) => {
  const b: Record<string, number> = {}, d: Record<string, number> = {};
  let t = 0;
  for (const n of TOUCH_BEATS[kind]) {
    const v = (o as Record<string, {dur?: number} | undefined>)[n];
    d[n] = Math.max(1, Math.round(v?.dur ?? TOUCH_DEFAULTS[kind][n]));
    b[n] = t; t += d[n];
  }
  return {beats: b, durs: d, length: t};
};

/** Throw for an unknown option or beat value, a missing target or a number out of range (plan-1 style). */
export const checkTouch = (kind: TouchKind, o: TouchOpts, frame: number) => {
  const allowed = [kind === 'write' ? 'on' : 'at', 'by', 'point', 'follow', 'lock', 'look', ...(kind === 'press' ? [] : ['angle']), ...(kind === 'write' ? ['heel', 'other'] : []), ...TOUCH_BEATS[kind]];
  for (const k of Object.keys(o)) if (!allowed.includes(k)) unknownName(`${kind} option`, k, allowed, kind, frame);
  if (kind === 'write') {
    if (o.other !== undefined && o.other !== false && !['paper', 'rest'].includes(o.other)) unknownName('write other', o.other, ['paper', 'rest', 'false'], kind, frame);
    if (typeof o.heel === 'number' && !(o.heel >= 0 && o.heel <= 15)) outOfRange('heel', o.heel, 0, 15, kind, frame);
    if (!o.on || !o.on.at) throw new Error(`write() at frame ${frame}: on is missing. Say where the pen touches: on: {at: [x, y], along?: [dx, dy], normal?: [nx, ny]} (a scene point on the surface, the way the line runs, the way out of the surface).`);
    for (const k of Object.keys(o.on)) if (!['at', 'along', 'normal'].includes(k)) unknownName('write surface option', k, ['at', 'along', 'normal'], kind, frame);
  } else if (!o.at) throw new Error(`${kind}() at frame ${frame}: at is missing. Say where the ${kind === 'press' ? 'button' : 'lock'} is: at: [x, y] (a scene point; metres [X, Z] on the ground with a camera).`);
  for (const b of TOUCH_BEATS[kind]) {
    const v = (o as Record<string, unknown>)[b];
    if (v === undefined) continue;
    if (!v || typeof v !== 'object') throw new Error(`${kind}() at frame ${frame}: ${b} takes values, like {dur: 20}; got ${JSON.stringify(v)}.`);
    const vals = TOUCH_VALUES[kind][b];
    for (const [k, x] of Object.entries(v)) {
      const info = vals[k] ?? unknownName(`${b} value`, k, Object.keys(vals), kind, frame);
      if (typeof x === 'number') { const [lo, hi] = info.range as [number, number]; if (!(x >= lo && x <= hi)) outOfRange(`${b}.${k}`, x, lo, hi, kind, frame); }
    }
  }
};

/** Scene units in a centimetre: metres with a camera, px otherwise (a 1.7 m person standing `scale` px a head). */
export const cmIn = (env: Env) => (env.place.cam ? 0.01 : (env.place.scale * personHeight(env.body)) / 170);

const v3 = (env: Env, v: V3 | [number, number] | undefined, dflt: V3): V3 => (v ? (v.length === 3 ? v : [v[0], v[1], 0]) : dflt);

/** A hand on the target, reaching with the point `what`, the target nudged by `push` (cm along the reach line) and the held thing rolled by `roll`. */
type Reaching = {side: Side; call: string; frame: number; what: 'index' | string; held?: string; by?: string; angle?: number; follow?: number; lock?: Lock[]};
const touching = (r: Reaching, target: (env: Env, f: number) => V3, push: (f: number) => number, roll?: (f: number) => number): Act<ArmOut> => (t, f, env, from) => {
  const hand = r.what === 'index' ? aimHand('index') : aimHand(r.what, 'grip');
  const out = reachAct(r.side, (ff) => target(env, ff), hand, () => r.held, r.follow, {lock: r.lock, call: `${r.call}('${r.side}')`, frame: r.frame, with: r.what, held: r.held, by: r.by, ...(r.angle !== undefined ? {angle: r.angle} : {}), push, ...(roll ? {roll} : {})})(t, f, env, from);
  return r.held ? {...out, by: r.by, src: {call: r.call, frame: r.frame}} : out;
};

/**
 * A hand that rests on the surface: keep the wrist `cm` above the plane (through `plan.c0`, out along `plan.n`, character space)
 * by bending the wrist, with the point of the hand (the pen tip) still on its target. The bend is found by bisection: the fingers
 * point more steeply down as the wrist bends toward the palm, so the wrist height changes steadily with it.
 */
const restHeel = (out: ArmOut, env: Env, f: number, side: Side, plan: {c0: V3; n: V3}, cm: number): ArmOut => {
  if (!out.aim || !out.aim.holding || !('to' in out.limb)) return out;
  const lim = out.limb, pole: V3 = [-0.1, -1, (side === 'L' ? 1 : -1) * 0.3], base = env.bodyAt(f).pose, posed = applyFollow(env.body, base, out.body);
  const h0 = {thing: out.aim.holding.thing, by: out.aim.holding.by, level: 1, angle: out.aim.holding.angle, turn: out.aim.holding.turn}, k = 170 / personHeight(env.body);
  const eval1 = (w: number) => {
    const hand = {...out.hand, wrist: w};
    const to = aimPalm(env, posed, side, out.aim!.target, lim.to, (x) => ({to: x, pole}), hand, h0, out.aim!.what);
    const r = solve(env.body, withArm(posed, side, {to, pole}, hand), env.place);
    return {to, hand, h: dot3(sub3(r.j[side === 'L' ? 'wristL' : 'wristR'], plan.c0), plan.n) * k};
  };
  let lo = -60, hi = 60, a = eval1(lo), b = eval1(hi);
  const up = b.h >= a.h;
  if ((up && cm <= a.h) || (!up && cm >= a.h)) b = a; else if ((up && cm >= b.h) || (!up && cm <= b.h)) a = b;
  else for (let i = 0; i < 10; i++) { const m = eval1((lo + hi) / 2); if ((m.h < cm) === up) { lo = (lo + hi) / 2; a = m; } else { hi = (lo + hi) / 2; b = m; } }
  const best = Math.abs(a.h - cm) <= Math.abs(b.h - cm) ? a : b;
  // Polish the aim at the chosen bend; a bend the arm cannot make with the tip on target is not used (the plain reach stands).
  const to = aimPalm(env, posed, side, out.aim.target, best.to, (x) => ({to: x, pole}), best.hand, h0, out.aim.what);
  const r = solve(env.body, withArm(posed, side, {to, pole}, best.hand), env.place), at = pointIn(r, side, best.hand, h0, out.aim.what);
  if (Math.hypot(...sub3(at, out.aim.target) as V3) * k > 0.3) return out;
  return {...out, limb: {to, pole}, hand: best.hand};
};

/** The built-in beats as arm keys: [frame, dur, act] for the arm channel of `side`, plus what the hand does at the end. */
export type TouchKey = {side: Side; at: number; dur: number; act: Act<ArmOut>};
export const touchKeys = (kind: TouchKind, side: Side, start: number, name: string | undefined, o: TouchOpts, call: string): TouchKey[] => {
  const T = touchTimes(kind, o), B = (n: string) => start + T.beats[n];
  const r: Reaching = {side, call, frame: start, what: kind === 'press' ? 'index' : o.point ?? 'tip', held: name, by: o.by, angle: kind === 'press' ? undefined : o.angle ?? (kind === 'write' ? 60 : 90), follow: o.reach?.follow ?? o.follow, lock: o.lock};
  const spot = (env: Env, f: number) => surfaceAt(env, f, (kind === 'write' ? o.on!.at : o.at!));
  const u = (n: string) => (f: number) => clamp((f - B(n)) / T.durs[n]);
  const home = (): Act<ArmOut> => (kind === 'press' || !name ? restAct(side) : (t, f, env, from, under) => ({...lowAct(side, name)(t, f, env, from, under), by: o.by, src: {call, frame: start}}));
  const keys: TouchKey[] = [];
  const put = (n: string, d: number, act: Act<ArmOut>) => keys.push({side, at: B(n), dur: d, act});
  if (kind === 'press') {
    const depth = o.push?.depth ?? DEFAULT_VALUES.press.push.depth;
    put('reach', T.durs.reach, touching(r, spot, () => 0));
    // In and out along the reach line, the fingertip on the button throughout.
    put('push', 1, touching(r, spot, (f) => (typeof depth === 'function' ? depth(u('push')(f)) : depth * Math.sin(Math.PI * u('push')(f)))));
  } else if (kind === 'write') {
    const w = o.write ?? {}, width = w.width ?? DEFAULT_VALUES.write.write.width, loops = w.loops ?? DEFAULT_VALUES.write.write.loops, size = w.size ?? DEFAULT_VALUES.write.write.size;
    const heel = o.heel === undefined ? 3.5 : o.heel;
    const plan = (env: Env, f: number) => {
      const p = solve(env.body, env.bodyAt(f).pose, env.place), s = o.on!, cam = !!env.place.cam, base = spot(env, f);
      const normal = norm3(v3(env, s.normal, cam ? [0, 1, 0] : [0, -1, 0]));
      const c0 = p.fromWorld(base), n = norm3(sub3(p.fromWorld(add3(base, mul3(normal, cmIn(env)))), c0));
      return {p, c0, n, normal};
    };
    const hand = (act: Act<ArmOut>): Act<ArmOut> => (t, f, env, from, under) => {
      const out = act(t, f, env, from, under);
      return heel === false ? out : restHeel(out, env, f, side, plan(env, f), heel);
    };
    put('reach', T.durs.reach, hand(touching(r, spot, () => 0)));
    // The tip runs along the line with small loops, all in the surface: offsets only along `along` and the third axis of the plane.
    const scribble = (env: Env, f: number): V3 => {
      const s = o.on!, base = spot(env, f), cam = !!env.place.cam;
      const along = norm3(v3(env, s.along, [1, 0, 0])), normal = norm3(v3(env, s.normal, cam ? [0, 1, 0] : [0, -1, 0]));
      const side3 = norm3(cross3(normal, along)), k = cmIn(env), x = u('write')(f), phi = 2 * Math.PI * loops * x;
      return add3(base, add3(mul3(along, (width * x + size * Math.cos(phi) - size) * k), mul3(side3, size * Math.sin(phi) * k)));
    };
    put('write', 1, hand(touching(r, scribble, () => 0)));
    // The other hand lies on the paper beside the line (or rests on the desk) while he writes, and goes home with the pen hand.
    if (o.other !== false) {
      const other: Side = side === 'L' ? 'R' : 'L', rest = o.other === 'rest';
      const pad = (env: Env, f: number): V3 => {
        const s = o.on!, base = spot(env, f), cam = !!env.place.cam;
        const along = norm3(v3(env, s.along, [1, 0, 0])), normal = norm3(v3(env, s.normal, cam ? [0, 1, 0] : [0, -1, 0])), across = norm3(cross3(normal, along)), k = cmIn(env);
        // Beside the line, a little behind where the tip starts, toward the other hand's side; resting: further back. The palm sits a hand's thickness up.
        const left = solve(env.body, env.bodyAt(f).pose, env.place).dirToScene([0, 0, 1]), sideways = (dot3(across, left) >= 0 ? 1 : -1) * (other === 'L' ? 1 : -1);
        const spotAt = add3(add3(add3(base, mul3(along, (rest ? -22 : -8) * k)), mul3(across, sideways * (rest ? 4 : 7) * k)), mul3(normal, 1.5 * k));
        // A plain reach puts the palm half a hand short of the point along his shoulder line: aim half a hand past, so the palm itself lies there.
        const q = solve(env.body, env.bodyAt(f).pose, env.place), c = q.fromWorld(spotAt), sh = q.j[other === 'L' ? 'shoulderL' : 'shoulderR'];
        return q.toWorld(add3(c, mul3(norm3(sub3(c, sh)), env.body.hand * 0.5)));
      };
      const flat = {pose: rest ? 'relaxed' : 'open', wrist: 0} as const;
      const lay = (): Act<ArmOut> => (t, f, env, from) => reachAct(other, (ff) => pad(env, ff), flat, () => undefined, o.reach?.follow ?? o.follow, {lock: o.lock, call: `${call}('${other}')`, frame: start})(t, f, env, from);
      keys.push({side: other, at: B('reach'), dur: T.durs.reach, act: lay()}, {side: other, at: B('back'), dur: T.durs.back, act: restAct(other)});
    }


  } else {
    const gap = o.reach?.gap ?? DEFAULT_VALUES.unlock.reach.gap, deg = o.turn?.degrees ?? DEFAULT_VALUES.unlock.turn.degrees;
    put('reach', T.durs.reach, touching(r, spot, () => -gap));
    // In along the key's axis (the reach line), turn, turn back, out.
    put('insert', 1, touching(r, spot, (f) => -gap * (1 - ease.inOut(u('insert')(f)))));
    // Turn to the angle, hold, and back (the middle fifth holds).
    const roll = (f: number) => { const x = u('turn')(f), k = x < 0.4 ? ease.inOut(x / 0.4) : x > 0.6 ? ease.inOut((1 - x) / 0.4) : 1; return typeof deg === 'function' ? deg(x) : deg * k; };
    put('turn', 1, touching(r, spot, () => 0, roll));
    put('pull', 1, touching(r, spot, (f) => -gap * ease.inOut(u('pull')(f))));
  }
  const last = TOUCH_BEATS[kind][TOUCH_BEATS[kind].length - 1];
  put(last, T.durs[last], home());
  return keys;
};

export type {Thing};
