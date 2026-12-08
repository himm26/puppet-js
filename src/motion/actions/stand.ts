// Standing: the rest stance, turning on the spot, and standing up from anywhere.

import {Pose, LimbAngles, Side, stand as basePose, mixPose, mixLimb, reface, refacePose, squashOf} from '../../body/pose';
import {V3, clamp, lerp} from '../../math';
import {thighHands} from './sit';
import {Act, BodyOut, Contact, Env, Pt, soles, toChar} from '../env';
import {Clip, Ease, ease, kf, onPose, playClip} from '../kit';

export const REST_ARM: LimbAngles = {up: 3, bend: 14, out: 8};
export const STAND_Y = -0.04;

/** A relaxed standing pose at (x, z); feet given or set under the hips. */
export const standing = (facing: number, x: number, z: number, feet?: {L: V3; R: V3}): Pose =>
  basePose({
    facing,
    root: [x, STAND_Y, z],
    pelvis: 2,
    chest: -1,
    neck: 1,
    armL: {...REST_ARM},
    armR: {...REST_ARM},
    legL: {to: feet ? feet.L : [x + 0.05, 0, z + 0.27]},
    legR: {to: feet ? feet.R : [x - 0.06, 0, z - 0.27]},
    handL: {pose: 'relaxed', wrist: 8},
    handR: {pose: 'relaxed', wrist: 8},
  });

export const footContacts = (feet: {L: V3; R: V3}, press: number): Contact[] => [
  {name: 'footL', at: feet.L, press},
  {name: 'footR', at: feet.R, press},
];

// ---- Turning ----

/** Shortest turn from a to b, degrees (+ = to the left). */
export const turnBy = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;

/** Who leads a turn: the head (a look pulls him round; shoulders, then hips follow) or the hips (a body turn). */
export type TurnLead = 'head' | 'hips';

/**
 * A turn on the spot, or a short step to a new spot. The feet step round one after the other (the one on the turning
 * side first), and the head, shoulders and hips turn in order. Positions are worked out at the new facing, so the hips
 * never swing round the anchor. f1: the new facing; hips1: where the hips end (character space at f1).
 */
export const turnTo = (env: Env, P: Pose, f1: number, hips1?: V3, lead: TurnLead = 'head') => {
  const d = turnBy(P.facing, f1), F1 = P.facing + d;
  const sp = soles(env, P), P1 = refacePose(P, F1);
  const feet0 = {L: reface(sp.L, d), R: reface(sp.R, d)};
  const H0 = P1.root, H1: V3 = hips1 ? [hips1[0], STAND_Y, hips1[2]] : [H0[0], STAND_Y, H0[2]];
  const feet1 = {L: [H1[0] + 0.05, 0, H1[2] + 0.27] as V3, R: [H1[0] - 0.06, 0, H1[2] - 0.27] as V3};
  const far = (s: Side) => Math.hypot(feet1[s][0] - feet0[s][0], feet1[s][2] - feet0[s][2]);
  const first: Side = Math.abs(d) > 15 ? (d > 0 ? 'L' : 'R') : far('L') >= far('R') ? 'L' : 'R';
  const other: Side = first === 'L' ? 'R' : 'L';
  const move = Math.hypot(H1[0] - H0[0], H1[2] - H0[2]);
  const st = 8 + Math.min(6, Math.abs(d) / 30 + move * 4);
  const a1 = lead === 'head' ? 4 : 1, a2 = a1 + 0.6 * st, dur = Math.round(a2 + st + 6);
  const offs = lead === 'head' ? {head: 0, shoulders: 3, hips: 5} : {head: 6, shoulders: 3, hips: 0};
  const S = standing(F1, H1[0], H1[2], feet1);
  // The body over the steps: sink onto the pivot foot as the first one lifts, up a little in the middle, give on the
  // last plant; the arms open a touch for balance and trail.
  const big = clamp(Math.abs(d) / 90 + move);
  const turnClip: Clip = {
    keys: [
      {t: 0},
      {t: a1 + 2, y: -0.035, lean: 3, bend: 2, squash: 0.025, flat: true},
      {t: a2 + 0.4 * st, y: 0.006, squash: -0.012, arm: 7, armB: -5, elbow: 8, elbowB: 8},
      {t: a2 + st, y: -0.022, squash: 0.02, lean: -1},
      {t: dur},
    ],
    lag: {lean: 1, arm: 3, armB: 3, elbow: 4, elbowB: 4},
  };
  const at = (t: number): BodyOut => {
    const w = ease.inOut(clamp(t / dur));
    // Hips slowest (eased in and out), the head quickest and springing past a little before it settles.
    const k = (o: number, e: Ease = ease.inOut) => e(clamp((t - o) / (dur - 8)));
    const fH = P.facing + d * k(offs.hips), fS = P.facing + d * k(offs.shoulders);
    const fHd = fS + clamp(d * k(offs.head, ease.spring) + P.facing - fS, -25, 25);
    const step = (s: Side, t0: number) => {
      const u = clamp((t - t0) / st), e = ease.inOut(u), a = feet0[s], b = feet1[s];
      const lift = 0.1 * clamp(far(s) / 0.25) * Math.sin(Math.PI * u);
      return {at: [lerp(a[0], b[0], e), lift, lerp(a[2], b[2], e)] as V3, up: lift > 0.01};
    };
    const fs = {[first]: step(first, a1), [other]: step(other, a2)} as Record<Side, {at: V3; up: boolean}>;
    const base = mixPose(P1, S, w);
    const m = ease.inOut(clamp((t - a1) / (dur - a1 - 3)));
    const pose: Pose = {
      ...base,
      root: [lerp(H0[0], H1[0], m), lerp(H0[1], H1[1], w), lerp(H0[2], H1[2], m)],
      twist: base.twist + (fS - fH),
      head: {...base.head, yaw: base.head.yaw + (fHd - fS)},
      legL: {to: fs.L.at},
      legR: {to: fs.R.at},
      footL: fs.L.up ? 8 : 0,
      footR: fs.R.up ? 8 : 0,
    };
    const back = fH - F1;
    return {
      pose: refacePose(onPose(pose, playClip(turnClip, t, big), first), fH),
      contacts: [
        {name: 'footL', at: reface(fs.L.at, back), press: fs.L.up ? 0 : 0.5},
        {name: 'footR', at: reface(fs.R.at, back), press: fs.R.up ? 0 : 0.5},
      ],
      breath: 1,
      sway: w,
    };
  };
  return {dur, at};
};

// ---- Standing ----

export type StandOpts = {
  /** Turn to this facing: the feet step round (see turnTo). */
  facing?: number;
  /** Step to this scene point (a short way; walk for longer). */
  to?: Pt;
  /** Old spelling of `to`: still works, warns once. */
  at?: Pt;
  /** Who leads a turn. Default 'head'. */
  lead?: TurnLead;
  /** Getting up from a seat: fast (startled) instead of an ordinary rise. */
  fast?: boolean;
  /** From a walk or run: pull up short, in about a step, checking back (seeing something). */
  brake?: boolean;
};

/** Stand, alive. Keeps where he is (and his planted feet); turns or steps when asked; gets up properly from a seat. */
export const standAct = (o: StandOpts = {}): Act<BodyOut> => (t, f, env, from) => {
  const prev = from(), P = prev.pose;
  const seated = P.root[1] < -0.5;
  if (!seated && (o.to || (o.facing !== undefined && Math.abs(turnBy(P.facing, o.facing)) > 1))) {
    const f1 = o.facing ?? P.facing;
    const turn = turnTo(env, P, f1, o.to ? toChar(env, f1, o.to) : undefined, o.lead);
    return turn.at(Math.min(t, turn.dur));
  }
  const facing = P.facing;
  const sp = soles(env, P);
  let x = P.root[0], z = P.root[2];
  if (o.to) [x, , z] = toChar(env, facing, o.to);
  const keepFeet = !o.to && sp.down && Math.abs(sp.L[0] - x) < 0.7 && Math.abs(sp.R[0] - x) < 0.7;
  if (seated) x = (sp.L[0] + sp.R[0]) / 2 - 0.1;
  const feet = seated || keepFeet ? {L: sp.L, R: sp.R} : undefined;
  const S = standing(facing, x, z, feet);
  const done: BodyOut = {pose: S, contacts: footContacts(feet ?? {L: [x + 0.05, 0, z + 0.27], R: [x - 0.06, 0, z - 0.27]}, 0.5), breath: 1, sway: 1};
  if (!seated) return done;
  // Getting up: weight forward over the feet, hands push off the thighs, rise, settle. Fast: the same, quicker.
  const T = (x: number) => x * (o.fast ? 0.8 : 1);
  // A small rock back first (anticipation), then the weight goes forward; the rise overshoots a touch and settles.
  // One curve per part through its keys: the weight passes forward into the rise without stopping.
  const lean = kf(t, [[0, 0], [T(3), -0.15], [T(11), 1], [T(22), 0.55], [T(31), -0.06], [T(39), 0]]);
  const rise = kf(t, [[0, 0], [T(9), 0.03], [T(25), 1.03], [T(33), 1]]);
  const fwd = kf(t, [[0, 0], [T(7), 0.15], [T(23), 1]]);
  const pushOf = (s: Side) => kf(t - (s === 'R' ? 0 : 3), [[0, 0], [T(6), 1], [T(15), 1], [T(24), 0]]);
  const pose0 = mixPose(P, S, rise);
  const pose: Pose = {
    ...pose0,
    root: [lerp(P.root[0], x, fwd), lerp(P.root[1], STAND_Y, rise), lerp(P.root[2], z, fwd)],
    pelvis: pose0.pelvis + 40 * lean,
    spine: pose0.spine + 8 * lean,
    neck: pose0.neck - 14 * lean,
    legL: {to: sp.L},
    legR: {to: sp.R},
  };
  const th = thighHands(env.body, pose, 0.8);
  const seat = prev.contacts.find((c) => c.name === 'seat');
  // Drawn out tall as the legs straighten, round again at the top.
  const st = kf(t, [[T(9), 0], [T(20), 0.05], [T(30), 0]]);
  return {
    lag: o.fast ? {spine: 0, chest: 1, neck: 1, head: 2, arms: 2, hands: 3} : {spine: 1, chest: 2, neck: 2, head: 3, arms: 3, hands: 4},
    pose: {...pose, armL: mixLimb(pose.armL, th.armL, pushOf('L')), armR: mixLimb(pose.armR, th.armR, pushOf('R')), stretch: 1 + st, squash: squashOf(-0.6 * st)},
    contacts: [
      ...footContacts({L: sp.L, R: sp.R}, 0.5 + 0.4 * lean),
      ...(seat ? [{...seat, press: seat.press * (1 - clamp(rise * 3))}] : []),
    ],
    breath: rise,
    sway: rise,
  };
};
