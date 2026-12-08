// Smoothing: the timeline's pose for each frame is a target; what is drawn follows it through a spring per part, so
// velocity never jumps and nothing stops dead on a key. Each spring tracks with feed-forward (the target's own speed,
// as the median of three frame steps), so steady motion passes unchanged and only changes of speed are softened; a
// one-frame pop is spread over a few frames instead of passed on. Parts nearer the core follow a little quicker than
// the extremities (hips, then chest, then head; shoulder, then elbow, then hand).
//
// Pure in the frame: the springs are run from a fixed start frame at a fixed step and cached, so a frame gives the
// same pose whichever order frames are asked in. Legs are not filtered (planted feet stay exact), nor is the facing.

import {Pose, Limb, Side, reface, isTarget} from '../body/pose';
import {Solved, solve} from '../body/skeleton';
import {V3, sub3, dot3, mix3, add3, mul3, norm3, clamp} from '../math';

/** How a part follows: period in frames (smaller = quicker) and damping (1 = no overshoot, less = a little). */
type Part = {period: number; zeta: number};

const P = (period: number, zeta: number): Part => ({period, zeta});
// A safety net only: the order and the delays of overlap now come from the actions' own lag (timeline stagger) and the
// overshoot from the settle, so these are short and near critically damped, and do not add a second lag on top.
const ROOT = P(3, 1), ROOT_Y = P(4, 0.95), HIPS = P(3.5, 0.95), SPINE = P(4, 0.9), CHEST = P(4.5, 0.9), NECK = P(5, 0.85), HEAD = P(5.5, 0.85);
const WRIST = P(6, 0.8), ELBOW = P(4.5, 0.9), HAND = P(5.5, 0.85);

/** The parts, in the order toVec lays them out. */
export const PARTS: Part[] = [
  ROOT, ROOT_Y, ROOT, // the hips' height follows a little softer (rising, dropping into a seat)
  HIPS, HIPS, HIPS, // pelvis, hipYaw, hipRoll
  SPINE,
  CHEST, CHEST, CHEST, CHEST, // chest, twist, chestRoll, shrug
  NECK,
  HEAD, HEAD, HEAD,
  WRIST, WRIST,
  HAND, HAND, HAND, ELBOW, ELBOW, ELBOW, // left arm: hand then elbow, chest-local
  HAND, HAND, HAND, ELBOW, ELBOW, ELBOW, // right arm
];
const ARM = {L: 17, R: 23};

const chestLocal = (r: Solved, q: V3): V3 => {
  const d = sub3(q, r.j.chest), B = r.frames.chest;
  return [dot3(d, B.f), dot3(d, B.u), dot3(d, B.l)];
};

/** The palm centre (what an arm's IK target means): half a hand on from the wrist along the forearm. */
const palm = (r: Solved, s: Side): V3 => {
  const w = r.j[`wrist${s}`], e = r.j[`elbow${s}`];
  return add3(w, mul3(norm3(sub3(w, e)), r.body.hand * 0.5));
};

/** A pose (and its solve) as the numbers the springs work on. The root is taken in facing-0 space. */
export const toVec = (p: Pose, r: Solved): number[] => {
  const arm = (s: Side) => [...chestLocal(r, palm(r, s)), ...chestLocal(r, r.j[`elbow${s}`])];
  return [
    ...reface(p.root, -p.facing),
    p.pelvis, p.hipYaw ?? 0, p.hipRoll ?? 0,
    p.spine,
    p.chest, p.twist, p.chestRoll ?? 0, p.shrug ?? 0,
    p.neck,
    p.head.yaw, p.head.pitch, p.head.roll,
    p.handL.wrist, p.handR.wrist,
    ...arm('L'), ...arm('R'),
  ];
};

/**
 * The filtered numbers back onto the target pose. Arms become chest-space targets (so they ride on the filtered chest
 * and lag it), except as far as `pin` says the arm must land exactly where the act put it (a hand-over).
 */
export const fromVec = (p: Pose, r: Solved, v: number[], pin: {L: number; R: number}, aimed?: {L: boolean; R: boolean}): Pose => {
  const torso: Pose = {
    ...p,
    root: reface([v[0], v[1], v[2]], p.facing),
    pelvis: v[3], hipYaw: v[4], hipRoll: v[5],
    spine: v[6],
    chest: v[7], twist: v[8], chestRoll: v[9], shrug: v[10],
    neck: v[11],
    head: {yaw: v[12], pitch: v[13], roll: v[14]},
    // An arm aimed at a point (a pen tip on paper) keeps its wrist exactly: the point of the hand depends on it.
    handL: {...p.handL, wrist: aimed?.L ? p.handL.wrist : v[15]},
    handR: {...p.handR, wrist: aimed?.R ? p.handR.wrist : v[16]},
  };
  // A foot on the ground must still be reached: where the filtered hips came out higher than the legs allow, lower
  // them just enough (a planted foot would otherwise slide).
  let q = solve(r.body, torso, r.place), dy = 0;
  const L = 0.9995 * (r.body.thigh + r.body.shin);
  for (const s of ['L', 'R'] as Side[]) {
    const leg = s === 'L' ? p.legL : p.legR, to = isTarget(leg) ? leg.to : undefined;
    if (!to || to[1] > 0.5) continue;
    const h = sub3(q.j[`hip${s}`], [to[0], q.ground ? q.ground.footY[s] : to[1] + r.body.ankle, to[2]]), xz = h[0] * h[0] + h[2] * h[2];
    if (xz < L * L && h[0] * h[0] + h[1] * h[1] + h[2] * h[2] > L * L) dy = Math.max(dy, h[1] - Math.sqrt(L * L - xz));
  }
  // Only the small overshoot the filter adds; a target out of reach in the pose itself (a swinging foot) is left be.
  dy *= 1 - clamp((dy - 0.02) / 0.03);
  if (dy > 0) q = solve(r.body, (torso.root = [torso.root[0], torso.root[1] - dy, torso.root[2]], torso), r.place);
  const arm = (s: Side): Limb => {
    const own = s === 'L' ? p.armL : p.armR;
    if (pin[s] >= 1) return own;
    const i = ARM[s], tH = chestLocal(r, palm(r, s)), tE = chestLocal(r, r.j[`elbow${s}`]);
    const cH = mix3([v[i], v[i + 1], v[i + 2]], tH, pin[s]), cE = mix3([v[i + 3], v[i + 4], v[i + 5]], tE, pin[s]);
    // A chest-space target, the elbow's way given by a pole through the filtered elbow.
    const Bc = r.frames.chest, shc = chestLocal(r, r.j[`shoulder${s}`]);
    const d = sub3(cE, mix3(shc, cH, 0.5));
    const pole: V3 = [0, 1, 2].map((k) => Bc.f[k] * d[0] + Bc.u[k] * d[1] + Bc.l[k] * d[2]) as V3;
    return {to: cH, space: 'chest', pole, blended: true};
  };
  return {...torso, armL: arm('L'), armR: arm('R')};
};

const median3 = (a: number, b: number, c: number) => Math.max(Math.min(a, b), Math.min(Math.max(a, b), c));

/**
 * Run the springs one frame, from frame g (state x, v) to g + 1, toward targets T[g-1..g+2]. soft scales every period
 * (0 = off: follow exactly; above 1 = softer); it can change per frame (a startle snaps).
 */
export const step = (x: number[], v: number[], T: (k: number) => number[], g: number, soft: number) => {
  const a = T(g - 1), b = T(g), c = T(g + 1), d = T(g + 2);
  for (let i = 0; i < x.length; i++) {
    if (soft <= 0) {
      x[i] = c[i];
      v[i] = c[i] - b[i];
      continue;
    }
    const w = (2 * Math.PI) / (PARTS[i].period * soft), z = PARTS[i].zeta;
    const tv = median3(b[i] - a[i], c[i] - b[i], d[i] - c[i]);
    // Enough substeps that the integration stays stable however quick the spring (w h <= 0.4).
    const N = Math.max(4, Math.ceil(w / 0.4)), h = 1 / N;
    for (let n = 0; n < N; n++) {
      const t = b[i] + (c[i] - b[i]) * (n + 0.5) * h;
      const acc = w * w * (t - x[i]) + 2 * z * w * (tv - v[i]);
      v[i] += acc * h;
      x[i] += v[i] * h;
    }
  }
};
