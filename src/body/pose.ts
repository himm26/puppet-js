// A pose is the whole body as numbers. Angles are degrees. Lengths are head heights.
//
// Character space: X = forward, Y = up, Z = to the character's left. The origin (the "anchor") is the
// point on the ground under the hips.

import {V3, lerp} from '../math';

export type Side = 'L' | 'R';

/**
 * A limb set by angles, measured against the character's own axes (not the torso), so arms hang down
 * even when the torso leans.
 * Arm: up 0 = hangs down, 90 = points forward, 180 = overhead, negative = behind. bend = elbow, 0..150.
 * Leg: up 0 = straight down, 90 = thigh forward. bend = knee, 0..150 (the shin folds back).
 * out = away from the body side. turn (arms) = forearm swung in across the body.
 */
export type LimbAngles = {up: number; bend: number; out?: number; turn?: number};

/**
 * A limb set by where its end should be; the library bends the elbow or knee (IK).
 * Arm: `to` is the palm centre. Leg: `to` is the sole under the ankle (up = 0 means planted on the floor).
 * space: 'anchor' = character space; 'hip' / 'chest' / 'head' = relative to that part and turning with it;
 * 'scene' = scene px [x, y, depth], depth 0 = the character's own depth.
 * pole: which way the elbow or knee points, in character space (optional).
 */
export type LimbTarget = {to: V3; space?: 'anchor' | 'hip' | 'chest' | 'head' | 'scene'; pole?: V3; /** Set on targets the library itself makes (the arm blend's path points, the smoothed arm), so a miss report skips them. */ blended?: true};

/** A blend between two limb settings; made by mixPose. */
export type LimbMix = {mix: [Limb, Limb]; t: number};

export type Limb = LimbAngles | LimbTarget | LimbMix;

export const HAND_POSES = ['relaxed', 'open', 'fist', 'grip', 'hold', 'point'] as const;
export type HandPose = (typeof HAND_POSES)[number];
export type Finger = 'index' | 'middle' | 'ring' | 'little';
/**
 * Fine control over a hand's shape, over its pose or grip: any finger's three joint bends (degrees, root first), its
 * sideways spread, the thumb (ab: away from the palm, opp: across it 0..1, bend: its two joints), and turn: how far
 * the hand turns about its fingers (degrees).
 */
export type HandTweak = {
  curl?: Partial<Record<Finger, [number, number, number]>>; spread?: Partial<Record<Finger, number>>;
  thumb?: Partial<{ab: number; opp: number; bend: [number, number]}>; turn?: number;
};

/**
 * A hand's shape changes as a pose carries them: a tweak, tweaks applied in turn, or a blend of two part way (made by
 * blending poses; resolved against the hand's own shape when it is drawn, so every joint eases).
 */
export type HandShape = HandTweak | HandShape[] | {mix: [HandShape | undefined, HandShape | undefined, number]};
/** Blend two hands' shape changes, w of the way from a to b. */
export const mixShape = (a: HandShape | undefined, b: HandShape | undefined, w: number): HandShape | undefined =>
  a === b || w <= 0 ? a : w >= 1 ? b : {mix: [a, b, w]};

export type Hand = {
  pose: HandPose;
  /** Wrist bend against the forearm, + = palm side. */
  wrist: number;
  /** 0..1: how far the hand turns about its fingers to show the palm to the eyes (a phone's screen to the face). */
  face?: number;
  /** Changes to the hand's shape, joint by joint (on top of its pose, or of a grip's hand). */
  shape?: HandShape;
};

/** Blend two hands, w of the way: the pose switches halfway, the rest eases. */
export const mixHand = (a: Hand, b: Hand, w: number): Hand => ({
  pose: w < 0.5 ? a.pose : b.pose, wrist: lerp(a.wrist, b.wrist, w), face: lerp(a.face ?? 0, b.face ?? 0, w), shape: mixShape(a.shape, b.shape, w),
});

export type Pose = {
  /** Which way the body faces: 0 = at the camera, 90 = screen right, -90 = screen left, 180 = away. */
  facing: number;
  /** Hip position against the anchor: [forward, up, left]. up 0 = standing height, negative = lower. */
  root: V3;
  /** Pelvis lean, + = forward. */
  pelvis: number;
  /** Lower-spine bend against the pelvis, + = forward. */
  spine: number;
  /** Upper-spine bend against the lower spine, + = forward. */
  chest: number;
  /** Shoulders turned against the hips, + = to the character's left. */
  twist: number;
  /** Hips turned against the body facing, + = to the character's left (the spine turns with them). Optional. */
  hipYaw?: number;
  /** Hips tipped, + = left hip down (the legs hang from them; the spine does not tip). Optional. */
  hipRoll?: number;
  /** Shoulders raised (a shrug, a startle), head heights. Optional. */
  shrug?: number;
  /** Sideways tilt of the chest and shoulders, degrees, same sense as hipRoll (a walk tilts it against the hips). Optional. */
  chestRoll?: number;
  /** Neck lean against the chest, + = forward. */
  neck: number;
  /** Head against the neck: yaw + = to its left, pitch + = looks down, roll + = ear to its left shoulder. */
  head: {yaw: number; pitch: number; roll: number};
  armL: Limb;
  armR: Limb;
  legL: Limb;
  legR: Limb;
  handL: Hand;
  handR: Hand;
  /** Foot pitch against the floor: 0 = flat, + = toes down. */
  footL: number;
  footR: number;
  /** Torso length, x (1 = as built; 1.08 = drawn out tall on a push-off, 0.92 = compressed). The drawing keeps its area. Optional. */
  stretch?: number;
  /** Whole body scale [width, height] about the ground point, for squash on a landing ([1.06, 0.94]) and stretch in a leap. Optional. */
  squash?: [number, number];
};

export const isAngles = (l: Limb): l is LimbAngles => 'up' in l;
export const isTarget = (l: Limb): l is LimbTarget => 'to' in l;
export const isMix = (l: Limb): l is LimbMix => 'mix' in l;

/** Neutral standing pose, facing three-quarter right. */
export const stand = (over: Partial<Pose> = {}): Pose => ({
  facing: 40,
  root: [0, 0, 0],
  pelvis: 0,
  spine: 0,
  chest: 0,
  twist: 0,
  neck: 0,
  head: {yaw: 0, pitch: 0, roll: 0},
  armL: {up: 2, bend: 12, out: 7},
  armR: {up: 2, bend: 12, out: 7},
  legL: {to: [0, 0, 0.3]},
  legR: {to: [0, 0, -0.3]},
  handL: {pose: 'relaxed', wrist: 0},
  handR: {pose: 'relaxed', wrist: 0},
  footL: 0,
  footR: 0,
  ...over,
});

const mixAngle = (a: number, b: number, t: number) => {
  const d = ((((b - a) % 360) + 540) % 360) - 180;
  return a + d * t;
};

export const mixLimb = (a: Limb, b: Limb, t: number): Limb => {
  if (t <= 0) return a;
  if (t >= 1) return b;
  if (isAngles(a) && isAngles(b))
    return {
      up: lerp(a.up, b.up, t),
      bend: lerp(a.bend, b.bend, t),
      out: lerp(a.out ?? 0, b.out ?? 0, t),
      turn: lerp(a.turn ?? 0, b.turn ?? 0, t),
    };
  return {mix: [a, b], t};
};

/**
 * A character-space point as seen from another facing: the same spot in the world, expressed for a body turned by
 * d degrees (+ = to its left). Anchor-space positions must go through this whenever the facing changes, or the
 * hips swing around the anchor.
 */
export const reface = (p: V3, d: number): V3 => {
  if (!d) return p;
  const r = (d * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
};

/** A limb with its anchor-space target (and pole) refaced by d degrees. */
export const refaceLimb = (l: Limb, d: number): Limb => {
  if (!d || isAngles(l)) return l;
  if (isMix(l)) return {mix: [refaceLimb(l.mix[0], d), refaceLimb(l.mix[1], d)], t: l.t};
  if ((l.space ?? 'anchor') !== 'anchor') return l;
  return {...l, to: reface(l.to, d), pole: l.pole && reface(l.pole, d)};
};

/** A whole pose turned to face f, keeping its hips and feet where they are in the world. */
export const refacePose = (p: Pose, f: number): Pose => {
  const d = f - p.facing;
  if (!d) return p;
  return {
    ...p, facing: f, root: reface(p.root, d),
    legL: refaceLimb(p.legL, d), legR: refaceLimb(p.legR, d), armL: refaceLimb(p.armL, d), armR: refaceLimb(p.armR, d),
  };
};

/**
 * Blend two poses. t is not eased here; ease it before calling. Poses at different facings blend in the world:
 * both are first refaced to the blended facing, so the hips and planted feet stay put while the body turns.
 */
export const mixPose = (a0: Pose, b0: Pose, t: number): Pose => {
  if (t <= 0) return a0;
  if (t >= 1) return b0;
  const n = (x: number, y: number) => lerp(x, y, t);
  const facing = mixAngle(a0.facing, b0.facing, t);
  const a = refacePose(a0, facing), b = refacePose(b0, facing);
  return {
    facing,
    root: [n(a.root[0], b.root[0]), n(a.root[1], b.root[1]), n(a.root[2], b.root[2])],
    pelvis: n(a.pelvis, b.pelvis),
    spine: n(a.spine, b.spine),
    chest: n(a.chest, b.chest),
    twist: n(a.twist, b.twist),
    hipYaw: n(a.hipYaw ?? 0, b.hipYaw ?? 0),
    hipRoll: n(a.hipRoll ?? 0, b.hipRoll ?? 0),
    shrug: n(a.shrug ?? 0, b.shrug ?? 0),
    chestRoll: n(a.chestRoll ?? 0, b.chestRoll ?? 0),
    neck: n(a.neck, b.neck),
    head: {yaw: n(a.head.yaw, b.head.yaw), pitch: n(a.head.pitch, b.head.pitch), roll: n(a.head.roll, b.head.roll)},
    armL: mixLimb(a.armL, b.armL, t),
    armR: mixLimb(a.armR, b.armR, t),
    legL: mixLimb(a.legL, b.legL, t),
    legR: mixLimb(a.legR, b.legR, t),
    handL: mixHand(a.handL, b.handL, t),
    handR: mixHand(a.handR, b.handR, t),
    footL: n(a.footL, b.footL),
    footR: n(a.footR, b.footR),
    stretch: n(a.stretch ?? 1, b.stretch ?? 1),
    squash: [n(a.squash?.[0] ?? 1, b.squash?.[0] ?? 1), n(a.squash?.[1] ?? 1, b.squash?.[1] ?? 1)],
  };
};

/** Squash amount q as [width, height] keeping area: q > 0 squashes (wider, shorter), q < 0 stretches. */
export const squashOf = (q: number): [number, number] => [1 / (1 - q), 1 - q];
