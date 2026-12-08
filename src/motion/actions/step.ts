// One step up or down onto the ground at a spot (plan 3, ticket 07), in three beats: lift, place, settle.
//
// The lead foot lifts and reaches over the edge, is placed, and the weight comes over it while the trail foot pushes
// off, swings and follows; then both feet stand and he settles. Every height comes from the scene's ground: the sole
// targets are worked out in absolute heights and turned into what the skeleton wants (feet relative to the level under
// the hips, see plantedY). With no ground it is a plain step on the level.

import {Pose, Side, isAngles} from '../../body/pose';
import {solve} from '../../body/skeleton';
import {V3, clamp, lerp, smin} from '../../math';
import type {GroundShape} from '../../scene/ground';
import {REST_ARM, STAND_Y, standing} from './stand';
import {Act, BodyOut, BeatFn, Pt, PHYS, Phys, armOf, pivot, soles, toChar} from '../env';
import {ease, kf} from '../kit';
import type {Arm} from './jump';

/** The step's beats, in order. */
export const STEP_BEATS = ['lift', 'place', 'settle'] as const;
export type StepBeat = (typeof STEP_BEATS)[number];

/**
 * The body at one key of the step. root: hip height over the ground he stands on (head heights, 0 = standing tall, below
 * 0 = lower); shift: how far the hips have travelled from where he stood to the spot (share, 1 = there); side: hips
 * sideways toward the trail foot (+) or the lead foot (-), head heights; angles in degrees; foot / trailFoot: that
 * foot's toes-down pitch.
 */
export type StepKey = {
  root: number; shift: number; side: number; pelvis: number; spine: number; chest: number; neck: number; head: number;
  armL: Arm; armR: Arm; foot: number; trailFoot: number;
};
type Common = Partial<Omit<StepKey, 'armL' | 'armR'>> & {armL?: Partial<Arm>; armR?: Partial<Arm>; dur?: number; pose?: BeatFn};
/** What an agent may set on the lift (`clear`: how high the lead foot goes over the higher ground, head heights). */
export type StepLiftValues = Common & {clear?: number};
/** On the place (`trailClear`: how high the trail foot swings over its path, head heights). */
export type StepPlaceValues = Common & {trailClear?: number};
export type StepSettleValues = Common;

/** step()'s options. `settle` as a number is the automatic-settle dial every move has; an object or a function is the beat. */
export type StepOpts = {
  /** Where he ends up: a scene point, or a ground shape (block, stairs...) ahead of him, whose near edge he steps over. */
  to: Pt | GroundShape;
  /** The foot that goes first. Default: the one nearer the step. */
  lead?: Side;
  lift?: StepLiftValues | BeatFn; place?: StepPlaceValues | BeatFn; settle?: number | StepSettleValues | BeatFn;
};

const valuesOf = <V extends Common>(v: V | BeatFn | number | undefined): V | undefined => (v && typeof v === 'object' ? v : undefined);
const fnOf = (v: Common | BeatFn | number | undefined) => (typeof v === 'function' ? v : valuesOf<Common>(v)?.pose);

type Keys = Record<StepBeat, StepKey> & {clear: number; trailClear: number};

/** The built-in keys; the arms swing opposite the lead foot. The settle ends standing (S). */
export const builtIn = (S: Pose, lead: Side): Keys => {
  const fwd: Arm = {up: 14, bend: 18, out: 8}, back: Arm = {up: -6, bend: 12, out: 8};
  const arms = (f: Arm, b: Arm) => (lead === 'L' ? {armL: b, armR: f} : {armL: f, armR: b});
  return {
    lift: {root: -0.05, shift: 0.08, side: 0.06, pelvis: 8, spine: 10, chest: 4, neck: 2, head: 6, ...arms(fwd, back), foot: -8, trailFoot: 0},
    place: {root: -0.1, shift: 0.75, side: -0.02, pelvis: 10, spine: 8, chest: 3, neck: 0, head: 6, ...arms({up: 8, bend: 16, out: 8}, {up: -2, bend: 12, out: 8}), foot: 0, trailFoot: 25},
    settle: {root: STAND_Y, shift: 1, side: 0, pelvis: S.pelvis, spine: S.spine, chest: S.chest, neck: S.neck, head: 0, armL: {...REST_ARM, out: 8}, armR: {...REST_ARM, out: 8}, foot: 0, trailFoot: 0},
    clear: 0.3, trailClear: 0.14,
  };
};

const over = (k: StepKey, v?: Common): StepKey => {
  if (!v) return k;
  const {dur: _d, pose: _p, ...rest} = v;
  return {...k, ...rest, armL: {...k.armL, ...v.armL}, armR: {...k.armR, ...v.armR}};
};
const withValues = (K: Keys, o: StepOpts): Keys => {
  const lift = valuesOf<StepLiftValues>(o.lift), place = valuesOf<StepPlaceValues>(o.place);
  return {
    lift: over(K.lift, lift), place: over(K.place, place), settle: over(K.settle, valuesOf<Common>(o.settle)),
    clear: lift?.clear ?? K.clear, trailClear: place?.trailClear ?? K.trailClear,
  };
};

/** The beat lengths for a build: T each beat's end, in the action's own frames. */
export const stepTimes = (o: Pick<StepOpts, 'lift' | 'place' | 'settle'>, phys: Phys = PHYS) => {
  const wt = phys.weight - 0.5, slow = 1 + 0.3 * wt;
  const len = (v: Common | BeatFn | number | undefined, d: number) => Math.max(1, Math.round(valuesOf<Common>(v)?.dur ?? d));
  const a = len(o.lift, 8 * slow), b = len(o.place, 10 * slow), c = len(o.settle, 12 * slow);
  return {T: {lift: a, place: a + b, settle: a + b + c}};
};

/** How far one step reaches along the ground, head heights (the lead foot's travel). */
export const REACH = 1.5;
/** How steeply a swinging foot rises toward higher ground and comes down from it (head heights per head along X). */
const SLOPE = 1.5;
/** How far ahead a shape is looked for, head heights. */
const LOOK = 2;

// The skeleton puts a planted foot (one near the level under the hips) on the ground under it, and leaves a raised foot
// alone (src/body/skeleton.ts, `wE` and `wO`). plantedY is that rule: where a sole authored at height e (over the level
// floor) ends up, given the ground under it at dg. The step authors in absolute heights, so it inverts the rule.
const plantedY = (e: number, dg: number) => {
  const wE = clamp(1 - (e - 0.02) / 0.08, 0, 1), wO = clamp(1 - (Math.abs(e - dg) - 0.003) / 0.007, 0, 1);
  return Math.max(dg, e + dg * wE * (1 - wO));
};
/** The authored sole height that ends at d (over the level floor) with the ground at dg. */
const authored = (d: number, dg: number) => {
  if (Math.abs(plantedY(d, dg) - d) < 1e-9) return d;
  let lo = d - Math.abs(dg) - 0.05, hi = d + Math.abs(dg) + 0.05;
  if ((plantedY(lo, dg) - d) * (plantedY(hi, dg) - d) > 0) return d;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if ((plantedY(m, dg) - d) * (plantedY(lo, dg) - d) > 0) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
};

const n2 = (v: number) => +v.toFixed(2);

/**
 * One step: lift (weight onto the trail foot, the lead foot rises and reaches), place (the lead foot lands, the weight
 * comes over it, the trail foot pushes off and swings), settle (the trail foot lands beside it, he stands).
 * `called`: the scene frame of the call, for errors.
 */
export const stepAct = (o: StepOpts, called = 0): Act<BodyOut> => (t, f, env, from) => {
  const b = env.body, P = from().pose, facing = P.facing;
  const sp = soles(env, P), rig = sp.rig, cam = !!env.place.cam;
  const G = env.place.ground && !env.place.ground.empty ? env.place.ground : undefined;
  const unit = rig.ground?.unit ?? 1, units = cam ? 'm' : 'px';
  const x0 = P.root[0], z0 = P.root[2];
  // The ground under a character-space point, head heights; its spot in the scene's coordinates.
  const xz = (p: V3): [number, number] => { if (cam) { const w = rig.toWorld(p); return [w[0], w[2]]; } return [rig.toScene(p)[0], 0]; };
  const hAt = (p: V3) => { if (!G) return 0; const s = xz(p); return G.heightAt(s[0], s[1]) / unit; };
  const spot = (p: V3) => { const s = xz(p); return `x ${n2(s[0])}${cam ? `, z ${n2(s[1])}` : ''}`; };

  // ---- Where he ends up ----
  let x1: number, z1: number;
  const to = o.to as Pt | GroundShape;
  if (Array.isArray(to)) {
    const c = toChar(env, facing, to);
    x1 = c[0]; z1 = cam ? c[2] : z0;
  } else if (to && typeof (to as GroundShape).height === 'function') {
    // A shape: the first place ahead of him (the way he faces) where it starts, and in over its edge.
    const shape = to as GroundShape, on = (x: number) => { const s = xz([x, 0, z0]); return shape.height(s[0], s[1]) > 1e-9; };
    if (on(x0)) throw new Error(`step() at frame ${called}: he is already on that shape at ${spot([x0, 0, z0])}. Fix: give \`to\` as a point on it, or a shape ahead of him.`);
    let a = x0, e = NaN;
    for (let x = x0 + 0.02; x <= x0 + LOOK; x += 0.02) { if (on(x)) { e = x; break; } a = x; }
    if (Number.isNaN(e)) throw new Error(`step() at frame ${called}: that shape is not within ${LOOK} head heights ahead of him (the way he faces). Fix: walk to its edge first, then step(), or give \`to\` as a point.`);
    for (let i = 0; i < 30; i++) { const m = (a + e) / 2; if (on(m)) e = m; else a = m; }
    x1 = e + 0.25 * b.foot + 0.12; z1 = z0;
  } else throw new Error(`step() at frame ${called}: \`to\` ${JSON.stringify(to)} is not a point or a shape. Use step({to: [x, y]}) or step({to: block(...)}).`);

  // The feet he ends on: side by side under the spot, as far apart as they are now.
  const E: Record<Side, V3> = {L: [x1, 0, z1 + (sp.L[2] - z0)], R: [x1, 0, z1 + (sp.R[2] - z0)]};
  const dist = (a: V3, c: V3) => Math.hypot(a[0] - c[0], a[2] - c[2]);
  const lead: Side = o.lead ?? (dist(sp.L, [x1, 0, z1]) <= dist(sp.R, [x1, 0, z1]) + 1e-9 ? 'L' : 'R');
  const trail: Side = lead === 'L' ? 'R' : 'L';
  const S0 = (rig.ground?.level ?? 0) / unit;
  const hs: Record<Side, number> = {L: S0 + (rig.ground?.floor.L ?? 0), R: S0 + (rig.ground?.floor.R ?? 0)};
  const he: Record<Side, number> = {L: hAt(E.L), R: hAt(E.R)};

  // ---- Limits: one step, up to knee height ----
  const lim = b.ankle + b.shin;
  const reach = dist(sp[lead], E[lead]);
  if (reach > REACH) {
    throw new Error(
      `step() at frame ${called}: ${spot(E[lead])} is ${n2(reach * unit)} ${units} from his ${lead === 'L' ? 'left' : 'right'} foot; one step reaches ${n2(REACH * unit)} ${units}. ` +
      `Allowed distance: 0..${n2(REACH * unit)} ${units}. Fix: walk to within a step of it first, then step().`);
  }
  for (const s of [lead, trail]) {
    const d = he[s] - hs[s];
    if (Math.abs(d) <= lim + 1e-9) continue;
    throw new Error(
      `step() at frame ${called}: ${d > 0 ? 'up' : 'down'} ${n2(Math.abs(d) * unit)} ${units} (his ${s === 'L' ? 'left' : 'right'} foot from ${n2(hs[s] * unit)} to ${n2(he[s] * unit)} ${units} at ${spot(E[s])}) is more than one step. ` +
      `Allowed height change: ${n2(-lim * unit)}..${n2(lim * unit)} ${units} (knee height, from his build). Fix: use jump() for a bigger change, or break it into steps of stairs.`);
  }

  // ---- Time ----
  const {T} = stepTimes(o, env.phys);
  const bl = T.place - T.lift, K = withValues(builtIn(standing(facing, x0, z0), lead), o);
  const tLand = T.lift + 0.62 * bl, tOff = T.lift + 0.45 * bl, tLand2 = T.place + 0.5 * (T.settle - T.place);
  const keys = (k: (v: StepKey) => number, v0: number): [number, number][] => [[0, v0], [T.lift, k(K.lift)], [T.place, k(K.place)], [T.settle, k(K.settle)]];

  // ---- The hips ----
  const lvlAt = (x: number, z: number) => (G ? solve(b, {...P, root: [x, P.root[1], z]}, env.place).ground!.level / unit : 0);
  const hipsAt = (g: number): [number, number] => {
    const prog = kf(g, keys((v) => v.shift, 0));
    return [x0 + (x1 - x0) * prog, z0 + (z1 - z0) * prog + (lead === 'L' ? -1 : 1) * kf(g, keys((v) => v.side, 0))];
  };
  const [hx, hz] = hipsAt(t), [px, pz] = hipsAt(t - 1);
  // The drawn hips run a touch ahead of the action's (the smoothing follows with the speed fed forward, smooth.ts), and the
  // level under them steps as they cross an edge: take it where they will be drawn, so the lift and the feet agree with it.
  const lvl = lvlAt(hx + 0.1 * (hx - px), hz + 0.1 * (hz - pz));
  const S1 = lvlAt(x0 + (x1 - x0) * K.settle.shift, z1);
  const up = he[lead] - hs[lead] > 1e-9, down = he[lead] - hs[lead] < -1e-9;
  const q0 = down ? T.lift + 0.1 * bl : T.lift + 0.5 * bl, q1 = T.place + (down ? 0.4 : 0.6) * (T.settle - T.place);
  const sup = lerp(S0, S1, ease.inOut(clamp((t - q0) / (q1 - q0))));

  // ---- The feet: absolute sole heights, turned into what the skeleton takes ----
  const pitch = {lead: kf(t, keys((v) => v.foot, 0)), trail: kf(t, keys((v) => v.trailFoot, 0))};
  const feet = {} as Record<Side, {at: V3; y: number; planted: boolean; pitch: number}>;
  // A swinging foot clears the ground under it: the highest ground under the foot, less a slope either way along X, so
  // it rises before an edge and comes down after passing one (not a step).
  const clearOf = (x: number, z: number) => {
    let m = 0;
    if (!G) return m;
    for (let k = -8; k <= 8; k++) {
      const xs = x + k * 0.1;
      m = Math.max(m, Math.max(hAt([xs - 0.25 * b.foot, 0, z]), hAt([xs, 0, z]), hAt([xs + 0.75 * b.foot, 0, z])) - SLOPE * Math.abs(k) * 0.1);
    }
    return m;
  };
  {
    const r = kf(t, [[0, 0], [T.lift, 0.5], [tLand, 1, ease.out]]);
    const yTop = Math.max(hs[lead], he[lead]) + K.clear;
    const at: V3 = [lerp(sp[lead][0], E[lead][0], r), 0, lerp(sp[lead][2], E[lead][2], r)], planted = t >= tLand;
    const y = kf(t, [[0, hs[lead]], [T.lift, yTop, ease.out], [tLand, he[lead], ease.in]]);
    feet[lead] = {at, y: planted || t <= 0 ? y : Math.max(y, clearOf(at[0], at[2])), planted, pitch: pitch.lead};
    const u = clamp((t - tOff) / (tLand2 - tOff)), a = sp[trail], c = E[trail];
    const m = ease.inOut(u), yb = up ? ease.out(u) : down ? ease.in(u) : m;
    const tat: V3 = [lerp(a[0], c[0], m), 0, lerp(a[2], c[2], m)], tPlanted = t < tOff || t >= tLand2;
    const ty = lerp(hs[trail], he[trail], yb) + K.trailClear * Math.sin(Math.PI * u);
    feet[trail] = {at: tat, y: tPlanted ? ty : Math.max(ty, clearOf(tat[0], tat[2])), planted: tPlanted, pitch: pitch.trail};
  }
  const L = (b.thigh + b.shin) * 0.995, H = b.ankle + b.shin + b.thigh;
  let rootAbs = sup + kf(t, keys((v) => v.root, P.root[1]));
  const targets = {} as Record<Side, V3>;
  for (const s of ['L', 'R'] as Side[]) {
    const fo = feet[s], pv = pivot(b, [0, 0, 0], fo.pitch, s);
    const at: V3 = [fo.at[0] + pv[0], 0, fo.at[2] + pv[2]];
    const soleAbs = fo.y + pv[1];
    // The hips stay within reach of each foot (the knees take up the rest).
    const ankle = soleAbs + b.ankle, d2 = (hx - at[0]) ** 2 + (hz - at[2]) ** 2;
    rootAbs = smin(rootAbs, ankle + Math.sqrt(Math.max(0, L * L - d2)) - H, 0.04);
    const own = hAt(at);
    targets[s] = [at[0], authored(soleAbs - lvl, own - lvl), at[2]];
  }

  // ---- The pose ----
  const S = standing(facing, hx, hz);
  const a0 = armOf(P, 'L'), up0 = isAngles(a0) ? a0.up : REST_ARM.up;
  const one = (k: (v: StepKey) => number, v0: number) => kf(t, keys(k, v0));
  const arm = (s: 'armL' | 'armR', up: number) => ({up: one((v) => v[s].up, up), bend: one((v) => v[s].bend, 14), out: one((v) => v[s].out, 8)});
  const pose: Pose = {
    ...S,
    root: [hx, rootAbs - lvl, hz],
    pelvis: one((v) => v.pelvis, P.pelvis), spine: one((v) => v.spine, P.spine), chest: one((v) => v.chest, P.chest), neck: one((v) => v.neck, P.neck),
    head: {yaw: 0, pitch: one((v) => v.head, P.head.pitch), roll: 0},
    armL: arm('armL', up0), armR: arm('armR', up0 - 6),
    legL: {to: targets.L}, legR: {to: targets.R},
    footL: feet.L.pitch, footR: feet.R.pitch,
  };
  const at = STEP_BEATS.findIndex((n) => t < T[n]), name = STEP_BEATS[at];
  const fn = name && fnOf(o[name]);
  if (fn) {
    const t0 = at ? T[STEP_BEATS[at - 1]] : 0, dur = T[name] - t0;
    Object.assign(pose, fn({...pose}, t - t0, f, {dur, u: (t - t0) / dur}));
  }
  const done = clamp((t - T.settle + 6) / 10);
  return {
    pose,
    contacts: (['L', 'R'] as Side[]).map((s) => ({name: `foot${s}`, at: targets[s], press: feet[s].planted ? 1 : 0})),
    breath: 1, sway: done, an: 0, se: 0, lag: {spine: 0, chest: 1, neck: 1, head: 2, arms: 2, hands: 3},
  };
};
