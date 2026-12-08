// Aiming a point of the hand (the index fingertip, a pinch, a point on the held thing) at a target: the arm's target is
// the palm, so the palm target is moved by where that point sits in the solved hand, until the point lands.

import {Pose, Limb, LimbTarget, Hand, HandPose, Side} from '../../body/pose';
import {solve} from '../../body/skeleton';
import {V3, add3, sub3, mul3, dot3, len3} from '../../math';
import {Env} from '../env';
import {Holding, Thing, pinchHand} from '../../draw/grips';
import {HAND_POINTS, pointIn} from '../../draw/points';
import {unknownName} from '../names';
import {Follow, applyFollow} from './follow';

/** `with` and what goes with it on a reach, an arm or a named move. */
export type Aimed = {
  /** Which point of the hand lands on the target: 'palm' (default), 'index' (the fingertip; the finger points), 'pinch' (thumb and index tips meet), or a point name on the held thing (`held`, a thing the character knows: kai.things({pen}), with `points`). */
  with?: string;
  /** The grip the thing is held by (default: its first). */
  by?: string;
  /** Tilt of the held thing about its held part, degrees (+ = its tip leans forward, the way he faces, whichever way that is on screen). */
  angle?: number;
  /** Roll of the held thing about its own axis, degrees (the same whichever way he faces). */
  turn?: number;
};

/** The hand for a `with` (a pose when the call gives one, else the one that fits: index points, pinch pinches). */
export const aimHand = (what: string, pose?: HandPose): Hand =>
  what === 'index' ? {pose: pose ?? 'point', wrist: 0} : what === 'pinch' ? {pose: pose ?? 'relaxed', wrist: 0, shape: pose ? undefined : pinchHand()} : {pose: pose ?? 'grip', wrist: 0};

/**
 * The thing the hand holds, for aiming at it (level: a reach keeps it upright unless tilted), from the character's own
 * things (Character.things). A `with` that names a point on the held thing throws, loudly, when there is no held thing,
 * the character does not know it, or it has no such point; `call` and `frame`: where it was asked.
 */
export const holdingOf = (a: Aimed & {held?: string}, things: Record<string, Thing> | undefined, call: string, frame: number): Holding | null => {
  const what = a.with ?? 'palm', point = !(HAND_POINTS as readonly string[]).includes(what), name = a.held;
  if (point && name === undefined) throw new Error(`${call}() at frame ${frame}: with '${what}' names a point on the held thing, but nothing is held. Say what: held: 'pen' (a thing the character knows: kai.things({pen})). Allowed points: ${HAND_POINTS.map((p) => `'${p}'`).join(', ')}.`);
  if (name === undefined || (!point && !things?.[name])) return null;
  if (!things || !Object.keys(things).length) throw new Error(`${call}() at frame ${frame}: this character does not know any things yet, so it cannot find the points of ${JSON.stringify(name)}. Tell it first: kai.things({${name}}) (the same things you give heldIn).`);
  const thing = things[name] ?? unknownName('thing', name, Object.keys(things), call, frame);
  if (point && !(what in (thing.points ?? {}))) unknownName('point', what, [...HAND_POINTS, ...Object.keys(thing.points ?? {})], call, frame);
  return {thing, by: a.by, src: {call, frame}, level: 1, angle: a.angle, turn: a.turn};
};

/**
 * The palm target for the chosen point to land on `target` (character space): start from `to0`, solve the arm there,
 * see where the point is, and move the palm target by the miss; a few passes bring it in (well under a millimetre).
 * `pose`: the body as it will be (with Follow); `limb`: the arm's setting for a palm target.
 */
export const aimPalm = (env: Env, pose: Pose, side: Side, target: V3, to0: V3, limb: (to: V3) => Limb, hand: Hand, h: Holding | null, what: string): V3 => {
  let to = to0;
  for (let i = 0; i < 6; i++) {
    const arm = side === 'L' ? {armL: limb(to), handL: hand} : {armR: limb(to), handR: hand};
    const r = solve(env.body, {...pose, ...arm}, env.place);
    const miss = sub3(target, pointIn(r, side, hand, h, what));
    if (len3(miss) < 0.0005) break;
    to = add3(to, miss);
  }
  return to;
};

/**
 * An arm target (the `arm` control's `to`, in its space) moved so the chosen point of the hand lands on it instead of the
 * palm. `body`: what Follow adds, if the target is in character space.
 */
export const aimLimb = (env: Env, f: number, side: Side, limb: LimbTarget, body: Follow | undefined, hand: Hand, h: Holding | null, what: string): {limb: LimbTarget; target: V3} => {
  const posed = applyFollow(env.body, env.bodyAt(f).pose, body), r = solve(env.body, posed, env.place), sp = limb.space ?? 'anchor';
  const o = sp === 'scene' || sp === 'anchor' ? ([0, 0, 0] as V3) : r.j[sp], B = sp === 'scene' || sp === 'anchor' ? null : r.frames[sp === 'hip' ? 'pelvis' : sp];
  const toChar = (x: V3): V3 => sp === 'scene' ? r.fromWorld(x) : !B ? x : add3(o, add3(add3(mul3(B.f, x[0]), mul3(B.u, x[1])), mul3(B.l, x[2])));
  const fromChar = (x: V3): V3 => { if (sp === 'scene') return r.toWorld(x); if (!B) return x; const d = sub3(x, o); return [dot3(d, B.f), dot3(d, B.u), dot3(d, B.l)]; };
  const target = toChar(limb.to);
  return {limb: {...limb, to: fromChar(aimPalm(env, posed, side, target, target, (x) => ({...limb, to: fromChar(x)}), hand, h, what))}, target};
};
