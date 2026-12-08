// Small kit for authoring motion: easing, keyframes, seeded noise, and clips (short authored moves as data).

import {Pose, Limb, Side, isAngles} from '../body/pose';
import {V3, lerp} from '../math';
import {mix3} from '../math';

export type Ease = (x: number) => number;

export const ease = {
  linear: (x: number) => x,
  inOut: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  sine: (x: number) => (1 - Math.cos(Math.PI * x)) / 2,
  in: (x: number) => x * x,
  out: (x: number) => 1 - (1 - x) * (1 - x) * (1 - x),
  /** Out past the end and back: a settle with overshoot. */
  back: (x: number) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2),
  /** A damped spring from rest: gets there, overshoots about 5%, settles. */
  spring: (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const u = x * x * (3 - 2 * x) * 0.5 + x * 0.5; // starts from rest
    return 1 - Math.cos(u * Math.PI * 1.5) * Math.exp(-3 * u);
  },
};

export type KeyMark = Ease | 'flat';
export type Key = [number, number, KeyMark?];

/** Slope at key i: Catmull-Rom through the neighbours, zero at the ends, at a turning point and at a flat key. */
const slopeAt = (keys: Key[], i: number) => {
  const n = keys.length;
  if (i === 0 || i === n - 1 || keys[i][2] === 'flat') return 0;
  const [tp, vp] = keys[i - 1], [tc, vc] = keys[i], [tn, vn] = keys[i + 1];
  const d0 = (vc - vp) / Math.max(1e-6, tc - tp), d1 = (vn - vc) / Math.max(1e-6, tn - tc);
  // An extreme (the values turn back) stops there: the curve never swings past a key's value.
  if (d0 * d1 <= 0) return 0;
  const m = (d0 * (tn - tc) + d1 * (tc - tp)) / Math.max(1e-6, tn - tp);
  // Limited so a segment never overshoots its own ends (Fritsch-Carlson).
  return Math.sign(m) * Math.min(Math.abs(m), 3 * Math.abs(d0), 3 * Math.abs(d1));
};

/**
 * A keyed number: one smooth curve through keys [time, value, mark?] (cubic Hermite, Catmull-Rom slopes), so the
 * value passes through a key without stopping. It starts and ends at rest, stops at a key where it turns back, and at
 * a key marked 'flat'. Holds the first and last values outside the keys.
 */
export const kf = (t: number, keys: Key[]): number => {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0][1];
  if (t >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0;
  while (i < n - 2 && t > keys[i + 1][0]) i++;
  const [t0, v0] = keys[i], [t1, v1, e] = keys[i + 1], h = Math.max(1e-6, t1 - t0), u = (t - t0) / h;
  if (typeof e === 'function') return lerp(v0, v1, e(u));
  return hermite(v0, slopeAt(keys, i), v1, slopeAt(keys, i + 1), h, u);
};

/** Seeded random in 0..1. */
export const rand = (n: number, seed = 0) => {
  const x = Math.sin(n * 127.1 + seed * 311.7 + 0.31) * 43758.5453;
  return x - Math.floor(x);
};

/** Smooth seeded noise in -1..1. */
export const noise = (x: number, seed = 0) => {
  const i = Math.floor(x), u = x - i;
  return lerp(rand(i, seed), rand(i + 1, seed), u * u * (3 - 2 * u)) * 2 - 1;
};

export const bez3 = (a: V3, c: V3, b: V3, t: number): V3 => mix3(mix3(a, c, t), mix3(c, b, t), t);
export const rad2deg = (r: number) => (r * 180) / Math.PI;
/** Cubic Hermite from (p0, v0) to (p1, v1) over a span T; u = 0..1. */
export const hermite = (p0: number, v0: number, p1: number, v1: number, T: number, u: number) =>
  (2 * u ** 3 - 3 * u ** 2 + 1) * p0 + (u ** 3 - 2 * u ** 2 + u) * T * v0 + (-2 * u ** 3 + 3 * u ** 2) * p1 + (u ** 3 - u ** 2) * T * v1;

// ---- Clips: short authored moves as data ----

/**
 * Offsets a clip lays on the body. y: hips up (head heights); x: hips forward; lean: from the hips (degrees, +
 * forward); bend: rounds the back (+) or arches it; neck, head: + forward / chin down; twist: shoulders to the left;
 * arm / elbow: the lead arm's swing forward and elbow bend; armB / elbowB: the other arm's; squash: whole body (+
 * wider and shorter, - taller and thinner, area kept); stretch: torso length (+ longer).
 */
export type ClipField = 'y' | 'x' | 'lean' | 'bend' | 'neck' | 'head' | 'twist' | 'arm' | 'elbow' | 'armB' | 'elbowB' | 'squash' | 'stretch';
export type ClipKey = {t: number; flat?: boolean} & Partial<Record<ClipField, number>>;
/** keys: one curve per field through the keys that set it (see kf); a field is 0 at the first and last key unless they set it. lag: frames a field trails. */
export type Clip = {keys: ClipKey[]; lag?: Partial<Record<ClipField, number>>};
export type ClipOut = Partial<Record<ClipField, number>>;

const CLIP_FIELDS: ClipField[] = ['y', 'x', 'lean', 'bend', 'neck', 'head', 'twist', 'arm', 'elbow', 'armB', 'elbowB', 'squash', 'stretch'];

/** A clip's offsets t frames in, times k. */
export const playClip = (c: Clip, t: number, k = 1): ClipOut => {
  const o: ClipOut = {};
  if (k === 0) return o;
  const t0 = c.keys[0].t, t1 = c.keys[c.keys.length - 1].t;
  for (const fd of CLIP_FIELDS) {
    const tt = t - (c.lag?.[fd] ?? 0);
    if (tt <= t0 || tt >= t1) continue;
    const ks: Key[] = c.keys.filter((q) => q[fd] !== undefined).map((q) => [q.t, q[fd]!, q.flat ? 'flat' : undefined]);
    if (!ks.length) continue;
    if (ks[0][0] > t0) ks.unshift([t0, 0]);
    if (ks[ks.length - 1][0] < t1) ks.push([t1, 0]);
    o[fd] = kf(tt, ks) * k;
  }
  return o;
};

/** A clip's offsets on a pose. lead: the side of the lead arm (arm / elbow); the other takes armB / elbowB. */
export const onPose = (p: Pose, o: ClipOut, lead: Side = 'L'): Pose => {
  const v = (fd: ClipField) => o[fd] ?? 0;
  const lean = v('lean'), bend = v('bend');
  const arm = (l: Limb, up: number, bd: number): Limb => (isAngles(l) && (up || bd) ? {...l, up: l.up + up, bend: Math.max(0, l.bend + bd)} : l);
  const [aL, eL, aR, eR] = lead === 'L' ? [v('arm'), v('elbow'), v('armB'), v('elbowB')] : [v('armB'), v('elbowB'), v('arm'), v('elbow')];
  const q = v('squash'), sq = p.squash ?? [1, 1];
  return {
    ...p,
    root: [p.root[0] + v('x'), p.root[1] + v('y'), p.root[2]],
    pelvis: p.pelvis + 0.6 * lean,
    spine: p.spine + 0.25 * lean + 0.5 * bend,
    chest: p.chest + 0.15 * lean + 0.5 * bend,
    twist: p.twist + v('twist'),
    neck: p.neck + v('neck') - 0.3 * lean,
    head: {...p.head, pitch: p.head.pitch + v('head') - 0.2 * lean},
    armL: arm(p.armL, aL, eL),
    armR: arm(p.armR, aR, eR),
    stretch: (p.stretch ?? 1) + v('stretch'),
    squash: q ? [sq[0] / (1 - q), sq[1] * (1 - q)] : p.squash,
  };
};
