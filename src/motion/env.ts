// What every action works with: the character's environment, the shapes actions return, and small shared helpers.
//
// Units are head heights in character space (X forward, Y up, Z to the character's left), as in pose.ts.

import {Pose, Limb, Hand, Side, stand as basePose} from '../body/pose';
import {BodyShape} from '../types';
import {Placement, Solved, solve} from '../body/skeleton';
import {V2, V3, deg} from '../math';
import {Mood} from './life';
import type {Follow, Lock} from './actions/follow';
import type {Thing} from '../draw/grips';

/** A scene point in px: [x, y] (read as lying in the body's mid-plane) or [x, y, depth]. */
export type Pt = V2 | V3;
/** Where the body presses on something, in character space. The timeline turns it into scene px. */
export type Contact = {name: string; at: V3; press: number};
/** Per-part delay behind the hips, frames: the parts that trail a move (overlap). */
export type Lag = {spine: number; chest: number; neck: number; head: number; arms: number; hands: number};
/**
 * What the body channel gives each frame. breath / sway scale the automatic life (0..1). lag: overlap, either a scale
 * of the default delays or the action's own delays per part (frames). an / se: how much automatic anticipation and
 * settle the move gets (0..2, default 1; a gait has its own start and stop moves and takes 0).
 */
export type BodyOut = {pose: Pose; contacts: Contact[]; breath: number; sway: number; lag?: number | Partial<Lag>; an?: number; se?: number; /** 1 while a walk or run drives the body (Follow then leaves the hips and feet alone). */ gait?: number};
/**
 * What an arm was told to put where, for the checks: the point of the hand (`what`: 'palm', 'index', 'pinch', a point on
 * the held thing, or 'seat' for a grip in a two-handed hold) and the character-space spot it should be at, with the call
 * and scene frame that asked. `holding`: the thing, for a named point or a grip. `locks`: what Follow was not allowed to use.
 */
export type AimRec = {call: string; frame: number; what: string; target: V3; holding?: {thing: Thing; by?: string; angle?: number; turn?: number}; locks?: Lock[]; /** Only a hand that is pinned (exact) is held to its spot: an unpinned arm is smoothed and drifts a little by design. */ exact?: boolean; /** A pick-up or put-down is closing or letting go: the aim is not checked yet, and the arm is not held to a palm target either. */ wait?: boolean};
/** One arm: the limb, the hand, what it holds, and what it asks of the head ([pitch, yaw, roll] added) and lids. */
export type ArmOut = {
  limb: Limb; hand: Hand; held?: string; head?: V3; lids?: number;
  /** Which of the held thing's grips the hand uses (default: the thing's first). */
  by?: string;
  /** The scene call that set `by` and the frame it was made at, so a draw-time error can name it. */
  src?: {call: string; frame: number};
  /** Keep the held thing upright (1, a full cup) rather than turning with the hand (0). See Frame.level. */
  level?: number;
  /** Tilt (degrees, about the held part) and roll (about the thing's own axis) of the held thing; see Holding. */
  angle?: number; turn?: number;
  /** 1: the hand must land exactly where the act puts it (a hand-over), so smoothing leaves this arm alone. */
  pin?: number;
  /** Where this arm's hand is meant to be (reach, `with`, a two-handed grip); only while it is there. */
  aim?: AimRec;
  /** Automatic anticipation and settle for this arm's moves, 0..2 (default: the body's). */
  an?: number; se?: number;
  /** What the body adds to bring this arm's target within reach (see follow.ts); absent when none. */
  body?: Follow;
  /** The Follow the other arm carries for a thing held in both hands: not added again to the body, but this arm's blend path is worked out in the helped body. */
  shared?: Follow;
  /** Set when both hands hold one thing (see pair.ts): where it is, character space. Drawn once, from this. */
  pair?: Pair;
};
/** A thing held in both hands: its drawing's origin in character space (head heights) and its tilt, degrees. */
export type Pair = {at: V3; tilt: number};
/** The look channel: head angles against the neck, a neck bend, eye offsets, and how much they override. */
export type LookOut = {
  yaw: number; pitch: number; roll: number; neck: number; ex: number; ey: number; w: number; ew: number;
  /** What the body adds to reach a look the neck can't: chest twist, and hip yaw when standing (degrees). */
  twist: number; hips: number;
};

export type Env = {
  body: BodyShape;
  place: Placement;
  seed: number;
  /** The body (with life) at frame f. */
  bodyAt: (f: number) => BodyOut;
  /** Body and arms solved at frame f, head not yet turned to a look target. */
  preAt: (f: number) => Solved;
  /** The character's mood at a frame (neutral unless the script sets one). */
  mood: (f: number) => Mood;
  /** Whether the other hand than `side` holds something steady (carry({steady}), a cup held level): the chest's turn is then limited. */
  steadyAt?: (f: number, side: Side) => boolean;
  /** What each hand holds at frame f. */
  heldAt: (f: number) => {L?: string; R?: string};
  /** The character's build: weight (0 light .. 1 heavy) and energy (0 .. 1), 0.5 each by default. */
  phys?: Phys;
  /** The things the scene has told the character about (Character.things): their grips, for a two-handed hold. */
  things?: Record<string, Thing>;
};

/** Weight: heavy starts and stops slower, jumps lower, bounces less. Energy: quicker steps and actions, more bounce and swing. */
export type Phys = {weight: number; energy: number};
export const PHYS: Phys = {weight: 0.5, energy: 0.5};
/** How much quicker than usual this build does things (actions and blends). */
export const tempoOf = (p: Phys = PHYS) => (1 + 0.35 * (p.energy - 0.5)) * (1 - 0.25 * (p.weight - 0.5));

/**
 * An action: the channel value `t` frames after its call, at frame `f`; `from()` is the value when it started, and
 * `under(g)` what the channel would give at frame g without this call (Underneath), for a function form that follows it.
 */
export type Act<V> = (t: number, f: number, env: Env, from: () => V, under?: (g: number) => V) => V;

export const sgn = (s: Side) => (s === 'L' ? 1 : -1);
export const armOf = (p: {armL: Limb; armR: Limb}, s: Side) => (s === 'L' ? p.armL : p.armR);
export const handOf = (p: Pose, s: Side) => (s === 'L' ? p.handL : p.handR);
export const withArm = (p: Pose, s: Side, l: Limb, h?: Hand): Pose =>
  s === 'L' ? {...p, armL: l, handL: h ?? p.handL} : {...p, armR: l, handR: h ?? p.handR};

/**
 * Scene px to character space for a facing. A 2D point is read as lying in the body's mid-plane. With a camera, points
 * are metres: [X, Z] on the ground, [X, Y up, Z].
 */
export const toChar = (env: Env, facing: number, p: Pt): V3 => {
  const r = solve(env.body, basePose({facing}), env.place);
  if (env.place.cam) return r.fromWorld(p.length === 3 ? p : [p[0], 0, p[1]]);
  if (p.length === 3) return r.fromScene(p);
  const ex = r.dirToScene([1, 0, 0]), ey = r.dirToScene([0, 1, 0]);
  const o = r.toScene([0, 0, 0]), dx = p[0] - o[0], dy = p[1] - o[1];
  const det = ex[0] * ey[1] - ex[1] * ey[0];
  if (Math.abs(det) < 1e-6) return r.fromScene([p[0], p[1], 0]);
  return [(dx * ey[1] - dy * ey[0]) / det, (ex[0] * dy - ex[1] * dx) / det, 0];
};

/** Where the soles are (on the floor under each ankle) for a pose, and whether each foot is down. */
export const soles = (env: Env, p: Pose) => {
  const r = solve(env.body, p, env.place);
  // The sole targets stay on the level under the hips (y = 0), as the pose is made on a level; the skeleton puts a planted
  // foot on the ground under it. `floor` is that ground for each foot (head heights, relative to the level), and a foot
  // is down when it is near it.
  const fl = r.ground?.floor ?? {L: 0, R: 0};
  const at = (a: V3): V3 => [a[0], 0, a[2]];
  const down = (a: V3, s: Side) => a[1] < fl[s] + env.body.ankle + 0.06;
  return {L: at(r.j.ankleL), R: at(r.j.ankleR), floor: fl, down: down(r.j.ankleL, 'L') && down(r.j.ankleR, 'R'), rig: r};
};

/**
 * Sole target for a foot pitched by p degrees (+ = toes down) whose toe (p > 0) or heel (p < 0) stays where the
 * flat foot had it. This is how a foot rolls: heel strike, flat, heel off, toe off. The foot points 10 degrees out
 * (as the skeleton draws it), so the roll moves the ankle along that line; give the side for an exact pivot.
 */
export const pivot = (b: BodyShape, sole: V3, p: number, side?: Side): V3 => {
  const r = deg(p), c = Math.cos(r), s = Math.sin(r), F = b.foot, A = b.ankle;
  const o = side ? deg(10) * sgn(side) : 0, ox = Math.cos(o), oz = Math.sin(o);
  const h = p >= 0 ? 0.75 * F * (1 - c) + A * s : -0.25 * F * (1 - c) + A * s;
  const y = p >= 0 ? 0.75 * F * s + A * c - A : -0.25 * F * s + A * c - A;
  return [sole[0] + h * ox, sole[1] + y, sole[2] + h * oz];
};

/** Where a beat is: its length in frames and how far through it (0..1). */
export type BeatTime = {dur: number; u: number};
/** A beat's function form: the beat's pose as built (with any values applied), frames since the beat began, the scene frame. */
export type BeatFn = (underneath: Pose, t: number, f: number, beat: BeatTime) => Partial<Pose>;
