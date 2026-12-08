// Jumping on the spot or forward, in five beats: crouch, push, air, land, recover.

import {Pose, Limb, LimbAngles, Side, isAngles, squashOf} from '../../body/pose';
import {standHeight, solve} from '../../body/skeleton';
import type {GroundShape} from '../../scene/ground';
import type {BodyShape} from '../../types';
import {V3, clamp, lerp, add3} from '../../math';
import {mix3} from '../../math';
import {REST_ARM, STAND_Y, footContacts, standing} from './stand';
import {Act, BodyOut, BeatFn, Env, Phys, PHYS, Pt, armOf, pivot, sgn, soles} from '../env';
export type {BeatTime, BeatFn} from '../env';
import {ease, kf} from '../kit';

/** The jump's beats, in order. */
export const JUMP_BEATS = ['crouch', 'push', 'air', 'land', 'recover'] as const;
export type JumpBeat = (typeof JUMP_BEATS)[number];

export type Arm = {up: number; bend: number; out: number};
/**
 * The body at one key of the jump. root: hip height (head heights, 0 = standing tall, below 0 = crouched); shift: hips
 * forward of where he stood (head heights); angles in degrees; foot: toes-down pitch; squash: + squashed, - stretched
 * sideways; stretch: tall stretch (1 = none).
 */
export type JumpKey = {
  root: number; shift: number; pelvis: number; spine: number; chest: number; neck: number; head: number;
  armL: Arm; armR: Arm; foot: number; squash: number; stretch: number;
};
/** Values an agent may set on a beat: any key value (arms in part), its length in frames, and a function over it all. */
export type JumpBeatValues = Partial<Omit<JumpKey, 'armL' | 'armR'>> & {armL?: Partial<Arm>; armR?: Partial<Arm>; dur?: number; pose?: BeatFn};
/** The air beat's values are the body as the feet meet the ground; `peak` is the top of the arc (tuck: share of the leg drawn up). */
export type JumpAirValues = JumpBeatValues & {peak?: Partial<Omit<JumpKey, 'root' | 'shift' | 'armL' | 'armR'>> & {armL?: Partial<Arm>; armR?: Partial<Arm>; tuck?: number}};

/** Each beat: values, or a function (BeatFn) for the whole beat. */
export type JumpOpts = {
  height?: number; forward?: number;
  /** Where to land: a scene point (he lands exactly there, on whatever ground is there), or a block, ramp or stairs (about a foot past its near edge). Solves `forward` and, unless `height` is given, the arc. */
  to?: Pt | GroundShape;
  crouch?: JumpBeatValues | BeatFn; push?: JumpBeatValues | BeatFn; air?: JumpAirValues | BeatFn;
  land?: JumpBeatValues | BeatFn; recover?: JumpBeatValues | BeatFn;
};
/** A beat's values (none for a bare function) and its function. */
const valuesOf = <V extends JumpBeatValues>(v: V | BeatFn | undefined): V | undefined => (typeof v === 'function' ? undefined : v);
const fnOf = (v: JumpBeatValues | BeatFn | undefined) => (typeof v === 'function' ? v : v?.pose);

type Keys = Record<JumpBeat | 'peak', JumpKey> & {tuck: number};

/** Arms as both sides swing them: the right a little behind the left. */
const arms = (up: number, bend: number, out: number) => ({armL: {up, bend, out}, armR: {up: up - 6, bend, out}});

/** The height of the hips off the standing line at the push and as the feet land. */
export const Y_AIR = 0.08;

/**
 * How much of a deep landing a drop calls for, 0..1: the drop in hip heights over 1.9, eased (a hop of a hand's breadth
 * changes nothing; a drop of about 1.5 m, nearly two hip heights, is the full landing).
 */
export const dropShare = (drop: number, b: BodyShape) => {
  const c = clamp(drop / standHeight(b) / FULL_DROP, 0, 1);
  return c * c * (3 - 2 * c);
};

/** The land beat's built-in values for a landing share m of the full drop landing (0 = the same-height landing, exactly as before). */
const landKey = (m: number): JumpKey => m > 0
  ? {root: -0.68 - 0.5 * m, shift: 0, pelvis: 34 + 6 * m, spine: 16 + 6 * m, chest: 6 + 2 * m, neck: -18 - 16 * m, head: 4, ...arms(28 + 34 * m, 48 - 15 * m, 22 + 8 * m), foot: 0, squash: 0.09 + 0.07 * m, stretch: 0.94}
  : {root: -0.68, shift: 0, pelvis: 34, spine: 16, chest: 6, neck: -18, head: 4, ...arms(28, 48, 22), foot: 0, squash: 0.09, stretch: 0.94};

/** The built-in keys: the start pose's values come from where he was (P), the recover ends standing (S), the land from the drop (m: see dropShare). */
export const builtIn = (S: Pose, yAir: number, m = 0): Keys => ({
  crouch: {root: -0.66, shift: -0.06, pelvis: 38, spine: 15, chest: 4, neck: -22, head: -6, ...arms(-65, 12, 12), foot: 0, squash: 0.08, stretch: 1},
  push: {root: yAir, shift: 0.04, pelvis: -4, spine: -8, chest: -5, neck: 0, head: -5, ...arms(160, 25, 18), foot: 50, squash: -0.08, stretch: 1.08},
  peak: {root: 0, shift: 0, pelvis: 16, spine: 8, chest: 4, neck: -6, head: 6, ...arms(165, 32, 26), foot: 22, squash: 0, stretch: 1},
  air: {root: yAir, shift: 0, pelvis: 2, spine: 0, chest: 0, neck: -6, head: 10, ...arms(105, 20, 30), foot: 10, squash: -0.03, stretch: 1.03},
  land: landKey(m),
  recover: {root: STAND_Y, shift: 0, pelvis: S.pelvis, spine: S.spine, chest: S.chest, neck: S.neck, head: 0, ...arms(REST_ARM.up, 14, 8), foot: 0, squash: 0, stretch: 1},
  tuck: 0.42,
});

/** A key with an agent's values over it (arms merged part by part). */
const over = (k: JumpKey, v?: JumpBeatValues): JumpKey =>
  v ? {...k, ...without(v), armL: {...k.armL, ...v.armL}, armR: {...k.armR, ...v.armR}} : k;

/** Only the key values (no length or function). */
const without = ({dur: _d, pose: _p, ...v}: JumpBeatValues) => v;

/** The built-in keys with the agent's values over them. */
const withValues = (K: Keys, o: JumpOpts): Keys => {
  const {peak, ...air} = valuesOf(o.air) ?? {};
  const {tuck, ...top} = peak ?? {};
  return {
    crouch: over(K.crouch, valuesOf(o.crouch)), push: over(K.push, valuesOf(o.push)), peak: over(K.peak, top), air: over(K.air, air),
    land: over(K.land, valuesOf(o.land)), recover: over(K.recover, valuesOf(o.recover)), tuck: tuck ?? K.tuck,
  };
};

/** The jump's heights and beat lengths for a build: A the air beat, Hh the height, T each beat's end (in the action's own frames; land ends at the deepest squash). */
export const jumpTimes = (o: JumpOpts, phys: Phys = PHYS, m = 0) => {
  // A heavy build jumps lower and takes longer to load and to recover.
  const wt = phys.weight - 0.5;
  const Hh = (o.height ?? 1.1) * (1 - 0.5 * wt);
  // Beat lengths: built in (from the height and build) unless the agent gives one.
  const len = (v: JumpBeatValues | BeatFn | undefined, d: number) => Math.max(1, Math.round(valuesOf(v)?.dur ?? d));
  const c = len(o.crouch, 10 * (1 + 0.4 * wt)), p = len(o.push, 4), A = len(o.air, 9 + 7 * Math.sqrt(Hh));
  const l = len(o.land, 4 + Math.round(6 * m)), r = len(o.recover, 18 * (1 + 0.4 * wt));
  return {A, Hh, T: {crouch: c, push: c + p, air: c + p + A, land: c + p + A + l, recover: c + p + A + l + r}};
};

/** Reach of a standing jump across, in leg lengths (thigh + shin), and the most he can jump up, in hip heights. */
export const REACH_LEGS = 2.5, UP_HIPS = 1;
/** The rest of a jump's limits: head heights a height must clear a rise by, how far to the side a `to` may be, hip heights of drop where the left and right hand reach the ground (and over how much more they are fully down), and the drop in hip heights of the full landing. */
export const JUMP_CLEAR = 0.3, JUMP_SIDE = 0.6, HANDS_DOWN = {L: 0.9, R: 1.5, span: 0.35}, FULL_DROP = 1.9;

/** What a jump does on the scene's ground: the options with `to` solved into forward and height, and the levels he leaves and lands on. */
export type JumpPlan = {o: JumpOpts; F: number; /** How far he drops, head heights (0 for level or up). */ drop: number; ground?: {lvl0: number; lvl1: number; unit: number}};

/** The level under the hips (scene units) and scene units per head height, for hips at character-space x, z. */
const levelAt = (env: Env, P: Pose, x: number, z: number) => {
  const g = solve(env.body, {...P, root: [x, 0, z]}, env.place).ground;
  return {level: g?.level ?? 0, unit: g?.unit ?? 1};
};

/**
 * Work out the jump from the pose he starts in: `to` becomes forward (and the arc height), the ground under the
 * landing gives the level he lands on, and what the build cannot do throws with the limit. With no `to` and no scene
 * ground the options are returned as they are.
 */
export const planJump = (o: JumpOpts, env: Env, P: Pose, frame: number): JumpPlan => {
  const G = !!env.place.ground && !env.place.ground.empty;
  if (!o.to && !G) return {o, F: o.forward ?? 0, drop: 0};
  const b = env.body, cam = !!env.place.cam, u = cam ? 'm' : 'px', fr = Math.round(frame);
  const n = (v: number) => +v.toFixed(2);
  const wt = (env.phys ?? PHYS).weight - 0.5;
  const x0 = P.root[0], z0 = P.root[2];
  const r = solve(b, {...P, root: [x0, 0, z0]}, env.place);
  const xz = (x: number): [number, number] => {
    if (!cam) return [r.toScene([x, 0, z0])[0], 0];
    const w = r.toWorld([x, 0, z0]);
    return [w[0], w[2]];
  };
  const a = xz(x0), e = xz(x0 + 1), s1: [number, number] = [e[0] - a[0], e[1] - a[1]], per = Math.hypot(s1[0], s1[1]);
  const spot = (p: [number, number]) => `x ${n(p[0])}${cam ? `, z ${n(p[1])}` : ''}`;
  const pt = (p: Pt): [number, number] => (cam ? [p[0], p.length === 3 ? p[2] : p[1]] : [p[0], 0]);
  let F = o.forward ?? 0, opts = o;
  if (o.to) {
    if (o.forward !== undefined) throw new Error(`jump() at frame ${fr}: give either to or forward, not both (to works out the forward distance).`);
    const shape = !Array.isArray(o.to) && typeof (o.to as GroundShape).height === 'function' ? (o.to as GroundShape) : undefined;
    if (!cam && Math.abs(s1[0]) < 0.2 * env.place.scale) throw new Error(`jump() at frame ${fr}: he faces along the view (about ${n(Math.abs(s1[0]))} px a head across the screen), so a to in px along X cannot place the landing. Face him sideways first, or give forward.`);
    let tp: [number, number];
    if (shape) {
      // Along his line: the first place the shape begins, then about a foot past it.
      const dir: [number, number] = cam ? [s1[0] / per, s1[1] / per] : [Math.sign(s1[0]), 0], far = cam ? 40 : 4000, eps = cam ? 1e-4 : 1e-3;
      const q = (t: number): [number, number] => [a[0] + dir[0] * far * t, a[1] + dir[1] * far * t];
      const cuts = shape.cuts(a[0], a[1], q(1)[0], q(1)[1]).filter((t) => t > 0 && t < 1).sort((p, c) => p - c);
      const hit = cuts.find((t) => { const m = q(t - eps / far), p = q(t + eps / far); return shape.height(m[0], m[1]) <= 0 && shape.height(p[0], p[1]) > 0; });
      if (hit === undefined) throw new Error(`jump() at frame ${fr}: no near edge of that shape ahead of him from ${spot(a)} (he faces along ${spot([dir[0], dir[1]])}). Face him toward it, or give a point with to.`);
      const land = hit * far + b.foot * per;
      tp = [a[0] + dir[0] * land, a[1] + dir[1] * land];
    } else tp = pt(o.to as Pt);
    if (cam) {
      const d: [number, number] = [tp[0] - a[0], tp[1] - a[1]];
      F = (d[0] * s1[0] + d[1] * s1[1]) / (per * per);
      const side = Math.hypot(d[0] - F * s1[0], d[1] - F * s1[1]);
      if (side > JUMP_SIDE * per) throw new Error(`jump() at frame ${fr}: ${spot(tp)} is ${n(side)} m to the side of the line he faces from ${spot(a)}. A jump goes the way he faces: turn him toward it first.`);
    } else F = (tp[0] - a[0]) / s1[0];
  }
  // Limits from his build.
  const dist = Math.abs(F) * per, reach = REACH_LEGS * (b.thigh + b.shin);
  if (Math.abs(F) > reach) throw new Error(`jump() at frame ${fr}: the landing is ${n(dist)} ${u} away, past what a standing jump from his build crosses (about ${n(reach * per)} ${u}: ${REACH_LEGS} leg lengths). A running jump isn't built yet; walk or run closer first, or jump to something nearer.`);
  let ground: JumpPlan['ground'];
  let Δh = 0;
  if (G) {
    const from = levelAt(env, P, x0, z0), land = levelAt(env, P, x0 + F, z0);
    ground = {lvl0: from.level, lvl1: land.level, unit: land.unit};
    Δh = (land.level - from.level) / land.unit;
    const hip = UP_HIPS * standHeight(b);
    if (Δh > hip + 1e-9) throw new Error(`jump() at frame ${fr}: the landing is ${n(land.level - from.level)} ${u} above where he stands, past the most he jumps up (about ${n(hip * land.unit)} ${u}: hip height). Climbing isn't built yet; use a lower step, or stairs.`);
  }
  if (o.to) {
    // Arc: enough to carry the distance, and to clear what he lands on (jumpTimes scales height down for a heavy build).
    const need = Math.max(1.1, 0.18 * Math.abs(F) + 0.6 + Math.max(0, Δh));
    opts = {...o, forward: F, height: o.height ?? need / (1 - 0.5 * wt)};
  }
  const eff = (opts.height ?? 1.1) * (1 - 0.5 * wt);
  if (Δh > 0 && eff < Δh + JUMP_CLEAR) throw new Error(`jump() at frame ${fr}: height ${n(eff * (ground?.unit ?? 1))} ${u} cannot clear a landing ${n(Δh * (ground?.unit ?? 1))} ${u} higher. Give height at least ${n((Δh + JUMP_CLEAR) / (1 - 0.5 * wt))} (head heights), or leave height out with to.`);
  return {o: opts, F, ground, drop: Math.max(0, -Δh)};
};

/** Anticipation crouch, push-off onto the toes, airborne tuck and stretch, landing squash, recover. Arms swing. */
export const jumpAct = (given: JumpOpts = {}): Act<BodyOut> => (t, f, env, from) => {
  const b = env.body, prev = from(), P = prev.pose;
  const sp = soles(env, P);
  const plan = planJump(given, env, P, f - t), o = plan.o;
  const m = dropShare(plan.drop, b), hip = plan.drop / standHeight(b);
  const {A, Hh, T} = jumpTimes(o, env.phys, m);
  const F = plan.F;
  const mid = T.push + A / 2;
  const x0 = P.root[0], z = P.root[2];
  const S = standing(P.facing, x0 + F, z, {L: add3(sp.L, [F, 0, 0]), R: add3(sp.R, [F, 0, 0])});
  const yAir = Y_AIR, H = standHeight(b);
  const K = withValues(builtIn(S, yAir, m), o);
  let ry: number, rx: number;
  if (t < T.push) {
    ry = kf(t, [[0, P.root[1]], [T.crouch, K.crouch.root], [T.push, K.push.root, ease.in]]);
    rx = kf(t, [[0, x0], [T.crouch, x0 + K.crouch.shift], [T.push, x0 + K.push.shift]]);
  } else if (t < T.air) {
    const u = (t - T.push) / A;
    ry = lerp(K.push.root, K.air.root, u) + 4 * Hh * u * (1 - u);
    rx = lerp(x0 + K.push.shift, x0 + F, u);
  } else {
    ry = kf(t, [[T.air, K.air.root], [T.land, K.land.root, ease.out], [T.recover, K.recover.root]]);
    rx = x0 + F;
  }
  // On a scene ground the hips ride between the level he leaves and the one he lands on, however the ground under them
  // changes on the way (the level under the hips eases over an edge, a gap in between is jumped over).
  if (plan.ground) {
    const {lvl0, lvl1, unit} = plan.ground, s = ease.inOut(clamp((t - T.push) / A));
    ry += (lvl0 + (lvl1 - lvl0) * s - levelAt(env, P, rx, z).level) / unit;
  }
  const air = t >= T.push && t < T.air;
  const legFor = (s: Side): {to: V3; pitch: number} => {
    const g = sgn(s), plant0 = sp[s], plant1 = add3(sp[s], [F, 0, 0]);
    if (t < T.push) {
      const p = kf(t, [[T.crouch, K.crouch.foot], [T.push, K.push.foot, ease.in]]);
      return {to: pivot(b, plant0, p, s), pitch: p};
    }
    if (!air) {
      const p = kf(t, [[T.air, K.air.foot], [Math.min(T.air + 2, T.land), K.land.foot]]);
      return {to: pivot(b, plant1, p, s), pitch: p};
    }
    const u = (t - T.push) / A, k = Math.pow(Math.sin(Math.PI * u), 1.3);
    const reach = (b.thigh + b.shin) * (1 - K.tuck * k);
    const x = rx + 0.45 * k + lerp(-0.12, 0.1, u) + g * 0.03;
    const home = mix3(plant0, plant1, u);
    const bl = ease.inOut(clamp((u - 0.55) / 0.45));
    const p = kf(u, [[0, K.push.foot], [0.5, K.peak.foot], [1, K.air.foot]]);
    return {to: pivot(b, [lerp(x, home[0], bl), Math.max(0, H + ry - reach - b.ankle), lerp(home[2] + g * 0.06 * k, home[2], bl)], p, s), pitch: p};
  };
  const lL = legFor('L'), lR = legFor('R');
  // One value through the keys: from where he was, through each beat's key (crouch and land held flat).
  const key = (v0: number, at: (k: JumpKey) => number) =>
    kf(t, [[0, v0], [T.crouch, at(K.crouch), 'flat'], [T.push, at(K.push)], [mid, at(K.peak)], [T.air, at(K.air)], [T.land, at(K.land), 'flat'], [T.recover, at(K.recover)]]);
  const a0 = armOf(P, 'L'), up0 = isAngles(a0) ? a0.up : REST_ARM.up;
  const armKeys = (s: 'armL' | 'armR', up: number): LimbAngles =>
    ({up: key(up, (k) => k[s].up), bend: key(14, (k) => k[s].bend), out: key(8, (k) => k[s].out)});
  // Past about hip height of drop a hand goes down to the ground in front of him (one, then both); an arm the agent set on
  // the land beat stays theirs. The arm blends from its swing to the ground target over the landing and lets go in the recover.
  const own = valuesOf(o.land), sm = (x: number) => { const c = clamp(x, 0, 1); return c * c * (3 - 2 * c); };
  const hands = {armL: sm((hip - HANDS_DOWN.L) / HANDS_DOWN.span), armR: sm((hip - HANDS_DOWN.R) / HANDS_DOWN.span)};
  const armFor = (s: 'armL' | 'armR', up: number): Limb => {
    const ang = armKeys(s, up), w = own?.[s] ? 0 : hands[s] * kf(t, [[T.air - 1, 0], [T.land, 1], [T.land + 0.35 * (T.recover - T.land), 1], [T.recover - 3, 0]]);
    return w > 0 ? {mix: [ang, {to: [rx + 0.8, 0.05, z + (s === 'armL' ? 0.33 : -0.33)], space: 'anchor', blended: true}], t: w} : ang;
  };
  const pose: Pose = {
    ...S,
    root: [rx, ry, z],
    pelvis: key(P.pelvis, (k) => k.pelvis),
    spine: key(P.spine, (k) => k.spine),
    chest: key(P.chest, (k) => k.chest),
    neck: key(P.neck, (k) => k.neck),
    head: {yaw: 0, pitch: key(P.head.pitch, (k) => k.head), roll: 0},
    armL: t < T.recover ? armFor('armL', up0) : S.armL,
    armR: t < T.recover ? armFor('armR', up0 - 6) : S.armR,
    legL: {to: lL.to},
    legR: {to: lR.to},
    footL: lL.pitch,
    footR: lR.pitch,
    // Squash loading and landing, stretch on the push and through the rise; round again at the top.
    squash: squashOf(kf(t, [[0, 0], [T.crouch, K.crouch.squash, 'flat'], [T.push, K.push.squash], [mid, K.peak.squash], [T.air, K.air.squash], [T.land, K.land.squash, 'flat'], [Math.min(T.land + 7, T.recover - 1), -0.015], [T.recover, K.recover.squash]])),
    stretch: kf(t, [[T.crouch - 2, K.crouch.stretch], [T.push, K.push.stretch], [mid, K.peak.stretch], [T.air - 1, K.air.stretch], [T.land, K.land.stretch], [Math.min(T.land + 8, T.recover), K.recover.stretch]]),
  };
  // A beat's function has the last word on its pose.
  const at = JUMP_BEATS.findIndex((n) => t < T[n]), name = JUMP_BEATS[at];
  const fn = name && fnOf(o[name]);
  if (fn) {
    const t0 = at ? T[JUMP_BEATS[at - 1]] : 0, dur = T[name] - t0;
    Object.assign(pose, fn({...pose}, t - t0, f, {dur, u: (t - t0) / dur}));
  }
  const press = air ? 0 : kf(t, [[0, 0.5], [T.crouch, 0.8], [T.push, 1], [T.air, 1], [T.land, 1], [T.recover, 0.5]]);
  const done = clamp((t - T.recover + 6) / 10);
  // Quick overlap: the head and arms trail the hips by a frame or two (a slow lag would read as floppy here).
  return {pose, contacts: footContacts({L: lL.to, R: lR.to}, press), breath: done, sway: done, lag: {spine: 0, chest: 1, neck: 1, head: 2, arms: 2, hands: 3}};
};
