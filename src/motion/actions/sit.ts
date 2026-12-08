// Sitting down on a seat (any object with a seat point) and sitting back.

import {Pose, Limb, LimbAngles, LimbTarget, Side, stand as basePose, mixPose, mixLimb, reface, squashOf} from '../../body/pose';
import {BodyShape} from '../../types';
import {Placement, solve, ik2, standHeight} from '../../body/skeleton';
import {V2, V3, clamp, lerp, deg, add3} from '../../math';
import {footContacts, turnBy, turnTo} from './stand';
import {Act, BodyOut, Contact, Env, Pt, armOf, sgn, soles, toChar} from '../env';
import {ease, kf} from '../kit';

/**
 * A host object to sit on. seat = where the bottom rests on the cushion (deep in the seat), back = a point on the
 * backrest surface, both scene px. soft = how far the cushion gives under full weight, px.
 */
export type Seat = {seat: Pt; back?: Pt; soft?: number; /** The facing to sit at. */ facing?: number};
export type SitOpts = {
  slouch?: number;
  facing?: number;
  /** Lean back on the backrest (default true); false = sit up straight. */
  lean?: boolean;
  /** Already seated: frames to shift into the new posture (default 26). */
  over?: number;
};

/** Where the hips stand before sitting: in front of the seat, character space at the sitting facing. */
const spotOf = (env: Env, obj: Seat, facing: number): V3 => {
  const s = toChar(env, facing, obj.seat);
  return [s[0] + 0.8 * env.body.thigh, 0, s[2]];
};

/** The scene point (floor, px) to walk to before sitting on a seat: sit() then only turns and sits. */
export const sitSpot = (obj: Seat, body: BodyShape, place: Placement): V3 => {
  const f = obj.facing ?? 40, env = {body, place} as Env;
  return solve(body, basePose({facing: f}), place).toScene(spotOf(env, obj, f));
};

/**
 * Pelvis lean that puts the back on the backrest. The backrest is a line through the host's point B, leaning back
 * 12 degrees, so a slouched (rounded) back can touch it higher or lower than B. Returns the lean and the touch point.
 */
const fitBack = (b: BodyShape, hip: V2, B: V2, spine: number, chest: number): {pelvis: number; at: V2} => {
  const n: V2 = [Math.cos(deg(12)), Math.sin(deg(12))]; // out of the backrest, forward and a little up
  const gap = (pel: number) => {
    const segs: [number, number, number, number][] = [
      [pel + spine, b.lowerSpine, b.hips.d, b.waist.d],
      [pel + spine + chest, b.upperSpine, b.waist.d, b.chest.d],
    ];
    let o: V2 = hip, g = Infinity, at: V2 = B;
    for (const [a, len, d0, d1] of segs) {
      const r = deg(a), u: V2 = [Math.sin(r), Math.cos(r)], fw: V2 = [Math.cos(r), -Math.sin(r)];
      for (let i = 0; i <= 10; i++) {
        const k = i / 10, d = lerp(d0, d1, k) + 0.04;
        const q: V2 = [o[0] + u[0] * len * k - fw[0] * d, o[1] + u[1] * len * k - fw[1] * d];
        const gi = (q[0] - B[0]) * n[0] + (q[1] - B[1]) * n[1];
        if (q[1] > hip[1] && gi < g) {
          g = gi;
          at = [q[0] - n[0] * gi, q[1] - n[1] * gi];
        }
      }
      o = [o[0] + u[0] * len, o[1] + u[1] * len];
    }
    return {g, at}; // g > 0: the back is still in front of the backrest
  };
  let lo = -50, hi = 30;
  if (gap(hi).g <= 0) return {pelvis: hi, at: gap(hi).at};
  if (gap(lo).g > 0) return {pelvis: lo, at: gap(lo).at};
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (gap(m).g > 0) hi = m;
    else lo = m;
  }
  return {pelvis: (lo + hi) / 2, at: gap((lo + hi) / 2).at};
};

/** Hands resting on the thighs, from where the legs are. */
export const thighHands = (b: BodyShape, p: Pose, k = 0.58): Pick<Pose, 'armL' | 'armR' | 'handL' | 'handR'> => {
  const hip: V3 = [p.root[0], standHeight(b) + p.root[1], p.root[2]];
  const hand = (s: Side): Limb => {
    const g = sgn(s), hp = add3(hip, [0, 0, g * b.hipW]);
    const leg = (s === 'L' ? p.legL : p.legR) as LimbTarget;
    const {mid} = ik2(hp, add3(leg.to, [0, b.ankle, 0]), b.thigh, b.shin, leg.pole ?? [1, 0.15, g * 0.12]);
    return {to: [lerp(hp[0], mid[0], k), lerp(hp[1], mid[1], k) + b.thighR[0] + 0.03, lerp(hp[2], mid[2], k) - g * 0.03], pole: [-0.5, -0.5, g * 0.9]};
  };
  return {armL: hand('L'), armR: hand('R'), handL: {pose: 'relaxed', wrist: 24}, handR: {pose: 'relaxed', wrist: 10}};
};

/**
 * Sit on a host object. From standing: glance, bend, hips back and down on an arc with the torso counter-leaning,
 * drop the last bit (the cushion takes the weight and rebounds), feet shuffle forward, then lean back onto the
 * backrest. From sitting: shift to the new posture (slouch). Reports seat, back and foot contacts.
 */
export const sitAct = (obj: Seat, o: SitOpts = {}): Act<BodyOut> => (t, f, env, from) => {
  const P = from().pose;
  if (P.root[1] < -0.45) return sitCore(obj, o)(t, f, env, from);
  // Standing somewhere else or facing elsewhere: step round into the spot first (a turn while arriving).
  const facing = o.facing ?? obj.facing ?? P.facing, spot = spotOf(env, obj, facing);
  const here = reface(P.root, turnBy(P.facing, facing));
  if (Math.abs(turnBy(P.facing, facing)) < 8 && Math.hypot(here[0] - spot[0], here[2] - spot[2]) < 0.35)
    return sitCore(obj, {...o, facing: P.facing})(t, f, env, from);
  const turn = turnTo(env, P, facing, spot, 'head');
  if (t < turn.dur) return turn.at(t);
  const T0 = turn.at(turn.dur);
  return sitCore(obj, {...o, facing: T0.pose.facing})(t - turn.dur, f, env, () => T0);
};

const sitCore = (obj: Seat, o: SitOpts = {}): Act<BodyOut> => (t, f, env, from) => {
  const b = env.body, prev = from(), P = prev.pose;
  const facing = o.facing ?? P.facing;
  const sl = clamp(o.slouch ?? 0.25);
  const seat = toChar(env, facing, obj.seat);
  const back = obj.back ? toChar(env, facing, obj.back) : null;
  const soft = (obj.soft ?? env.place.scale * 0.12) / env.place.scale;
  const H = standHeight(b);
  const touchY = seat[1] + b.thighR[0] + 0.04 - H; // root y with the bottom just on the cushion
  // Deep in the seat: with a backrest, the hips go back until the bottom meets it (12-degree backrest line).
  const deep = back ? back[0] - (H + touchY - back[1]) * Math.tan(deg(12)) + b.hips.d + 0.06 : Infinity;
  const hipX = Math.min(seat[0] + 0.04, deep) + sl * 0.25, z = seat[2];
  const restPress = 0.72 + 0.15 * sl;
  const up = {pelvis: 6, spine: 2, chest: 5};
  const spineL = 3 + sl * 10, chestL = 7 + sl * 16;
  const fit = back ? fitBack(b, [hipX, H + touchY - restPress * soft], [back[0], back[1]], spineL, chestL) : null;
  const pelvisL = fit ? fit.pelvis : -4;
  const backAt: V3 | null = fit ? [fit.at[0], fit.at[1], z] : null;
  const fx = hipX + b.thigh * 0.95 + 0.08 + sl * 0.4; // knees about level with the hips, shins near vertical
  const feetSit = {L: [fx + 0.1, 0, z + b.hipW + 0.16] as V3, R: [fx - 0.04, 0, z - b.hipW - 0.1] as V3};

  /** Seated posture: L = 0 upright, 1 leaned on the backrest. */
  const seated = (L: number, press: number, feet: {L: V3; R: V3}): Pose => {
    const pel = lerp(up.pelvis, pelvisL, L), sp = lerp(up.spine, spineL, L), ch = lerp(up.chest, chestL, L);
    const neck = 6 + sl * 8 + Math.max(0, -pel) * 0.45;
    const p = basePose({
      facing,
      root: [hipX, touchY - press * soft, z],
      pelvis: pel,
      spine: sp,
      chest: ch,
      neck,
      head: {yaw: 0, pitch: clamp(-(pel + sp + ch + neck) + 6, -40, 40), roll: 0},
      legL: {to: feet.L, pole: [1, 0.3, 0.22]},
      legR: {to: feet.R, pole: [1, 0.3, -0.16]},
    });
    return {...p, ...thighHands(b, p)};
  };
  const contacts = (p: Pose, press: number, L: number, feet: {L: V3; R: V3}): Contact[] => [
    {name: 'seat', at: [p.root[0] - 0.06, seat[1] - press * soft, z], press},
    ...(backAt && L > 0.5 ? [{name: 'back', at: backAt, press: ((L - 0.5) / 0.5) * (0.55 + 0.35 * sl)}] : []),
    ...footContacts(feet, 0.3),
  ];
  const out = (pose: Pose, press: number, L: number, feet: {L: V3; R: V3}, live = 1): BodyOut =>
    ({pose, contacts: contacts(pose, press, L, feet), breath: live, sway: 0.15 * live});
  const Lend = back && o.lean !== false ? 1 : 0;

  if (P.root[1] < -0.45) {
    // Already sitting: settle into the new posture. With `over`, the key's own blend (as long) does the shift, from
    // the body as it is moving then.
    const w = o.over === undefined ? ease.inOut(clamp(t / 26)) : 1;
    const S = seated(Lend, restPress, feetSit);
    return out(mixPose(P, S, w), restPress, Lend, feetSit);
  }

  const T = {land: 26, settle: 46, leaned: 74};
  const sp = soles(env, P);
  const x0 = P.root[0], y0 = P.root[1];
  const d = kf(t, [[0, 0], [T.land, 1, (x) => x * x]]); // one accelerating drop, no lull part-way
  const xb = kf(t, [[0, 0], [7, 0.15], [18, 0.85], [T.land, 1]]);
  const press = kf(t, [[T.land - 1, 0], [T.land + 3, 1, ease.out], [T.land + 9, 0.55], [T.land + 16, restPress + 0.07], [T.settle, restPress]]);
  const lean = kf(t, [[0, 0], [9, 1], [T.land, 0.75], [T.land + 8, 0.3], [T.settle, 0]]);
  const L = Lend * kf(t, [[T.settle - 4, 0], [T.leaned, 1]]);
  const reach = (s: Side) => kf(t - (s === 'L' ? 0 : 5), [[10, 1], [T.land - 2, 0.85], [T.land + 8, 0]]);
  const glance = kf(t, [[0, 0], [6, 1], [17, 0]]);
  const step = (a: V3, b2: V3, t0: number): V3 => {
    const k = clamp((t - t0) / 10), e = ease.inOut(k);
    return [lerp(a[0], b2[0], e), 0.1 * Math.sin(Math.PI * k), lerp(a[2], b2[2], e)];
  };
  const feet = {L: step(sp.L, feetSit.L, T.land + 9), R: step(sp.R, feetSit.R, T.land + 15)};
  const S = seated(L, press, feet);
  const reachArm: LimbAngles = {up: 34, bend: 32, out: 16};
  const pose: Pose = {
    ...S,
    facing: lerp(P.facing, facing, xb),
    root: [lerp(x0, hipX, xb), lerp(y0, touchY, d) - press * soft, lerp(P.root[2], z, xb)],
    pelvis: lerp(P.pelvis, S.pelvis, d) + 30 * lean,
    spine: lerp(P.spine, S.spine, d) + 8 * lean,
    chest: lerp(P.chest, S.chest, d),
    neck: lerp(P.neck, S.neck, d) - 12 * lean,
    head: {...S.head, pitch: lerp(P.head.pitch, S.head.pitch, d) + 16 * glance},
  };
  // Arms: from where they were to a balancing reach, then down onto the thighs where they now are.
  const th = thighHands(b, pose);
  // One hand leads (the one nearer the seat reaches first), the other follows a few frames behind; they land apart.
  const reachL: LimbAngles = reachArm, reachR: LimbAngles = {up: 26, bend: 44, out: 12};
  const arm = (s: Side): Limb => {
    const ts = t - (s === 'L' ? 0 : 3), ra = s === 'L' ? reachL : reachR;
    return ts < 10 ? mixLimb(armOf(P, s), ra, ease.inOut(clamp(ts / 10))) : mixLimb(armOf(th, s), ra, reach(s));
  };
  // The drop lands in a squash (the body gives as the cushion does), then a touch of rebound.
  const sq = kf(t, [[T.land - 2, 0], [T.land + 2, 0.06, 'flat'], [T.land + 8, -0.012], [T.land + 15, 0]]);
  const posed: Pose = {...pose, armL: arm('L'), armR: arm('R'), handL: t < 20 ? P.handL : th.handL, handR: t < 25 ? P.handR : th.handR, squash: squashOf(sq), stretch: 1 - 0.6 * sq};
  const live = clamp((t - T.land) / 30);
  // The head and arms come down after the hips, and the hands last.
  return {...out(posed, press, L, feet, live), lag: {spine: 1, chest: 2, neck: 3, head: 4, arms: 3, hands: 5}};
};
