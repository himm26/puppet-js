// Arm actions: rest, carry, reach, hold, drink, wave, and blending one into the next.

import {Pose, Limb, Hand, HandPose, Side, mixLimb, mixHand} from '../../body/pose';
import {BodyShape} from '../../types';
import {Solved, solve, standHeight, personHeight} from '../../body/skeleton';
import {V3, clamp, lerp, add3, mul3, norm3} from '../../math';
import {sub3} from '../../math';
import {dot3} from '../../math';
import {len3} from '../../math';
import {mix3} from '../../math';
import {Act, AimRec, ArmOut, Env, Pt, armOf, handOf, sgn, withArm} from '../env';
import {bez3, ease, kf, noise, rand} from '../kit';
import {followPlan, applyFollow, mixFollow, outOfReach, Lock} from './follow';
import {Aimed, aimPalm, holdingOf} from './aim';

/** The arm as the body motion has it (hanging, swinging, on the thighs). */
export const restAct = (side: Side): Act<ArmOut> => (t, f, env) => {
  const p = env.bodyAt(f).pose, h = handOf(p, side), k = side === 'L' ? 61 : 62;
  // The free hand is never quite still: the wrist drifts, the fingers open a little now and then.
  return {limb: armOf(p, side), hand: {pose: noise(f / 90, env.seed + k) > 0.55 && h.pose === 'relaxed' ? 'open' : h.pose, wrist: h.wrist + 7 * noise(f / 40, env.seed + k)}};
};

/**
 * Carry a thing. Loose: the arm moves with the body (it swings in a walk or run) and the hand grips. Steady: the hand
 * rides in front of the waist, level, taking out most of the body's bob and twist (a full cup).
 */
export const carryAct = (side: Side, thing: string, steady = false): Act<ArmOut> => (t, f, env) => {
  const p = env.bodyAt(f).pose, b = env.body;
  if (!steady) return {limb: armOf(p, side), hand: {pose: 'grip', wrist: handOf(p, side).wrist}, held: thing};
  const g = sgn(side), k = armK(b);
  const hip: V3 = [p.root[0], standHeight(b) + p.root[1] * 0.4, p.root[2]];
  return {limb: {to: add3(hip, [0.55 * k, (b.lowerSpine + b.upperSpine) * 0.42, g * 0.32]), pole: [-0.4, -1, g]}, hand: {pose: 'grip', wrist: 0}, held: thing, level: 1};
};

/**
 * The hand to a scene point, fixed or moving (another character's hand-over point). The wrist stops a palm short so
 * the palm lands on the point. held: what the hand holds at each frame (a hand-over changes it on one frame).
 */
export const reachAct = (side: Side, to: Pt | ((f: number) => V3), hand: HandPose | Hand = 'grip', held: (f: number) => string | undefined = () => undefined, follow = 1, o: {lock?: Lock[]; call?: string; frame?: number; soft?: boolean; /** cm along the line from his shoulder to the target, + = beyond it (a press going in): the target moves by this. */ push?: (f: number) => number; /** The held thing's roll at frame f, degrees (a key turning); overrides `turn`. */ roll?: (f: number) => number} & Aimed & {held?: string} = {}): Act<ArmOut> => (t, f, env) => {
  // The body alone (not preAt: that solves the arms, and this is an arm).
  const p = solve(env.body, env.bodyAt(f).pose, env.place), g = sgn(side);
  const pt = typeof to === 'function' ? to(f) : to;
  const at0 = p.fromWorld(pt.length === 3 ? pt : env.place.cam ? [pt[0], p.toWorld(p.j.chest)[1], pt[1]] : [pt[0], pt[1], p.s.chest[2]]);
  // A push moves the target along the line from his shoulder (a press, a key going in): cm to head heights.
  const nudge = o.push ? o.push(f) : 0;
  const at = nudge ? add3(at0, mul3(norm3(sub3(at0, p.j[side === 'L' ? 'shoulderL' : 'shoulderR'])), (nudge * personHeight(env.body)) / 170)) : at0;
  if (o.roll) o = {...o, turn: o.roll(f)};
  // Past easy reach the body helps (follow.ts); the shoulder then sits where the helped body puts it.
  const plan = followPlan(env, f, side, at, follow, o.lock), body = plan.body;
  const posed = body ? applyFollow(env.body, env.bodyAt(f).pose, body) : env.bodyAt(f).pose;
  const sh = (body ? solve(env.body, posed, env.place) : p).j[side === 'L' ? 'shoulderL' : 'shoulderR'];
  const d = sub3(at, sh), n = Math.hypot(...d), reach = (env.body.upperArm + env.body.forearm) * 0.9;
  // Never past nine-tenths stretch (the elbow keeps a bend): a point beyond that after every stage Follow may use throws.
  // A hand-over (soft) keeps its own, quieter stop. The wrist sits half a hand back from the point.
  if (!o.soft && plan.gap > reach + 1e-6) throw outOfReach(env, f, side, at, plan, reach, {call: o.call ?? 'reach()', frame: o.frame ?? f, follow, lock: o.lock, spot: `the point ${JSON.stringify(pt.map((v) => +v.toFixed(2)))}`});
  let w = add3(sh, mul3(d, Math.min(n - env.body.hand * 0.5, reach) / Math.max(n, 1e-6)));
  const what = o.with ?? 'palm', pole: V3 = [-0.2, -1, g * 0.8];
  const hd: Hand = typeof hand === 'string' ? {pose: hand, wrist: 0} : hand;
  // A fingertip, a pinch or a point on the held thing lands on the target: the palm target is moved by where that point sits in the solved hand.
  if (what !== 'palm') w = aimPalm(env, posed, side, at, at, (x) => ({to: x, pole}), hd, holdingOf(o, env.things, 'reach', f), what);
  const hold = what === 'palm' ? null : holdingOf(o, env.things, 'reach', f);
  // The check reads this: the point (the palm, where the arm puts it, for a plain reach) on its spot, from the frame the hand is there.
  const aim: AimRec = {call: o.call ?? 'reach()', frame: o.frame ?? f, what, target: what === 'palm' ? w : at, ...(hold ? {holding: {thing: hold.thing, by: hold.by, angle: o.angle, turn: o.turn}} : {}), locks: [...plan.held.locks], exact: true};
  const out: ArmOut = {limb: {to: w, pole}, hand: hd, held: held(f), level: 1, pin: 1, aim, ...(o.angle !== undefined ? {angle: o.angle} : {}), ...(o.turn !== undefined ? {turn: o.turn} : {})};
  return body ? {...out, body} : out;
};

/** Holding a thing low in front, as after taking a cup (and where a drink starts and ends). */
export const lowAct = (side: Side, thing: string): Act<ArmOut> => (t, f, env) => {
  const g = sgn(side), k = armK(env.body);
  return {limb: {to: [0.62 * k, -0.95 * k, g * 0.26], space: 'chest', pole: [-0.4, -1, g]}, hand: {pose: 'grip', wrist: 0}, held: thing, level: 1};
};

const palmOf = (env: Env, pose: Pose, side: Side, limb: Limb) => {
  const r = solve(env.body, withArm(pose, side, limb, {pose: 'relaxed', wrist: 0}), env.place);
  const w = r.j[side === 'L' ? 'wristL' : 'wristR'], e = r.j[side === 'L' ? 'elbowL' : 'elbowR'];
  const sh = r.j[side === 'L' ? 'shoulderL' : 'shoulderR'];
  return {palm: add3(w, mul3(norm3(sub3(w, e)), env.body.hand * 0.5)), elbow: e, sh, chest: r.j.chest, r};
};

type Space = 'anchor' | 'hip' | 'chest' | 'head';
/** A character-space point in a part's own frame, for a solve. */
const inSpace = (r: Solved, sp: Space, p: V3): V3 => {
  if (sp === 'anchor') return p;
  const o = r.j[sp], B = r.frames[sp === 'hip' ? 'pelvis' : sp], d = sub3(p, o);
  return [dot3(d, B.f), dot3(d, B.u), dot3(d, B.l)];
};
const spaceOf = (l: Limb): Space => ('to' in l && l.space && l.space !== 'scene' ? l.space : 'anchor');

/**
 * Blend two arm settings with the hand travelling on an arc that bows away from the body, as a real reach does.
 * w = the arm's progress, wh = the hand's (it lags, for follow-through).
 */
export const armBlend = (env: Env, f: number, side: Side, a: ArmOut, b: ArmOut, w: number, wh = w): ArmOut => {
  if (w <= 0 && wh <= 0) return a;
  if (w >= 1 && wh >= 1) return b;
  const hand = mixHand(a.hand, b.hand, clamp(wh));
  const body = mixFollow(a.body, b.body, clamp(w));
  const ha = a.head ?? [0, 0, 0], hb = b.head ?? [0, 0, 0];
  // A thing held in both hands is drawn from where it is placed, so it waits until the hands are on it (no jump).
  const src = b.pair && !a.pair ? a : w < 0.5 ? a : b;
  // Between two placements of the same thing (lifted off the floor, set down) it travels with the hands.
  const pair = a.pair && b.pair ? {at: mix3(a.pair.at, b.pair.at, clamp(wh)), tilt: lerp(a.pair.tilt, b.pair.tilt, clamp(wh))} : src.pair;
  const rest = {hand, ...(body ? {body} : {}), ...(pair ? {pair} : {}), held: src.held, by: src.by, src: src.src, head: mix3(ha, hb, clamp(w)), lids: lerp(a.lids ?? 0, b.lids ?? 0, clamp(w)), level: lerp(a.level ?? 0, b.level ?? 0, clamp(wh)), ...(a.angle !== undefined || b.angle !== undefined ? {angle: lerp(a.angle ?? 0, b.angle ?? 0, clamp(wh))} : {}), ...(a.turn !== undefined || b.turn !== undefined ? {turn: lerp(a.turn ?? 0, b.turn ?? 0, clamp(wh))} : {}), pin: lerp(a.pin ?? 0, b.pin ?? 0, clamp(wh))};
  if (w <= 0) return {limb: a.limb, ...rest};
  if (w >= 1) return {limb: b.limb, ...rest};
  // The head as the arms will tip it (a sip), so a hand going to a head-space spot lands where that spot will be.
  const b0 = env.bodyAt(f).pose, ho = rest.head;
  const pose: Pose = applyFollow(env.body, {...b0, head: {yaw: b0.head.yaw + ho[1], pitch: b0.head.pitch + ho[0], roll: b0.head.roll + ho[2]}}, a.shared || b.shared ? mixFollow(a.body ?? a.shared, b.body ?? b.shared, clamp(w)) : body);
  const A = palmOf(env, pose, side, a.limb), B = palmOf(env, pose, side, b.limb);
  const dir = sub3(B.palm, A.palm), L = len3(dir);
  if (L < 0.05) return {limb: mixLimb(a.limb, b.limb, w), ...rest};
  const m = mix3(A.palm, B.palm, 0.5);
  let away = sub3(m, A.chest);
  away = norm3(sub3(away, mul3(dir, dot3(away, dir) / (L * L))));
  const C = add3(m, mul3(away, 0.34 * L));
  // The elbow's way: each end's own pole if it gives one (so the end matches exactly), else where its elbow sits off the
  // shoulder-palm line; as directions, so neither end outweighs the other.
  const poleOf = (l: Limb, E: typeof A) => norm3(('to' in l && l.pole) || sub3(E.elbow, mix3(E.sh, E.palm, 0.5)));
  const at = bez3(A.palm, C, B.palm, w), pole = mix3(poleOf(a.limb, A), poleOf(b.limb, B), w);
  // The path point is held in the space each end is given in (a spot by the mouth moves with the head), and the two
  // are crossed over along the blend, so it starts exactly on `a` and ends exactly on `b` whatever else the head does.
  const sa = spaceOf(a.limb), sb = spaceOf(b.limb);
  const as = (sp: Space): Limb => ({to: inSpace(A.r, sp, at), space: sp, pole, blended: true});
  return {limb: sa === sb ? as(sa) : {mix: [as(sa), as(sb)], t: w}, ...rest};
};

/** An arm act whose hand holds `thing` by the grip `by` (when the act's hand holds that thing); `call` and `frame` say where the scene asked for it. */
export const holdingBy = (act: Act<ArmOut>, thing: string | undefined, by: string | undefined, call: string, frame: number): Act<ArmOut> =>
  by ? (t, f, env, from) => {
    const o = act(t, f, env, from);
    return o.held === thing ? {...o, by, src: {call, frame}} : o;
  } : act;

export type HoldOpts = {
  /** Which of the thing's grips to hold it by (its names; default: the first). */
  by?: string;
  /** 'pocket' = reach into the trouser pocket first and take it out. */
  from?: 'pocket';
  /** Palm position in chest space [forward, up, left]; default: in front of the chest, below the face. */
  at?: V3;
  /** Wrist bend; tilts the held thing. */
  wrist?: number;
};

/** Arm length against the 1.35-head arm the chest-space targets were placed for. */
const armK = (b: BodyShape) => (b.upperArm + b.forearm) / 1.35;

/** Hold something up to look at: in front of the chest, elbow down, hand pose 'hold'. */
export const holdAct = (side: Side, thing: string | undefined, o: HoldOpts = {}): Act<ArmOut> => (t, f, env, from) => {
  const g = sgn(side);
  const k = armK(env.body);
  const base = o.at ?? [0.95 * k, -0.3 * k, g * 0.22]; // out in front at chest height, toward the holding side: the screen tilts up to the face, which stays clear
  const jig: V3 = [0.012 * noise(f / 45, 21), 0.015 * noise(f / 38, 22), 0.008 * noise(f / 50, 23)];
  // Scrolling: every second or two a thumb flick tips the wrist and nudges the hand, then it drifts back.
  let fl = 0;
  for (let i = 0, a = 8; a <= f; a += 22 + 40 * rand(++i, env.seed + 51)) fl = kf(f - a, [[0, 0], [2, 1], [10, 0]]);
  const hold: ArmOut = {limb: {to: add3(base, add3(jig, [0.01 * fl, 0.035 * fl, 0])), space: 'chest', pole: [-0.5, -1, g * 0.6]}, hand: {pose: 'hold', wrist: (o.wrist ?? -18) - 12 * fl, face: 1}, held: thing};
  if (o.from !== 'pocket') return hold;
  const prev = from();
  const body = env.bodyAt(f).pose;
  const r = solve(env.body, body, env.place);
  const hp = r.j[side === 'L' ? 'hipL' : 'hipR'], kn = r.j[side === 'L' ? 'kneeL' : 'kneeR'];
  const dig = 0.025 * Math.sin(t * 1.3) * kf(t, [[12, 0], [15, 1], [23, 1], [25, 0]]);
  const pocketAt = add3(mix3(hp, kn, 0.22), [-0.02, env.body.thighR[0] * 0.6 + dig, g * 0.12]);
  const pocket: ArmOut = {limb: {to: pocketAt, space: 'anchor', pole: [-0.6, -0.3, g]}, hand: {pose: 'grip', wrist: 12}, held: t >= 19 ? thing : prev.held};
  if (t < 14) return armBlend(env, f, side, prev, pocket, ease.inOut(t / 14), ease.inOut(clamp((t - 3) / 11)));
  if (t < 24) return pocket;
  const u = clamp((t - 24) / 20);
  return armBlend(env, f, side, pocket, hold, ease.inOut(u), ease.inOut(clamp((t - 27) / 20)));
};

/** Raise a held cup to the mouth (hand 'grip'), tip the head back to sip, lower it again. Ends holding it low. */
export const drinkAct = (side: Side, thing: string | undefined, at?: V3): Act<ArmOut> => (t, f, env, from) => {
  const g = sgn(side);
  const k = armK(env.body);
  const low: ArmOut = {limb: {to: [0.62 * k, -0.95 * k, g * 0.26], space: 'chest', pole: [-0.4, -1, g]}, hand: {pose: 'grip', wrist: 0}, held: thing, level: 1};
  const T = {low: 12, up: 30, down: 62, end: 80};
  const tip = kf(t, [[T.up - 6, 0], [T.up + 6, 1], [T.down - 4, 1], [T.down + 8, 0]]);
  const mouth: ArmOut = {
    limb: {to: at ? [at[0], at[1], g * at[2]] : [0.56, -0.46, g * 0.06], space: 'head', pole: [-0.3, -1, g * 1.2]},
    hand: {pose: 'grip', wrist: -10 - 22 * tip},
    held: thing,
    head: [-18 * tip, 0, 0],
    lids: 0.45 * tip,
    level: 1 - tip, // level up to the lips, then it tips with the hand
    pin: tip, // at the lips the cup goes exactly where the act puts it
  };
  // One curve of progress through the waypoints (0 where the arm was, 1 low in front, 2 at the lips, 3 low again), so
  // the cup passes the low point on its way up without stopping there. The hand follows 3 frames behind.
  const prog = (x: number) => kf(x, [[0, 0], [T.low, 1], [T.up, 2], [T.down, 2], [T.end, 3]]);
  const p = prog(t), ph = prog(t - 3), i = Math.min(2, Math.floor(p));
  const [a, b] = i === 0 ? [from(), low] : i === 1 ? [low, mouth] : [mouth, low];
  return armBlend(env, f, side, a, b, p - i, clamp(ph - i));
};

/** Wave: the hand goes up beside the head (overshoots and settles), swings side to side with the open hand
 * trailing, then the arm drops back to the body. */
export const waveAct = (side: Side, times = 3): Act<ArmOut> => (t, f, env, from) => {
  const g = sgn(side), per = 12, rise = 11, end = rise + times * per;
  const amp = kf(t, [[rise - 2, 0], [rise + 3, 1], [end - 3, 1], [end + 2, 0]]);
  const wv = Math.sin((2 * Math.PI * (t - rise)) / per) * amp;
  const trail = Math.sin((2 * Math.PI * (t - rise - 2.5)) / per) * amp;
  const pop = kf(t, [[rise - 4, 0], [rise, 1], [rise + 7, 0]]);
  const up: ArmOut = {
    limb: {to: mul3([0.32 + 0.08 * wv * g, 0.92 + 0.1 * pop - 0.06 * Math.abs(wv), g * (1.02 + 0.26 * wv)], armK(env.body)), space: 'chest', pole: [-0.2, -1, g * 0.9]},
    hand: {pose: 'open', wrist: -22 * trail},
    head: [0, 0, -g * 5 * kf(t, [[0, 0], [rise, 1], [end, 1], [end + 10, 0]])],
  };
  if (t < rise) return armBlend(env, f, side, from(), up, kf(t, [[0, 0], [rise, 1]]), kf(t - 2, [[0, 0], [rise, 1]]));
  if (t < end) return up;
  const rest = restAct(side)(t, f, env, from);
  return armBlend(env, f, side, up, rest, ease.inOut(clamp((t - end) / 16)), ease.inOut(clamp((t - end - 3) / 16)));
};
