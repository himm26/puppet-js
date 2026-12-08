// Two-handed hold: one thing placed in front of him, drawn once, each hand on its own grip. The thing is placed first
// (a point and a tilt), then each arm is solved to its grip on it. Follow sees one target, the thing, so a thing set
// low bends knees and hips once, not once per hand.
//
// The thing rides level: it keeps the body's facing and its own tilt, whatever the chest does, and in a walk it takes
// out most of the body's bob (like carry's steady), so a tray stays flat. There is no arm swing: the arms are aimed.

import {Side} from '../../body/pose';
import {Grip, Thing, gripHand} from '../../draw/grips';
import {solve} from '../../body/skeleton';
import {V3, add3, mul3, deg} from '../../math';
import {Act, ArmOut, Env, Pair, Pt, sgn, withArm} from '../env';
import {checkName, unknownName} from '../names';
import {Follow, Lock, followPlan, outOfReach, applyFollow} from './follow';

export type PairOpts = {
  /** The grips to hold it by, [left hand, right hand] (default: the thing's grips named 'L' and 'R'). */
  by?: [string, string];
  /** Where the thing's drawing origin goes: chest space [forward, up, left] (default: in front of the belly), or with space: 'scene' a scene point. */
  at?: V3 | Pt | ((env: Env, f: number) => Pt);
  space?: 'chest' | 'scene';
  /** Turn the thing in its own plane, degrees (+ = the right of the drawing goes up). Default 0. */
  tilt?: number;
  /** 0..1: how much the body helps reach a thing set in the scene (default 1; see reach). */
  follow?: number;
  /** Parts Follow must not move (see reach). */
  lock?: Lock[];
  /** false: the hands go to the grips but nothing is held (reaching for it, or just let go). Default true. */
  grab?: boolean;
  /** The call to name in an out-of-reach error (default hold('both')). */
  call?: string;
};

const SIDES: Side[] = ['L', 'R'];

/** A point of the drawing (px at scale 100, y down) in character space, for a thing at `at` turned by `tilt`. */
export const onThing = (at: V3, tilt: number, p: [number, number]): V3 => {
  const a = deg(tilt), c = Math.cos(a), s = Math.sin(a), x = p[0] / 100, y = -p[1] / 100;
  return [at[0], at[1] + x * s + y * c, at[2] + x * c - y * s];
};

/** The grips a two-handed hold uses, checked: loud errors for a thing or a grip it does not have. */
export const pairGrips = (things: Record<string, Thing> | undefined, name: string, by: [string, string] | undefined, frame: number): {thing: Thing; by: [string, string]} => {
  const call = 'hold', both = "hold('both')";
  if (!things || !Object.keys(things).length)
    throw new Error(`${both} at frame ${frame}: this character does not know any things yet, so it cannot find the grips of ${JSON.stringify(name)}. Tell it first: kai.things({${name}}) (the same things you give heldIn).`);
  const thing = things[name] ?? unknownName('thing', name, Object.keys(things), call, frame);
  if (by !== undefined && !(Array.isArray(by) && by.length === 2 && by.every((x) => typeof x === 'string')))
    throw new Error(`${both} at frame ${frame}: by must be two grip names, [left hand, right hand]; got ${JSON.stringify(by)}. Allowed grips: ${Object.keys(thing.grips).map((g) => `'${g}'`).join(', ')}.`);
  const names = Object.keys(thing.grips);
  const pick = (given: string | undefined, side: Side): string => {
    if (given !== undefined) return checkName('grip', given, names, call, frame);
    if (!names.includes(side))
      throw new Error(`${both} at frame ${frame}: ${JSON.stringify(name)} has no grip '${side}' for the ${side === 'L' ? 'left' : 'right'} hand. Name the grips: by: [left, right]. Allowed grips: ${names.map((g) => `'${g}'`).join(', ')}.`);
    return side;
  };
  return {thing, by: [pick(by?.[0], 'L'), pick(by?.[1], 'R')]};
};

type Plan = {at: V3; tilt: number; grips: Record<Side, V3>; body?: Follow; scene?: boolean};
const plans = new WeakMap<Env, Map<string, Plan>>();

/** Mean of a Follow's size, to choose the one that asks the most of the body. */
const effort = (f: Follow | undefined) => (f ? 100 * Math.abs(f.shrug) + Math.abs(f.push) + Math.abs(f.twist) + Math.abs(f.lean) + Math.abs(f.hinge) + 50 * Math.abs(f.squat) + 50 * Math.abs(f.back) + Math.abs(f.rise) : 0);

/** Where the thing is at frame f, where its two grips are, and what the body does for it (once, for the thing). */
const planFor = (env: Env, f: number, id: number, thing: Thing, by: [string, string], o: PairOpts, frame: number): Plan => {
  let m = plans.get(env);
  if (!m) plans.set(env, (m = new Map()));
  const key = `${id}:${f}`;
  const hit = m.get(key);
  if (hit) return hit;
  const b = env.body, k = (b.upperArm + b.forearm) / 1.35, tilt = o.tilt ?? 0;
  const base = env.bodyAt(f).pose, p = solve(b, base, env.place);
  let at: V3;
  if (o.space === 'scene') {
    // As reach reads a scene point: a 2D point lies in his mid-plane; with a camera, metres.
    const pt = (typeof o.at === 'function' ? o.at(env, f) : o.at ?? [0, 0]) as Pt;
    at = p.fromWorld(pt.length === 3 ? pt : env.place.cam ? [pt[0], p.toWorld(p.j.chest)[1], pt[1]] : [pt[0], pt[1], p.s.chest[2]]);
  } else {
    // Chest space, but level and square to his facing, and riding on the hips: the walk's bob (the hips' rise and fall
    // about their average over a stride or so) is taken out, and the chest's sway and twist do not move it.
    const ds = [-12, -8, -4, 0, 4, 8, 12], hip = (q: ReturnType<typeof solve>) => mul3(add3(q.j.hipL, q.j.hipR), 0.5);
    const h = hip(p);
    let mean = 0;
    for (const d of ds) mean += (d === 0 ? h : hip(solve(b, env.bodyAt(f + d).pose, env.place)))[1] / ds.length;
    const chestUp = p.j.chest[1] - h[1], off = (typeof o.at === 'function' ? undefined : o.at ?? [0.62 * k, -0.6 * k, 0]) as V3;
    at = add3([h[0], mean + Math.max(0, Math.min(chestUp, b.lowerSpine + b.upperSpine)), h[2]], off);
  }
  const grips = {} as Record<Side, V3>;
  SIDES.forEach((s, i) => (grips[s] = onThing(at, tilt, thing.grips[by[i]].at)));
  let body: Follow | undefined;
  if (o.space === 'scene') {
    // The same out-of-reach rule as reach: a grip past nine-tenths of the arm after every stage Follow may use throws.
    const reach = (env.body.upperArm + env.body.forearm) * 0.9;
    const fl = SIDES.map((s) => {
      const pl = followPlan(env, f, s, grips[s], o.follow ?? 1, o.lock);
      if (pl.gap > reach + 1e-6) throw outOfReach(env, f, s, grips[s], pl, reach, {call: o.call ?? "hold('both')", frame, follow: o.follow ?? 1, lock: o.lock, spot: `the thing's ${s === 'L' ? 'left' : 'right'} grip`});
      return pl.body;
    });
    body = effort(fl[0]) >= effort(fl[1]) ? fl[0] : fl[1];
  }
  const out: Plan = {at, tilt, grips, ...(body ? {body} : {}), ...(o.space === 'scene' ? {scene: true} : {})};
  m.set(key, out);
  return out;
};

/** The elbow's way: close in by the ribs when the thing is carried at the chest, out and back (as reach has it) when it is reached for in the scene. */
const pole = (plan: Plan, g: number): V3 => (plan.body !== undefined || plan.scene ? [-0.2, -1, g * 0.8] : [-0.15, -1, g * 0.1]);

/** The palm target that puts the grip's seat on `goal`: solve, see where the seat lands in the hand, move the target by the miss. */
const aim = (env: Env, f: number, side: Side, plan: Plan, grip: Grip, goal: V3): V3 => {
  const b = env.body, g = sgn(side), {shape, c} = gripHand(grip, grip.size / (b.hand * 100));
  const pose = applyFollow(b, env.bodyAt(f).pose, plan.body), a = (g * shape.pro * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
  let to = goal;
  for (let i = 0; i < 4; i++) {
    const r = solve(b, withArm(pose, side, {to, space: 'anchor', pole: pole(plan, g)}, {pose: 'grip', wrist: 0}), env.place);
    const F = r.frames[side === 'L' ? 'handL' : 'handR'], w = r.j[side === 'L' ? 'wristL' : 'wristR'];
    const u = add3(mul3(F.u, ca), mul3(F.l, sa));
    const seat = add3(w, add3(mul3(F.f, c[0] * b.hand), mul3(u, c[1] * b.hand)));
    const miss = [goal[0] - seat[0], goal[1] - seat[1], goal[2] - seat[2]] as V3;
    if (Math.hypot(...miss) < 1e-4) break;
    to = add3(to, miss);
  }
  return to;
};

/** One arm of a two-handed hold. `id` tells this hold's plans from another's; `frame`: the call's scene frame. */
export const pairAct = (side: Side, id: number, name: string, by: [string, string], o: PairOpts, frame: number): Act<ArmOut> => (t, f, env) => {
  const {thing} = pairGrips(env.things, name, by, frame);
  const plan = planFor(env, f, id, thing, by, o, frame), grip = thing.grips[by[side === 'L' ? 0 : 1]];
  const aimRec: ArmOut["aim"] = {call: o.call ?? "hold('both')", frame, what: 'seat', target: plan.grips[side], holding: {thing, by: by[side === 'L' ? 0 : 1]}, exact: true};
  const limb = {to: aim(env, f, side, plan, grip, plan.grips[side]), space: 'anchor' as const, pole: pole(plan, sgn(side))};
  const out: ArmOut = o.grab === false
    ? {limb, hand: {pose: 'grip', wrist: 0}, pin: 1, aim: {call: aimRec!.call, frame, what: 'palm', target: limb.to, exact: true}}
    : {limb, hand: {pose: 'grip', wrist: 0}, held: name, by: by[side === 'L' ? 0 : 1], src: {call: 'hold', frame}, pin: 1, pair: {at: plan.at, tilt: plan.tilt}, aim: aimRec};
  // One Follow for the thing: the left arm carries it.
  return plan.body ? (side === 'L' ? {...out, body: plan.body} : {...out, shared: plan.body}) : out;
};

export type {Pair};
