// The scene API. A scene says what the character does and when; the library works out how the body does it.
//
//   const kai = character(kaiSkin)
//     .at(0).sit(sofa)
//     .at(120).hold('R', 'phone', {from: 'pocket'}).look('R')
//     .at(160).face('tired')
//   const {rig, face, contacts, held} = kai.frame(frame, place)
//
// Calls go on channels (body, armL, armR, look, face, pose) so a new arm action doesn't reset the legs.
// `.at(f)` moves the cursor; each call starts there and blends in over `dur` frames. A frame is a pure function of
// the frame number: no hidden state, seeded randomness only, so Remotion can render frames in any order.

import {Pose, Limb, Hand, Side, HandPose, HandTweak, mixPose, mixHand, reface, refaceLimb} from '../body/pose';
import {BodyShape, Posture} from '../types';
import {applyPosture} from '../body/build';
import {step, toVec, fromVec} from './smooth';
import {Placement, Solved, Joint, solve} from '../body/skeleton';
import {Face, faces, mixFace, neutral} from '../head/expressions';
import {V2, V3, clamp, lerp} from '../math';
import {sumFollow, letGo, LET_GO, LOOKAHEAD, applyFollow, Lock, LOCKS, Follow} from './actions/follow';
import {pairAct, pairGrips, PairOpts} from './actions/pair';
import {PickOpts, pickTimes, checkPick, pickGrips, oneHand, carryOne, pairHand, originAt} from './actions/pick';
import {armBlend, restAct, holdAct, drinkAct, waveAct, carryAct, reachAct, lowAct, holdingBy, HoldOpts} from './actions/arms';
import {jumpAct, jumpTimes, planJump, dropShare, JUMP_BEATS, JumpOpts} from './actions/jump';
import {stepAct, stepTimes, STEP_BEATS, StepOpts} from './actions/step';
import {NO_LOOK, lookAct, Target, LookOpts} from './actions/look';
import {Aimed, aimHand, holdingOf} from './actions/aim';
import {TouchOpts, TouchKind, TOUCH_BEATS, checkTouch, touchTimes, touchKeys} from './actions/touch';
import {sitAct, sitSpot, Seat, SitOpts} from './actions/sit';
import {standing, standAct, StandOpts} from './actions/stand';
import {startle} from './actions/startle';
import {Act, AimRec, ArmOut, BodyOut, Env, LookOut, Lag, Phys, PHYS, tempoOf, toChar, Pt, Pair} from './env';
import type {Thing} from '../draw/grips';
import {placedIn, charAt} from '../draw/points';
import {Ease, ease, kf, rand, noise} from './kit';
import {Talk} from './talk';
import {controls, ControlName, AnyControl, ArmSet, HandSet, ArmFnBoth, HandFn, PoseFn, LookFn} from './controls';
import {sideOf, standOpts, SideName} from './spellings';
import {MOUTHS} from '../head/mouths';
import {checkName, unknownName, outOfRange} from './names';
import {checkBeats} from './beats';
import {life, blinks, Mood, MoodName, MOODS, mixMood, moodPose, idle, darts} from './life';
import {GaitPlan, GaitOpts, GaitKind, Speed, gaitSpeed, speedOf, MEMO_MAX} from './gait';

import {runMove, type Move} from './moves';
export {defineMove} from './moves';
export type {Move} from './moves';
export type {HoldOpts} from './actions/arms';
export type {JumpOpts} from './actions/jump';
export type {StepOpts} from './actions/step';
export type {Target, LookOpts} from './actions/look';
export type {Seat, SitOpts} from './actions/sit';
export type {StandOpts} from './actions/stand';
export type {Pt} from './env';
export type {Mood, MoodName} from './life';
export type {GaitOpts, GaitKind, Speed, Stride, StrideBeat, StrideFn, StrideTime, JoinValues} from './gait';
export {STRIDE_FIELDS, STRIDE_SIDED, JOIN_FIELDS} from './gait';
export {gaitSpeed, speedOf, sitSpot};

/**
 * Per-call timing: blend-in length in frames, and its easing. anticipation / settle: how much of the automatic
 * counter-move before the action and overshoot after it, 0..2 (default 1).
 */
export type Timing = {dur?: number; ease?: Ease; anticipation?: number; settle?: number};
export type {SideName} from './spellings';

/** Everything a scene needs to draw one frame. contacts are scene px; depth: bigger = nearer the viewer. */
export type Frame = {
  rig: Solved;
  pose: Pose;
  face: Face;
  contacts: {name: string; at: V2; depth: number; press: number}[];
  /** What each hand holds (the names passed to hold / drink), for the host to draw. */
  held: {L?: string; R?: string};
  /** Which grip each hand holds its thing by (the `by` passed to hold / carry / drink / give), if one was named. */
  by: {L?: string; R?: string};
  /** The call that named each `by` and its scene frame, so an unknown grip can be reported at the call that wrote it. */
  byCall: {L?: {call: string; frame: number}; R?: {call: string; frame: number}};
  /** How far each held thing is kept upright, 0..1 (a full cup carried level): pass it on with the thing. */
  level: {L: number; R: number};
  /** Tilt and roll of each held thing, degrees (a pen leaning to the paper, a key turned in the lock): pass them on with the thing (heldIn does). */
  angle: {L: number; R: number};
  turn: {L: number; R: number};
  /** A thing held in both hands (hold('both')): its name and where it is, character space, drawn once. Absent otherwise. */
  pair?: Pair & {thing: string};
  /** Where each thing he has picked up or put down is, in the scene's own units (px, or metres with a camera) [x, y, depth]: lying at its spot before the pick-up and after the put-down, or in his hands (`held`). Absent when no thing has been picked up or put down. */
  things?: Record<string, {at: V3; held: 'L' | 'R' | 'both' | null; /** One hand: the hand draws the thing mirrored (a mug's handle on the other side), so draw it lying mirrored too: scale(-1 1) about its origin. */ mirror?: boolean}>;
  /** Where each hand is meant to be (reach, `with`, a two-handed grip), while it is there: the miss report reads it. */
  aims: {L?: AimRec; R?: AimRec};
  /** What the body adds for each arm's reach (Follow's stages: shoulder, chest, hips, toes), if anything. */
  follow: {L?: Follow; R?: Follow};
  /** The floor point under the hips, scene px: follow it with a camera or scroll a background by it. */
  ground: V2;
  /** The ground height under the hips, scene units (metres with a camera, px without); 0 with no scene ground. */
  groundHeight: number;
  /**
   * Secondary motion, scene px: how far loose things hanging from the head (hair ends, a hood) trail behind its
   * movement, a damped spring driven by the head's acceleration over the last frames. Pure in the frame.
   */
  sway: V2;
  /** The same for things on the chest (drawstrings, a pendant), from the chest's movement. */
  bounce: V2;
};

type Key<V> = {at: number; dur: number; ease: Ease; act: Act<V>; plan?: GaitPlan; span?: (env: Env) => [number, number]; defaultEase?: boolean; flow?: [number, number]};

/** An ease from 0 to 1 that leaves with slope a and arrives with slope b (as multiples of the straight line's). */
const hermiteEase = (a: number, b: number): Ease => (u) => (u * u * u - 2 * u * u + u) * a + (-2 * u * u * u + 3 * u * u) + (u * u * u - u * u) * b;
type Mixer<V> = (a: V, b: V, p: number, k: Key<V>, f: number, env: Env) => V;

/** One channel: keys in time order, folded with blends. Values are pure in the frame number. */
class Channel<V> {
  keys: Key<V>[] = [];
  constructor(private def: Act<V>, private mix: Mixer<V>) {}

  add(k: Key<V>) {
    let i = this.keys.length;
    while (i > 0 && this.keys[i - 1].at > k.at) i--;
    this.keys.splice(i, 0, k);
    this.link(i - 1); this.link(i);
  }

  /** Take a key back out (an automatic one a scene look overrules). */
  remove(k: Key<V>) {
    const i = this.keys.indexOf(k);
    if (i >= 0) this.keys.splice(i, 1);
  }

  /**
   * Keys that follow each other (the next starts where this one ends) flow into one another: the part passes the
   * joint at the speed of its neighbours' average instead of stopping there, as one curve through waypoints does.
   * Only keys that use the default ease are changed; the slope is as a spline through equal-distance waypoints.
   */
  private link(i: number) {
    const a = this.keys[i], b = this.keys[i + 1];
    if (!a || !b || !a.defaultEase || !b.defaultEase || a.plan || b.plan) return;
    if (Math.abs(b.at - (a.at + a.dur)) > 1 || a.dur < 4 || b.dur < 4) return;
    const slope = (d: number) => Math.min(2.5, d * (1 / a.dur + 1 / b.dur) / 2);
    a.flow = [a.flow?.[0] ?? 0, slope(a.dur)];
    b.flow = [slope(b.dur), b.flow?.[1] ?? 0];
    for (const k of [a, b]) k.ease = hermiteEase(k.flow![0], k.flow![1]);
  }

  /** The value at frame f, using only the first `upto` keys. */
  value(f: number, env: Env, upto = this.keys.length): V {
    let n = 0;
    while (n < upto && this.keys[n].at <= f) n++;
    let s = -1;
    for (let i = 0; i < n; i++) if (f >= this.keys[i].at + this.keys[i].dur) s = i;
    let v = s < 0 ? this.def(f, f, env, () => this.def(0, 0, env, () => undefined as unknown as V)) : this.run(s, f, env);
    for (let i = s + 1; i < n; i++) {
      const k = this.keys[i];
      v = this.mix(v, this.run(i, f, env), clamp((f - k.at) / Math.max(1, k.dur)), k, f, env);
    }
    return v;
  }

  private run(i: number, f: number, env: Env): V {
    const k = this.keys[i];
    return k.act(f - k.at, f, env, () => this.value(k.at, env, i), (g) => this.value(g, env, i));
  }
}

/** Overlap: the hips lead, the spine, chest, arms, head and hands follow a few frames behind (frames). */
const LAG: Lag = {spine: 1, chest: 2, neck: 3, head: 4, arms: 3, hands: 5};

/** A body's delays: a number scales the defaults; an action's own delays replace them part by part. */
const lagOf = (l: BodyOut['lag']): Lag => {
  if (typeof l === 'object') return {...LAG, ...l};
  const k = l ?? 1;
  return {spine: LAG.spine * k, chest: LAG.chest * k, neck: LAG.neck * k, head: LAG.head * k, arms: LAG.arms * k, hands: LAG.hands * k};
};
const mixLag = (a: BodyOut['lag'], b: BodyOut['lag'], w: number): Lag => {
  const A = lagOf(a), B = lagOf(b);
  return Object.fromEntries(Object.keys(A).map((k) => [k, lerp(A[k as keyof Lag], B[k as keyof Lag], w)])) as Lag;
};

/** A body pose at a fractional frame d behind: the channel at the two frames around it, blended. */
const stagger = (at: (lag: number) => BodyOut): BodyOut => {
  const r0 = at(0), L = lagOf(r0.lag);
  if (Object.values(L).every((d) => d <= 0)) return r0;
  const p = (d: number) => {
    if (d <= 0) return r0.pose;
    const i = Math.floor(d), u = d - i, a = at(i).pose;
    return u < 0.01 ? a : mixPose(a, at(i + 1).pose, u);
  };
  const sp = p(L.spine), ch = p(L.chest), nk = p(L.neck), hd = p(L.head), ar = p(L.arms), hn = p(L.hands);
  return {
    ...r0,
    pose: {
      ...r0.pose,
      spine: sp.spine,
      chest: ch.chest,
      twist: ch.twist,
      chestRoll: ch.chestRoll,
      neck: nk.neck,
      head: hd.head,
      // Lagged arms come from a moment when the body may have faced elsewhere: same world spot.
      armL: refaceLimb(ar.armL, r0.pose.facing - ar.facing),
      armR: refaceLimb(ar.armR, r0.pose.facing - ar.facing),
      handL: hn.handL,
      handR: hn.handR,
    },
  };
};

const mixBody: Mixer<BodyOut> = (a, b, p, k) => {
  const w = k.ease(p);
  // Overlap inside the blend too: later parts start a little later (at most half-way in, so a short blend never ends
  // with the head or arms jumping the whole way on its last frame).
  const lagW = (d: number) => {
    const dd = Math.min(d, k.dur / 2);
    return k.ease(clamp((p * k.dur - dd) / Math.max(1, k.dur - dd)));
  };
  const L = lagOf(b.lag);
  const pose = mixPose(a.pose, b.pose, w);
  const pc = mixPose(a.pose, b.pose, lagW(L.chest)), ph = mixPose(a.pose, b.pose, lagW(L.head));
  const pa = mixPose(a.pose, b.pose, lagW(L.arms)), pn = mixPose(a.pose, b.pose, lagW(L.hands));
  const press = new Map<string, number>(), at = new Map<string, V3>();
  const da = pose.facing - a.pose.facing, db = pose.facing - b.pose.facing;
  for (const c of a.contacts) {
    press.set(c.name, c.press * (1 - w));
    at.set(c.name, reface(c.at, da));
  }
  for (const c of b.contacts) {
    press.set(c.name, (press.get(c.name) ?? 0) + c.press * w);
    if (w >= 0.5 || !at.has(c.name)) at.set(c.name, reface(c.at, db));
  }
  return {
    pose: {
      ...pose, chest: pc.chest, twist: pc.twist, neck: ph.neck, head: ph.head,
      armL: refaceLimb(pa.armL, pose.facing - pa.facing), armR: refaceLimb(pa.armR, pose.facing - pa.facing), handL: pn.handL, handR: pn.handR,
    },
    contacts: [...press].map(([name, pr]) => ({name, at: at.get(name)!, press: pr})),
    breath: lerp(a.breath, b.breath, w),
    sway: lerp(a.sway, b.sway, w),
    lag: mixLag(a.lag, b.lag, w),
    an: lerp(a.an ?? 1, b.an ?? 1, w),
    se: lerp(a.se ?? 1, b.se ?? 1, w),
    gait: lerp(a.gait ?? 0, b.gait ?? 0, w),
  };
};

const armMixer = (side: Side): Mixer<ArmOut> => (a, b, p, k, f, env) =>
  armBlend(env, f, side, a, b, k.ease(p), k.ease(clamp((p * k.dur - 3) / Math.max(1, k.dur - 3))));

const mixLook: Mixer<LookOut> = (a, b, p, k) => {
  const w = k.ease(p), we = ease.out(clamp(p * 2.5)); // the eyes get there first, the head follows
  return {
    yaw: lerp(a.yaw, b.yaw, w),
    pitch: lerp(a.pitch, b.pitch, w),
    roll: lerp(a.roll, b.roll, w),
    neck: lerp(a.neck, b.neck, w),
    w: lerp(a.w, b.w, w),
    ex: lerp(a.ex, b.ex, we),
    ey: lerp(a.ey, b.ey, we),
    ew: lerp(a.ew, b.ew, we),
    // The body comes round after the head: shoulders, then hips.
    twist: lerp(a.twist, b.twist, ease.inOut(clamp(p * 1.15 - 0.15))),
    hips: lerp(a.hips, b.hips, ease.inOut(clamp(p * 1.3 - 0.3))),
  };
};

type Over = (p: Pose) => Pose;
type HandOver = (h: Hand) => Hand;

export type {ArmSet, HandSet} from './controls';

export type CharacterOpts = {
  /** Seed for blinks and life; give each character its own. */
  seed?: number;
  /** Automatic life (breathing, weight shift, blinks). On by default. */
  life?: boolean;
  /** Starting facing, degrees (default 40: three-quarter, screen right). */
  facing?: number;
  /** Where he starts standing, a scene point (default: the placement's anchor). */
  at?: Pt;
  /**
   * Smoothing (see smooth.ts): every part follows the scripted pose through a spring, core quick and extremities
   * slower, so nothing jumps or stops dead. 1 = default, 0 = off (exactly as scripted), above 1 = softer.
   */
  smooth?: number;
  /** Build: 0 light .. 1 heavy (slower starts and stops, lower jumps, less bounce). Default 0.5, or the skin's. */
  weight?: number;
  /** 0 .. 1: quicker steps and actions, more bounce and arm swing. Default 0.5, or the skin's. */
  energy?: number;
  /**
   * Where he lives in the scene. Needed to read him from another character (look(kai.head()), give). In a scene with
   * several people give them all the same x, y and tilt (one shared origin) and each its own placeScale.
   */
  place?: Placement;
};

/** What the spring pass aims each frame's body at: the pose, its solve, and the joint values it springs toward. */
type Aim = {pose: Pose; r: Solved; vec: number[]; pin: {L: number; R: number}; aimed: {L: boolean; R: boolean}; dial: Record<'b' | Side, [number, number]>};
/** Spring cache bounds: a checkpoint of the spring state every CK frames; the drawn poses of the last OUT frames. */
const CK = 64, OUT = 128;
type Springs = {S: number; g: number; x: number[]; v: number[]; T: Map<number, Aim>; A: Map<number, number[]>; near: Record<Side, (g: number) => number>; F: Map<number, number[]>; out: Map<number, Pose>; ck: Map<number, [number[], number[]]>; ctx: ReturnType<Character['envFor']>};

// Anticipation and settle, automatic on every move. Before the pose starts to move, each part first eases a little the
// other way (the speed it is about to have, looked ahead over a few frames); after it stops, it carries on a little past
// and comes back (the speed it just had). While moving steadily the two cancel, so only starts and stops are touched.
// Each frame's own dials (an, se: 0..2 from the action and the call) weight its speed, so a gait cycle, which brings
// its own starts and stops, adds nothing.
const kern = (n: number, f: (k: number) => number) => {
  const w = Array.from({length: n}, (_, i) => f(i + 1)), s = w.reduce((a, b) => a + b, 0);
  return w.map((x) => x / s);
};
const AHEAD = kern(8, (k) => Math.sin((Math.PI * k) / 9));
const BEHIND = kern(15, (k) => (k <= 8 ? Math.sin((Math.PI * k) / 9) : -0.35 * Math.sin((Math.PI * (k - 8)) / 8)));
/** Frames of lead: how far the counter-move and the overshoot reach, as a share of the move's speed. */
const ANT = 2, SET = 2;
/** Which group's dials each number of the pose vector takes (smooth.ts order); root forward and sideways are left alone. */
const GROUP: ('b' | Side | null)[] = [null, 'b', null, ...Array(12).fill('b'), 'L', 'R', ...Array(6).fill('L'), ...Array(6).fill('R')];

/** x, eased off smoothly toward at most c. */
const sat = (x: number, c: number) => (c > 1e-9 ? c * Math.tanh(x / c) : 0);

const anticipate = (T: (g: number) => Aim, g: number): number[] => {
  const now = T(g), out = [...now.vec];
  const vel = (j: number, i: number) => T(j).vec[i] - T(j - 1).vec[i];
  for (let i = 0; i < out.length; i++) {
    const grp = GROUP[i];
    if (!grp) continue;
    const free = (j: number) => (grp === 'b' ? 1 : 1 - T(j).pin[grp]);
    let ahead = 0, behind = 0;
    for (let k = 0; k < AHEAD.length; k++) ahead += AHEAD[k] * T(g + k + 1).dial[grp][0] * free(g + k + 1) * vel(g + k + 1, i);
    for (let k = 0; k < BEHIND.length; k++) behind += BEHIND[k] * T(g - k).dial[grp][1] * free(g - k) * vel(g - k, i);
    // Sized by the move, not its speed: at most about a fifth of the coming move before it, a tenth of the past one after.
    const coming = Math.abs(T(g + AHEAD.length).vec[i] - now.vec[i]), past = Math.abs(now.vec[i] - T(g - 8).vec[i]);
    out[i] += sat(SET * behind, 0.12 * past) - sat(ANT * ahead, 0.2 * coming);
  }
  return out;
};

/**
 * Arm joins without a snap. Where an arm's path turns harder than ARM_ACC (chest-space units per frame², about where a
 * hand-off between two actions reverses the hand), the arm's numbers are averaged over the frames around it, more the
 * harder it turns (up to a Gaussian of ARM_SIG frames): the arm carries its way in and bends round into the new one
 * instead of reversing on a frame. Pinned hands are left exact.
 */
const ARM_ACC = 0.1, ARM_SIG = 3.5, ARM_REACH = 8;
const ARM_IX: Record<Side, number> = {L: 17, R: 23};

const armJoins = (A: (g: number) => number[], T: (g: number) => Aim, g: number, near: Record<Side, (g: number) => number>): number[] => {
  const now = A(g), out = [...now];
  for (const s of ['L', 'R'] as Side[]) {
    const i0 = ARM_IX[s], at = near[s](g);
    if (at <= 0) continue;
    // How hard the hand turns at frame j (palm and elbow), as a multiple of the limit.
    const turn = (j: number) => {
      let m = 0;
      for (const o of [0, 3]) {
        const a = A(j - 1), b = A(j), c = A(j + 1);
        const d = Math.hypot(c[i0 + o] - 2 * b[i0 + o] + a[i0 + o], c[i0 + o + 1] - 2 * b[i0 + o + 1] + a[i0 + o + 1], c[i0 + o + 2] - 2 * b[i0 + o + 2] + a[i0 + o + 2]);
        m = Math.max(m, d / ARM_ACC - 1);
      }
      return m;
    };
    let sig = 0;
    for (let k = -ARM_REACH; k <= ARM_REACH; k++) {
      const w = 0.5 + 0.5 * Math.cos((Math.PI * k) / (ARM_REACH + 1));
      sig = Math.max(sig, Math.min(ARM_SIG, 1.5 * turn(g + k)) * w);
    }
    sig *= at * (1 - T(g).pin[s]);
    if (sig < 0.05) continue;
    const n = Math.ceil(2.5 * sig);
    let W = 0;
    const acc = Array(6).fill(0);
    for (let k = -n; k <= n; k++) {
      const w = Math.exp((-k * k) / (2 * sig * sig)), v = A(g + k);
      W += w;
      for (let q = 0; q < 6; q++) acc[q] += w * v[i0 + q];
    }
    for (let q = 0; q < 6; q++) out[i0 + q] = acc[q] / W;
  }
  return out;
};

/** A reaction layered on the body from frame `at` (see react). */
type Reaction = {at: number; kind: 'startle'; hold: number};

export class Character {
  readonly body: BodyShape;
  private cur = 0;
  private seed: number;
  /** The public call being run (for messages from inside), set by the wrapper at the end of this file. */
  private calling = 'a call';
  private alive: boolean;
  private bodyCh: Channel<BodyOut>;
  private armCh: Record<Side, Channel<ArmOut>>;
  private thingMap: Record<string, Thing> = {};
  private pairs = 0;
  private inThings = false;
  private thingEvents: {thing: string; pick: boolean; frame: number; side: Side | 'both'; spot: Pt; base: number}[] = [];
  private lookCh: Channel<LookOut>;
  /** The looks the scene set (frame, and whether it handed the head back), and the automatic ones a reach added. */
  private sceneLooks: {at: number; off: boolean}[] = [];
  private autoLooks: {at: number; end: number; keys: Key<LookOut>[]}[] = [];
  private faceCh: Channel<Face>;
  private overCh: Channel<Over>;
  private handCh: Record<Side, Channel<HandOver>>;
  private hooks: {at: number; fn: (p: Pose, f: number) => Pose}[] = [];
  /** The last built-in or named move called: its name and the frames its beats begin (worked out on asking, from the placement). */
  private lastMove?: {name: string; beats: (env: Env) => [string, number][]};
  /** When the last body call really starts (after a walk it waits for the closing foot). */
  private bodyStart: (env: Env) => number = () => this.cur;

  private posture?: Posture;
  private reactions: Reaction[] = [];
  private moods: {at: number; dur: number; mood: Mood}[] = [];
  /** Lean-ins layered on the body (a hand-over): forward from the hips toward a moment, then back. */
  private leans: {from: number; at: number; deg: number}[] = [];
  readonly place?: Placement;
  private passes = new Map<string, Solved>();
  private soft: number;
  /** Set by pause(): the next body action waits for a full stop and this many frames more. */
  private beat?: number;
  private phys: Phys;
  private tempo: number;
  /** Windows where smoothing lets go (a startle, snap()): the springs get much quicker. */
  private snaps: {at: number; end: number}[] = [];
  private talks: {at: number; talk: Talk; k: number}[] = [];
  private listens: {at: number; to: Character; k: number}[] = [];
  private springs = new Map<string, Springs>();

  constructor(skin: {body: BodyShape; posture?: Posture; weight?: number; energy?: number}, o: CharacterOpts = {}) {
    this.body = skin.body;
    const unit = (what: string, v: number) => (Number.isFinite(v) && v >= 0 && v <= 1 ? v : outOfRange(what, v, 0, 1, 'character'));
    this.phys = {weight: unit('weight', o.weight ?? skin.weight ?? PHYS.weight), energy: unit('energy', o.energy ?? skin.energy ?? PHYS.energy)};
    this.tempo = tempoOf(this.phys);
    this.posture = skin.posture;
    this.place = o.place;
    this.soft = o.smooth ?? 1;
    this.seed = o.seed ?? 1;
    this.alive = o.life ?? true;
    const facing = o.facing ?? 40;
    const startAt = (env: Env): BodyOut => {
      const p = o.at ? toChar(env, facing, o.at) : [0, 0, 0];
      return {pose: standing(facing, p[0], p[2]), contacts: [], breath: 1, sway: 1};
    };
    this.bodyCh = new Channel<BodyOut>((t, f, env) => standAct()(t, f, env, () => startAt(env)), mixBody);
    this.armCh = {
      L: new Channel<ArmOut>(restAct('L'), armMixer('L')),
      R: new Channel<ArmOut>(restAct('R'), armMixer('R')),
    };
    this.lookCh = new Channel<LookOut>(() => NO_LOOK, mixLook);
    this.faceCh = new Channel<Face>(() => neutral, (a, b, p, k) => mixFace(a, b, k.ease(p)));
    this.overCh = new Channel<Over>(() => (p) => p, (a, b, p, k) => (q) => mixPose(a(q), b(q), k.ease(p)));
    const mix = (a: HandOver, b: HandOver, p: number, k: Key<HandOver>): HandOver => (h) => mixHand(a(h), b(h), k.ease(p));
    this.handCh = {L: new Channel<HandOver>(() => (h) => h, mix), R: new Channel<HandOver>(() => (h) => h, mix)};
  }

  /**
   * Take the whole state of the build (and of the characters it touches) so a call that throws can put it back:
   * a call that fails changes nothing. Returns the function that restores it.
   */
  private save(): () => void {
    const arr = <T>(a: T[]) => { const c = a.map((x) => (x && typeof x === 'object' && !Array.isArray(x) ? {...x} : x)); return () => { a.length = 0; a.push(...c.map((x) => (x && typeof x === 'object' ? {...x} : x))); }; };
    const chan = (ch: Channel<unknown>) => {
      const ks = ch.keys.map((k) => [k, {...k}, k.plan?.save()] as const);
      return () => {
        ch.keys.length = 0;
        for (const [k, copy, undo] of ks) { for (const p of Object.keys(k)) if (!(p in copy)) delete (k as Record<string, unknown>)[p]; Object.assign(k, copy); undo?.(); ch.keys.push(k); }
      };
    };
    const undo = [
      chan(this.bodyCh as Channel<unknown>), chan(this.armCh.L as Channel<unknown>), chan(this.armCh.R as Channel<unknown>), chan(this.lookCh as Channel<unknown>),
      chan(this.faceCh as Channel<unknown>), chan(this.overCh as Channel<unknown>), chan(this.handCh.L as Channel<unknown>), chan(this.handCh.R as Channel<unknown>),
      arr(this.thingEvents), arr(this.sceneLooks), arr(this.hooks), arr(this.reactions), arr(this.moods), arr(this.leans), arr(this.snaps), arr(this.talks), arr(this.listens),
    ];
    const autos = this.autoLooks.map((a) => ({...a, keys: [...a.keys]})), things = {...this.thingMap};
    const f = {cur: this.cur, beat: this.beat, bodyStart: this.bodyStart, lastMove: this.lastMove, pairs: this.pairs, inThings: this.inThings};
    return () => {
      for (const u of undo) u();
      this.autoLooks = autos.map((a) => ({...a, keys: [...a.keys]}));
      this.thingMap = {...things};
      Object.assign(this, f);
      this.forget();
    };
  }

  /** Drop what is worked out from the keys (the springs and the body passes): a later call makes them out of date. */
  private forget() {
    this.springs.clear();
    this.passes.clear();
  }

  /** Move the cursor to frame f. */
  at(f: number) {
    if (!Number.isFinite(f)) throw new Error(`at(${f}): a frame is a finite number, like at(30).`);
    this.cur = f;
    return this;
  }

  /** The frame the cursor is at. */
  get cursor() {
    return this.cur;
  }

  /**
   * Call a named move (see defineMove) from the cursor on. A move with a length moves the cursor to its end and its
   * parts blend back to Underneath there; without one it holds until replaced. `move.keep()` holds the last pose.
   */
  do<A extends unknown[]>(move: Move<A>, ...args: A) {
    const start = this.cur;
    runMove(this, move, args, start);
    const len = typeof move.length === 'function' ? move.length(...args) : move.length;
    const own = typeof move.beats === 'function' ? move.beats(...args) : move.beats;
    this.lastMove = {name: move.name, beats: () => [...Object.entries(own ?? {}).map(([n, f]): [string, number] => [n, start + f]), ...(len === undefined ? [] : [['end', start + len] as [string, number]])]};
    return this;
  }

  /**
   * Put the cursor at the start of a beat of the last move called (built in or named), plus `offset` frames. Jump:
   * crouch, push, air, land, recover. Step: lift, place, settle. Walk, run: start (the call), stride (after the start clip), stop (when the
   * slowing begins, after `steps`, `to` or a later stand()). A named move: the beats it declares (`beats` in defineMove).
   * Every move also has `end`, the frame it is done: a jump does not move the cursor, so chain after it with
   * `.jump({...}).atBeat('end').do(next)`. Beat frames follow the build and any beat `dur`. An unknown name throws.
   */
  atBeat(name: string, offset = 0) {
    const m = this.lastMove;
    if (!m) throw new Error(`atBeat() at frame ${this.cur}: no move to take a beat of. Call a built-in or named move first.`);
    const beats = m.beats(this.envFor(this.place ?? {x: 0, y: 0, scale: 100, tilt: 0}).env);
    const names = beats.map(([n]) => n);
    if (!names.length) throw new Error(`atBeat('${name}') at frame ${this.cur}: ${m.name} has no beats (it has no length and declares none).`);
    const hit = beats.find(([n]) => n === name);
    if (!hit) return unknownName('beat', name, names, `${m.name}().atBeat`, this.cur);
    if (!Number.isFinite(hit[1])) throw new Error(`atBeat('${name}') at frame ${this.cur}: ${m.name} has no ${name} yet (it is still going: give it steps or a to, or call stand()).`);
    this.cur = Math.round(hit[1]) + offset;
    return this;
  }

  /** The frames the beats of the last move called begin at, `[name, frame]` in order, as atBeat finds them (`end` last). A beat not known yet (a walk with no stop) is left out. */
  beatFrames(): [string, number][] {
    const m = this.lastMove;
    if (!m) return [];
    return m.beats(this.envFor(this.place ?? {x: 0, y: 0, scale: 100, tilt: 0}).env).filter(([, f]) => Number.isFinite(f)).map(([n, f]) => [n, Math.round(f)]);
  }

  /** Move the cursor on by n frames. */
  after(n: number) {
    if (!Number.isFinite(n)) throw new Error(`after(${n}): a number of frames is finite, like after(30).`);
    this.cur += n;
    return this;
  }

  private key<V>(ch: Channel<V>, act: Act<V>, dur: number, t: Timing = {}, at = this.cur) {
    if (t.dur !== undefined && !(Number.isFinite(t.dur) && t.dur >= 0)) throw new Error(`${this.calling}() at frame ${at}: dur ${t.dur} is not a length of time. Allowed dur: 0 or more frames (0 and 1 both mean at once).`);
    const own = ch === (this.bodyCh as unknown) || ch === (this.armCh.L as unknown) || ch === (this.armCh.R as unknown);
    ch.add({at, dur: Math.max(1, Math.round((t.dur ?? dur) / (own ? this.tempo : 1))), ease: t.ease ?? ease.inOut, defaultEase: !t.ease, act: own ? this.paced(act, t) : act});
    return this;
  }

  /** An action at this build's tempo, with the call's anticipation and settle dials on what it gives. */
  private paced<V>(act: Act<V>, o: Timing): Act<V> {
    const k = this.tempo, an = o.anticipation, se = o.settle;
    return (t, f, env, from, under) => {
      const v = act(t * k, f, env, from, under) as V & {an?: number; se?: number};
      return an === undefined && se === undefined ? v : {...v, an: (v.an ?? 1) * (an ?? 1), se: (v.se ?? 1) * (se ?? 1)};
    };
  }

  /** A call on a control: its channel, its action and its blend all come from its entry in the control list. */
  private control<N extends ControlName>(name: N, side: Side | undefined, set: Parameters<(typeof controls)[N]['act']>[0], o: Timing & LookOpts) {
    const c: AnyControl = controls[name], s = side ?? 'R';
    c.check(set, o, this.cur);
    return this.key(this.chan(name, s), c.act(set, s, o, this.cur), c.dur, o);
  }

  /** The channel a control lives on (one per side for a sided control). A new control's channel goes here. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private chan(name: ControlName, side: Side): Channel<any> {
    return {arm: this.armCh[side], hand: this.handCh[side], pose: this.overCh, look: this.lookCh, face: this.faceCh}[name];
  }

  /** Hand the face back to what it was before frame `start` (what a named move does when it ends). */
  faceBefore(start: number) {
    if (start > this.cur) throw new Error(`faceBefore(${start}) at frame ${this.cur}: the frame to go back to is not yet reached. Fix: a frame at or before the cursor.`);
    const c = this.faceCh;
    return this.key(c, (_t, _f, env) => c.value(start, env, c.keys.filter((k) => k.at < start).length), controls.face.dur);
  }

  // ---- Body ----

  /**
   * A body action. After a walk or run it waits for him to arrive (a walk still going is stopped first), then takes
   * over from where he stopped, so `.walk({to: spot}).sit(sofa)` needs no frame number for the sit.
   */
  private bodyKey(act: Act<BodyOut>, dur: number, t: Timing = {}) {
    const plan = this.lastPlan(), beat = this.beat, at = this.cur;
    this.beat = undefined;
    this.bodyStart = () => at;
    if (!plan) return this.key(this.bodyCh, act, dur, t);
    if (plan.open) plan.stand(this.cur);
    // Straight on from a walk or run: take over as the closing foot plants and blend from the still-moving body (its
    // settle is skipped). After pause(): wait for the full settle and the beat.
    // The next action starts from the gait's own pose there, so it can come in at once (ease out): its first move shows
    // from the plant on instead of after a slow fade.
    const d = Math.max(beat === undefined ? 10 : 1, Math.round((t.dur ?? dur) / this.tempo)), cur = this.cur;
    const e = t.ease ?? (beat === undefined ? ease.out : ease.inOut);
    act = this.paced(act, t);
    const startOf = (env: Env) => Math.max(cur, beat === undefined ? plan.handAt(env) : plan.endAt(env) + beat);
    this.bodyStart = startOf;
    const wrapped: Act<BodyOut> = (_t, f, env, from) => {
      const t0 = startOf(env);
      const a = plan.act(0, f, env, from);
      if (f < t0) return a;
      const b = act(f - t0, f, env, () => plan.act(0, t0, env, from));
      const p = clamp((f - t0) / d);
      return p >= 1 ? b : mixBody(a, b, p, {at: t0, dur: d, ease: e, act}, f, env);
    };
    // The blend really runs from t0, not from the key's frame.
    const span = (env: Env): [number, number] => {
      const t0 = startOf(env);
      return [t0, t0 + d];
    };
    this.bodyCh.add({at: this.cur, dur: 1, ease: ease.linear, act: wrapped, span});
    return this;
  }

  /**
   * Stand, alive (breathing, weight shifts). facing: turn on the spot (the feet step round; `lead` says whether the
   * head or the hips go first); to: step to a nearby point. From a seat: weight forward, hands push off the thighs,
   * rise (`fast` for a startled exit). After a walk or run: slow to a stop (then turn, if a facing is given).
   */
  stand(opts: StandOpts & Timing = {}) {
    const o = standOpts(opts);
    const plan = this.openPlan() ?? (o.facing !== undefined && !o.to ? this.lastPlan() : undefined);
    if (plan && !o.to) {
      // From a walk or run: slow to a stop, and if a facing is asked, pivot round into it on the last steps.
      if (plan.open) plan.stand(this.cur, o.brake);
      if (o.facing !== undefined) plan.turnInto(o.facing);
      this.bodyCh.add({at: this.cur, dur: 1, ease: ease.linear, act: plan.act, plan});
      return this;
    }
    // Turns, steps and getting up start from the pose they are given; only a plain stand needs a long blend.
    return this.bodyKey(standAct(o), o.to || o.facing !== undefined ? 1 : o.fast ? 2 : 8, o);
  }

  /**
   * Sit on a host object's contact points. From standing elsewhere he steps round into the spot in front of it
   * (sitSpot) and turns to the seat's facing first; walk there with walk({to: sitSpot(...)}) for longer distances.
   * Again while seated: change posture (slouch; lean: false sits up straight; over: frames).
   */
  sit(obj: Seat, o: SitOpts & Timing = {}) {
    // Arriving from a walk: the last steps already turn to the seat's facing, so he backs straight into it.
    const plan = this.lastPlan(), fc = o.facing ?? obj.facing;
    if (plan && fc !== undefined && this.beat === undefined) plan.turnInto(fc, true);
    // Already seated and shifting posture over `over` frames: blend in over the same frames, so it is one move.
    return this.bodyKey(sitAct(obj, o), o.over ?? 4, o);
  }

  /**
   * A beat of stillness: the next body action waits until he has fully come to rest (a walk or run settled) and then
   * `frames` more. Without it, actions flow straight into each other.
   */
  pause(frames = 12) {
    if (!Number.isFinite(frames) || frames < 0) throw new Error(`pause(${frames}) at frame ${this.cur}: frames is a number of frames, 0 or more. Fix: pause(12).`);
    const plan = this.openPlan();
    if (plan) plan.stand(this.cur);
    if (this.lastPlan()) this.beat = frames;
    else this.cur += frames;
    return this;
  }

  /**
   * Walk over the ground, on and on, to a point or for a number of steps. speed: 1 = normal, 0.65 = stroll,
   * 1.35 = brisk (or 'stroll' | 'walk' | 'brisk'). Called again while walking or running it changes pace, gait or
   * facing smoothly over `dur` frames (default 15) without breaking stride. travel: false walks in place.
   * stride: set any gait number by name (see Stride), each a number or {L, R}; again later it blends to the new ones.
   * favour: {side, amount 0..1} shortens the stance on that leg (a limp that reads as timing); blends the same way.
   * start, stop: the clips that set off and stop (values and length, see JoinValues); start, stride, stop also take a function over the body.
   */
  walk(o: GaitOpts & Timing = {}) {
    return this.gait('walk', o);
  }

  /**
   * Run over the ground: starts with a lean and a push, keeps going until stand() (which slows to a stop over about
   * two steps), `to` or `steps`. speed: 1 = normal run, 0.55 = jog, 1.6 = sprint (or 'jog' | 'run' | 'sprint');
   * gaitSpeed('run', speed, body) is the ground speed in heads per second. travel: false runs in place.
   */
  run(o: GaitOpts & Timing = {}) {
    return this.gait('run', o);
  }

  /** The gait plan of the last body call at the cursor, if it was a walk or run (going or stopping). */
  private lastPlan() {
    const ks = this.bodyCh.keys;
    let i = ks.length - 1;
    while (i >= 0 && ks[i].at > this.cur) i--;
    return i >= 0 ? ks[i].plan : undefined;
  }

  /** The gait plan still going at the cursor. */
  private openPlan() {
    const p = this.lastPlan();
    return p?.open ? p : undefined;
  }

  private gait(kind: GaitKind, o: GaitOpts & Timing) {
    const called = this.cur;
    checkBeats(kind, o, called);
    // After a stop that is still going (or after pause()): set off as the closing foot plants (after the settle and
    // the beat), not from the middle of the stop. Its frames do not depend on the placement.
    const prev = this.lastPlan(), beat = this.beat;
    if (prev && !prev.open) {
      const {env} = this.envFor(this.place ?? {x: 0, y: 0, scale: 100, tilt: 0});
      const t0 = beat === undefined ? prev.handAt(env) : prev.endAt(env) + beat;
      if (Number.isFinite(t0) && t0 > this.cur) this.cur = Math.round(t0);
    }
    this.beat = undefined;
    if (o.mood) this.mood(o.mood, {dur: 20});
    o = {...o, speed: speedOf(o.speed, kind, called) * this.moodAt(this.cur + 30).pace};
    let plan = this.openPlan();
    if (plan) {
      // Same footsteps, new pace: the plan blends the speed itself, so the channel needs no blend.
      plan.add(kind, o, this.cur, o.dur ?? 15);
      this.bodyCh.add({at: this.cur, dur: 1, ease: ease.linear, act: plan.act, plan});
      return this.gaitBeats(kind, plan);
    }
    const ch = this.bodyCh;
    // The plan starts from the pose it is given and eases in itself, so it needs no channel blend.
    // Out of another action (rising from a seat): cross-fade from it still moving, so the first step goes before he
    // is fully up and the rise leans into it.
    const after = ch.keys.some((k) => k.at <= this.cur);
    // (Straight out of a stopped walk or run the feet are already where the new plan starts them: no fade, so a planted
    // foot is not dragged between two targets.)
    const key: Key<BodyOut> = {at: this.cur, dur: o.dur ?? (after && !(prev && !prev.open) ? 10 : 1), ease: o.ease ?? ease.inOut, act: (t, f, env) => plan!.act(t, f, env, () => undefined as never)};
    plan = new GaitPlan((env) => ch.value(key.at, env, ch.keys.indexOf(key)));
    plan.add(kind, o, this.cur, 15);
    key.plan = plan;
    ch.add(key);
    return this.gaitBeats(kind, plan);
  }

  /** A walk or run's beats, read from its plan (start, stride, stop; end when the next action can take over). */
  private gaitBeats(kind: GaitKind, plan: GaitPlan) {
    this.lastMove = {name: kind, beats: (env) => {
      const b = plan.beatsAt(env);
      return [['start', b.start], ['stride', b.stride], ['stop', b.stop], ['end', plan.handAt(env)]];
    }};
    return this;
  }

  /** Jump in five beats: crouch, push, air, land, recover. Each beat takes values or a length (see JumpOpts). */
  jump(o: JumpOpts & Timing = {}) {
    checkBeats('jump', o, this.cur);
    this.bodyKey(jumpAct(o), 3, o);
    const ch = this.bodyCh;
    // The act runs at this build's tempo, so a beat's frames are its action frames over it.
    const start = this.bodyStart, k = this.tempo;
    this.lastMove = {name: 'jump', beats: (env) => {
      const t0 = start(env), at = (n: number) => t0 + n / k;
      // With a to (or a scene ground) the length of the air beat depends on the landing: plan it from the pose he starts in.
      const pl = o.to || env.place.ground ? planJump(o, env, ch.value(t0, env).pose, t0) : undefined;
      const {T} = jumpTimes(pl?.o ?? o, env.phys, pl ? dropShare(pl.drop, env.body) : 0);
      return [...JUMP_BEATS.map((n, i): [string, number] => [n, at(i ? T[JUMP_BEATS[i - 1]] : 0)]), ['end', at(T.recover)]];
    }};
    return this;
  }

  /**
   * One step up or down onto the ground at `to` (a scene point, or a ground shape ahead of him such as a block or the
   * first stair): the lead foot lifts and is placed, the weight comes over it, the trail foot follows. Up or down comes
   * from the scene's ground. Up to knee height from his build either way; more throws (use jump()). Beats `lift`
   * (weight onto the trail foot, the lead foot rises), `place` (the lead foot lands, the trail foot pushes off and
   * swings) and `settle` (the trail foot lands, he stands), each taking values or a function. `lead` ('L' or 'R'):
   * the foot that goes first, default the one nearer the step. A number given as `settle` is the automatic-settle
   * dial; an object or a function is the beat. The step does not move the scene cursor.
   */
  step(o: StepOpts & Omit<Timing, 'settle' | 'anticipation'>) {
    const called = this.cur;
    checkBeats('step', o, called);
    if (o.to === undefined) throw new Error(`step() at frame ${called}: needs \`to\`, where he ends up: step({to: [x, y]}) or step({to: block(...)}).`);
    if (o.lead !== undefined) checkName('lead', o.lead, ['L', 'R'] as const, 'step', called);
    this.bodyKey(stepAct(o, called), 3, {...o, settle: typeof o.settle === 'number' ? o.settle : undefined});
    const start = this.bodyStart, k = this.tempo;
    this.lastMove = {name: 'step', beats: (env) => {
      const {T} = stepTimes(o, env.phys), t0 = start(env), at = (n: number) => t0 + n / k;
      return [...STEP_BEATS.map((n, i): [string, number] => [n, at(i ? T[STEP_BEATS[i - 1]] : 0)]), ['end', at(T.settle)]];
    }};
    return this;
  }

  /**
   * Set the mood from the cursor on, blending over `dur` frames (default 30): 'neutral', 'tired', 'alert', 'heavy'.
   * Every action reads it: gaits take its pace, arm swing and foot lift; standing, sitting and idling take its
   * carriage (slump, head forward), weight shifts and how often he fidgets.
   */
  mood(m: MoodName | Mood, o: {dur?: number} = {}) {
    this.moods.push({at: this.cur, dur: o.dur ?? 30, mood: typeof m === 'string' ? MOODS[checkName('mood', m, Object.keys(MOODS) as MoodName[], 'mood', this.cur)] : m});
    this.moods.sort((a, b) => a.at - b.at);
    return this;
  }

  /** Snappy from the cursor for `dur` frames (default 10): smoothing all but lets go, for a sharp, sudden move. */
  snap(o: {dur?: number} = {}) {
    this.snaps.push({at: this.cur, end: this.cur + (o.dur ?? 10)});
    return this;
  }

  /** The mood at frame f. */
  moodAt(f: number): Mood {
    let m = MOODS.neutral;
    for (const k of this.moods) if (f > k.at) m = mixMood(m, k.mood, ease.inOut(clamp((f - k.at) / Math.max(1, k.dur))));
    return m;
  }

  /**
   * A reaction on top of whatever he is doing. 'startle': a sharp jolt up and back, shoulders up, eyes wide (the face
   * goes 'surprised'), held for `hold` frames (default 30), then let go.
   */
  react(kind: 'startle', o: {hold?: number} = {}) {
    this.reactions.push({at: this.cur, kind, hold: o.hold ?? 30});
    this.snaps.push({at: this.cur - 1, end: this.cur + 12});
    return this.key(this.faceCh, () => faces.surprised, 2, {});
  }

  /**
   * Set any pose fields on top of whatever the body is doing, from the cursor on: fixed values, or a function of the
   * pose it is doing then and the time (t: frames since this call's frame, f: the frame), so a move can lean, nod or
   * bob on top of a walk. `pose({})` lets go.
   */
  pose(p: Partial<Pose> | PoseFn, o: Timing = {}) {
    return this.control('pose', undefined, p, o);
  }

  /**
   * The last word on the pose, every frame from the cursor on, after everything else (moves, looks, life, smoothing):
   * `every((pose, f) => ({...pose, neck: pose.neck + 5}))`. Not smoothed: what it returns is drawn.
   */
  every(fn: (pose: Pose, f: number) => Pose) {
    this.hooks.push({at: this.cur, fn});
    return this;
  }

  // ---- Arms ----

  /** Hold a named thing up to look at (a phone). `from: 'pocket'` takes it out of the pocket first. hold('both', 'box', {by: [gripL, gripR], at, tilt}) holds one thing in both hands: placed once (at: its drawing's origin, chest space [forward, up, left] by default, or with space: 'scene' a scene point, and then the body helps reach it as for reach: set low, it bends knees and hips once) and drawn once; each hand goes to its own grip (default: the grips named 'L' and 'R'; the left hand is on the drawing's right as seen from in front of him). It rides level and takes out a walk's bob, with no arm swing: a tray stays flat. The character must know the thing: kai.things({box}). */
  hold(side: SideName | 'both', thing?: string, o: (HoldOpts | PairOpts) & Timing = {}) {
    if (side === 'both') return this.holdBoth(thing as string, o as PairOpts & Timing);
    const h = o as HoldOpts & Timing, s = sideOf(side, 'hold', this.cur);
    return this.key(this.armCh[s], holdingBy(holdAct(s, thing, h), thing, h.by, 'hold', this.cur), h.from === 'pocket' ? 2 : 18, h);
  }

  /** The two-handed hold (see hold). */
  private holdBoth(thing: string, o: PairOpts & Timing) {
    const {by} = pairGrips(this.thingMap, thing, o.by, this.cur);
    const id = ++this.pairs;
    for (const s of ['L', 'R'] as Side[]) this.key(this.armCh[s], pairAct(s, id, thing, by, o, this.cur), 18, o);
    return this;
  }

  /**
   * The arms of a pick-up (the shipped move `pickUp` calls this): reach the thing's grip on `from`, close the hand on it
   * (what is held changes on the frame of the `grip` beat), lift it in to the carry spot. `side` is 'L', 'R' or 'both'.
   */
  armsPickUp(side: SideName | 'both', thing: string, o: PickOpts = {}) {
    checkPick('pickUp', o, this.cur);
    const s = side === 'both' ? 'both' : sideOf(side, 'pickUp', this.cur), start = this.cur, T = pickTimes('pickUp', o), call = 'pickUp';
    const {by} = pickGrips(this.thingMap, thing, s, o.by, call, start), name = () => thing;
    const from = o.from!, follow = o.reach?.follow ?? o.follow, id = ++this.pairs, idLift = ++this.pairs;
    for (const sd of s === 'both' ? (['L', 'R'] as Side[]) : [s]) {
      const win: [number, number] = s === 'both' ? [1, 0] : [Math.max(8, Math.round(0.75 * T.b)), T.b - 2], pair = by as [string, string], grip = s === 'both' ? pair[sd === 'L' ? 0 : 1] : (by as string | undefined), ch = this.armCh[sd];
      const reach = s === 'both' ? pairHand(sd, id, name, pair, false, {spot: from}, o, follow, call, start) : oneHand(sd, false, from, name, grip, 'open', o, follow, call, start);
      const close = s === 'both' ? pairHand(sd, id, name, pair, true, {spot: from}, o, follow, call, start, win) : oneHand(sd, true, from, name, grip, 'grip', o, follow, call, start, win);
      const lift = s === 'both' ? pairHand(sd, idLift, name, pair, true, {chest: o.lift?.to, dur: T.c}, o, 0, call, start) : carryOne(sd, thing, grip, o.lift, T.c, call, start);
      this.key(ch, reach, T.a, {}, start);
      // The grip closes on one frame: a one-frame blend ending on the frame of the grip beat.
      this.key(ch, close, 1, {}, start + T.a - 1);
      this.key(ch, lift, T.c, {}, start + T.a + T.b);
    }
    this.thingEvents.push({thing, pick: true, frame: start + T.a, side: s, spot: from, base: this.thingMap[thing].base ?? 0});
    if (o.look !== false) this.lookAtReach(o.from!, true, T.a + 20);
    return this;
  }

  /** Press a button with the index fingertip (the shipped move `press` calls this): reach, push (in about a centimetre and out), back. */
  armsPress(side: SideName, o: TouchOpts = {}) { return this.touch('press', side, undefined, o); }

  /** Write with the held pen (the shipped move `write` calls this): reach the tip to the surface, trace a scribble along the line, lift away. */
  armsWrite(side: SideName, thing: string, o: TouchOpts = {}) { return this.touch('write', side, thing, o); }

  /** Unlock with the held key (the shipped move `unlock` calls this): key tip to the lock, in along its axis, turn, turn back, out, back. */
  armsUnlock(side: SideName, thing: string, o: TouchOpts = {}) { return this.touch('unlock', side, thing, o); }

  /** press / write / unlock: the keys of their beats on the arm channel, and the look at the target. */
  private touch(kind: TouchKind, side: SideName, name: string | undefined, o: TouchOpts) {
    checkTouch(kind, o, this.cur);
    const s = sideOf(side, kind, this.cur), start = this.cur, T = touchTimes(kind, o);
    if (name !== undefined) {
      // The thing must be known, have the point, and be in this hand now: nothing held is an error here, not a missing thing later.
      holdingOf({with: o.point ?? 'tip', held: name, by: o.by}, this.thingMap, kind, start);
      const env = this.envFor(this.place ?? {x: 0, y: 0, scale: 100, tilt: 0}).env;
      let now: string | undefined, known = true;
      // A hold that is still blending in at the call counts: look a blend's length on, before this call's own keys are added.
      try { now = this.armCh[s].value(start + 16, env).held; } catch { known = false; }
      if (known && now !== name)
        throw new Error(`${kind}() at frame ${start}: ${now === undefined ? 'nothing is held' : `${JSON.stringify(now)} is held, not ${JSON.stringify(name)}`} in his ${s === 'L' ? 'left' : 'right'} hand. Hold it first (hold or carry), then ${kind}.`);
    }
    for (const k of touchKeys(kind, s, start, name, o, kind)) this.key(this.armCh[k.side], k.act, k.dur, {}, k.at);
    if (o.look !== false) this.lookAtReach(kind === 'write' ? o.on!.at : o.at!, true, T.beats[TOUCH_BEATS[kind][1]] + 10);
    return this;
  }

  /**
   * The arms of a put-down (the shipped move `putDown` calls this): lower what is held to `to`, let go on the frame of the
   * `release` beat, bring the arm(s) back. `side`: 'L', 'R' or 'both'. `by` is the grips it is held by when not the default.
   */
  armsPutDown(side: SideName | 'both', o: PickOpts = {}) {
    checkPick('putDown', o, this.cur);
    const s = side === 'both' ? 'both' : sideOf(side, 'putDown', this.cur), start = this.cur, T = pickTimes('putDown', o), call = 'putDown';
    const sides: Side[] = s === 'both' ? ['L', 'R'] : [s];
    // What is in the hands now, read from the arms as they are at the call: nothing held is an error here, not a missing thing later.
    let held: string | undefined;
    const env = this.envFor(this.place ?? {x: 0, y: 0, scale: 100, tilt: 0}).env;
    let now: (string | undefined)[] | undefined;
    try { now = sides.map((x) => this.armCh[x].value(start, env).held); } catch { now = undefined; }
    if (now) {
      held = now[0];
      if (now.some((h) => h === undefined || h !== now![0]))
        throw new Error(`putDown() at frame ${start}: nothing is held ${s === 'both' ? 'in both hands' : `in his ${s === 'L' ? 'left' : 'right'} hand`}${now.some((h) => h !== undefined) ? ` (${sides.map((x, i) => `${x === 'L' ? 'left' : 'right'}: ${now![i] ?? 'nothing'}`).join(', ')})` : ''}. Pick it up first (pickUp), or hold it.`);
    }
    if (held !== undefined) pickGrips(this.thingMap, held, s, o.by, call, start);
    const name = (from: () => ArmOut) => from().held ?? ((): never => { throw new Error(`putDown() at frame ${start}: nothing is held. Pick it up first (pickUp), or hold it.`); })();
    const to = o.to!, follow = o.lower?.follow ?? o.follow, id = ++this.pairs, pair = (o.by ?? ['L', 'R']) as [string, string];
    for (const sd of sides) {
      const ch = this.armCh[sd];
      const grip = (from: () => ArmOut) => from().by;
      const lower: Act<ArmOut> = (t, f, e, from) => (s !== 'both' ? oneHand(sd, true, to, name, grip(from), 'grip', o, follow, call, start) : pairHand(sd, id, name, pair, true, {spot: to}, o, follow, call, start))(t, f, e, from);
      const letGo: Act<ArmOut> = (t, f, e, from) => (s !== 'both' ? oneHand(sd, false, to, name, grip(from), 'open', o, follow, call, start, [1, 0]) : pairHand(sd, id, name, pair, false, {spot: to}, o, follow, call, start, [1, 0]))(t, f, e, from);
      this.key(ch, lower, T.a, {}, start);
      this.key(ch, letGo, 1, {}, start + T.a - 1);
    }
    this.at(start + T.a + T.b).rest(s, {dur: T.c}).at(start);
    if (held !== undefined) this.thingEvents.push({thing: held, pick: false, frame: start + T.a, side: s, spot: to, base: this.thingMap[held]?.base ?? 0});
    if (o.look !== false) this.lookAtReach(o.to!, true, T.a + 20);
    return this;
  }

  /** Where the things he has picked up or put down are at frame f (Frame.things): lying at their spot, or in his hands. */
  private thingsAt(f: number, rig: Solved, env: Env, a: {L: ArmOut; R: ArmOut}) {
    const out: NonNullable<Frame['things']> = {};
    const grip = (fr: {rig: Solved; by: Frame['by']; level: Frame['level']; angle: Frame['angle']; turn: Frame['turn']}, side: Side, thing: Thing) =>
      placedIn(fr.rig, side, fr.rig.pose[`hand${side}`], {thing, by: fr.by[side], level: fr.level[side], angle: fr.angle[side], turn: fr.turn[side]});
    for (const name of new Set(this.thingEvents.map((e) => e.thing))) {
      const evs = this.thingEvents.filter((e) => e.thing === name).sort((x, y) => x.frame - y.frame);
      const last = evs.filter((e) => f >= e.frame).pop() ?? (evs[0].pick ? {...evs[0], pick: false} : undefined);
      const thing = this.thingMap[name];
      if (!last || !thing) continue;
      // Lying: the way up the hand will draw it (before the pick-up) or drew it (after the put-down), for a thing in one hand.
      const lying = () => {
        const o: {at: V3; held: null; mirror?: boolean} = {at: originAt(env, f, last.spot, thing), held: null};
        const ev = last.pick ? undefined : f < evs[0].frame ? evs[0] : last;
        if (ev && ev.side !== 'both' && !this.inThings) {
          this.inThings = true;
          try { const g = this.frame(ev.pick ? ev.frame : ev.frame - 1, rig.place); if (g.held[ev.side] === name) o.mirror = grip(g, ev.side, thing).mirror; } finally { this.inThings = false; }
        }
        return o;
      };
      if (!last.pick) { out[name] = lying(); continue; }
      const sides = last.side === 'both' ? (['L', 'R'] as Side[]) : [last.side];
      const arm = a[sides[0]];
      if (last.side === 'both' && arm.pair) {
        const c = arm.pair.at;
        out[name] = {at: rig.place.cam ? rig.toWorld(c) : rig.toScene(c), held: 'both'};
      } else if (arm.held === name) {
        const p = placedIn(rig, sides[0], rig.pose[`hand${sides[0]}`], {thing, by: arm.by, level: arm.level ?? 0, angle: arm.angle, turn: arm.turn});
        out[name] = {at: rig.place.cam ? rig.toWorld(charAt(rig, p.at)) : p.at, held: sides[0], mirror: p.mirror};
      } else out[name] = lying();
    }
    return out;
  }

  /** Tell the character what the things in the scene are (the same things heldIn draws), so a two-handed hold can find their grips. */
  things(map: Record<string, Thing>) {
    Object.assign(this.thingMap, map);
    return this;
  }

  /**
   * Drink from the held thing (a cup): to the mouth, head back, sip, down again. Lasts about 80 frames. at: where the
   * hand goes at the lips, head space [forward, up, toward the hand's side] (default [0.56, -0.46, 0.06]): further off
   * for a mug held by its handle, whose rim is further from the hand.
   */
  drink(side: SideName = 'R', thing = 'cup', o: {by?: string; at?: V3} & Timing = {}) {
    const s = sideOf(side, 'drink', this.cur);
    return this.key(this.armCh[s], holdingBy(drinkAct(s, thing, o.at), thing, o.by, 'drink', this.cur), 2, o);
  }

  /**
   * Carry a named thing. The arm goes with the body (it swings in a walk or run); steady: true keeps the hand in front
   * of the waist and level (a full cup).
   */
  carry(side: SideName, thing: string, o: {steady?: boolean; by?: string} & Timing = {}) {
    const s = sideOf(side, 'carry', this.cur);
    return this.key(this.armCh[s], holdingBy(carryAct(s, thing, o.steady), thing, o.by, 'carry', this.cur), 14, o);
  }

  /**
   * Reach the hand to a scene point, fixed or moving (a function of the frame, such as another character's point).
   * Past easy reach (about three quarters of his arm) the body helps: shoulder, then chest, then hips (a lean, or a squat
   * for a low point), then up on the toes for a high one; never a step. follow: 0..1 scales that (default 1; 0 is the arm alone).
   * lock: ['hips' | 'chest' | 'feet' | 'heels'] keeps that part still; the others make up what they can. Sitting locks the
   * hips, walking or running the hips and feet, and a hand holding something steady limits the chest's turn. A point he
   * cannot reach after all that throws, saying how far short it is and the fix.
   * with: which point of the hand lands on the target: 'palm' (default), 'index' (the fingertip; the finger points), 'pinch'
   * (thumb and index tips meet) or a point name on the held thing (`thing` has `points`: `tip` on a pen), found through its
   * grip; it works on a moving target too. angle tilts the held thing (a pen at 45), turn rolls it about its own axis (a key's
   * 90). While he reaches, his head and eyes go to the target and back, unless the scene has set a look or you pass look: false.
   */
  reach(side: SideName, to: Pt | ((f: number) => V3), o: {hand?: HandPose; held?: string; by?: string; follow?: number; look?: boolean; lock?: Lock[]} & Aimed & Timing = {}) {
    const s = sideOf(side, 'reach', this.cur);
    if (o.follow !== undefined && !(o.follow >= 0 && o.follow <= 1)) outOfRange('follow', o.follow, 0, 1, 'reach', this.cur);
    for (const l of o.lock ?? []) checkName('lock', l, LOCKS, 'reach', this.cur);
    // Known things are checked now (a point that is not there throws at this call); else when the frame is built.
    if (o.with !== undefined && o.held !== undefined && this.thingMap[o.held]) holdingOf(o, this.thingMap, 'reach', this.cur);
    const what = o.with ?? 'palm';
    const hand = what === 'palm' ? o.hand : aimHand(what, o.hand);
    this.key(this.armCh[s], holdingBy(reachAct(s, to, hand, () => o.held, o.follow, {...o, call: `reach('${s}')`, frame: this.cur}), o.held, o.by, 'reach', this.cur), 14, o);
    return this.lookAtReach(to, o.look, (o.dur ?? 14) + 20);
  }

  /** The head and eyes go to a reach target and back, unless the scene has set a look or the call says look: false. */
  private lookAtReach(to: Pt | ((f: number) => V3), on = true, len: number) {
    const at = this.cur, end = at + len;
    if (!on) return this;
    const set = this.sceneLooks.filter((l) => l.at <= end);
    if (set.length && !set[set.length - 1].off) return this;
    const plain = {ease: ease.inOut}, before = new Set(this.lookCh.keys);
    this.key(this.lookCh, lookAct(to, {}), 12, plain, at);
    this.key(this.lookCh, lookAct(null), 14, plain, end);
    this.autoLooks.push({at, end, keys: this.lookCh.keys.filter((k) => !before.has(k))});
    return this;
  }

  /**
   * Hand a held thing to another character: both reach to a point between their chests (following them if they move),
   * the hands meet, and at frame `at` the thing changes hands (held reports the new owner from then on). Then the giver
   * lets the arm drop and the taker brings it in low, ready to drink. Start the reach `reach` frames before (default 18).
   * The taker's hand: o.side (default 'R'); o.by: the grip both hold it by.
   */
  give(side: SideName, thing: string, to: Character, o: {at: number; side?: SideName; reach?: number; by?: string}) {
    if (!o || typeof o !== 'object') throw new Error(`give() at frame ${this.cur}: needs {at}, the frame the thing changes hands: give('R', 'cup', mira, {at: 60}).`);
    const s = sideOf(side, 'give', this.cur), ts = sideOf(o.side ?? 'R', 'give', this.cur), r = o.reach ?? 18, at = o?.at;
    if (!(to instanceof Character) || to === this) throw new Error(`give() at frame ${this.cur}: needs another character to give to, like kai.give('R', 'cup', mira, {at: 60}). Got ${to === this ? 'himself' : JSON.stringify(to)?.slice(0, 40)}.`);
    if (typeof at !== 'number' || !Number.isFinite(at)) throw new Error(`give() at frame ${this.cur}: at is missing. Say the frame the thing changes hands: {at: 60}. Got ${JSON.stringify(at)}.`);
    if (typeof r !== 'number' || !Number.isFinite(r) || r < 0) throw new Error(`give() at frame ${this.cur}: reach ${r} is not a number of frames, 0 or more. Fix: reach: 18.`);
    const meet = (f: number): V3 => {
      const a = this.point('chest')(f), b = to.point('chest')(f), pl = this.need();
      // Below the chests: px down on screen, or metres down in a staged scene.
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + (pl.cam ? -0.45 * pl.cam.mph : 0.45 * pl.scale), (a[2] + b[2]) / 2];
    };
    const was = this.cur;
    // Both lean in to meet: the giver from the hips, the taker forward off the seat or the spot.
    this.leans.push({from: at - r, at, deg: 14});
    to.leans.push({from: at - r + 4, at, deg: 9});
    this.at(at - r).key(this.armCh[s], holdingBy(reachAct(s, meet, 'grip', (f) => (f < at ? thing : undefined), 0, {soft: true}), thing, o.by, 'give', was), r, {});
    this.at(at + 4).key(this.armCh[s], restAct(s), 20, {});
    to.key(to.armCh[ts], holdingBy((t, f, env) => ({...reachAct(ts, meet, f < at - 3 ? 'open' : 'grip', (g) => (g >= at ? thing : undefined), 0, {soft: true})(t, f, env, () => undefined as never)}), thing, o.by, 'give', was), r + 3, {}, at - r - 3);
    to.key(to.armCh[ts], holdingBy(lowAct(ts, thing), thing, o.by, 'give', was), 18, {}, at + 4);
    this.cur = was;
    return this;
  }

  /** Wave a few times, then drop the arm. */
  wave(side: SideName = 'R', o: {times?: number} & Timing = {}) {
    const s = sideOf(side, 'wave', this.cur);
    return this.key(this.armCh[s], waveAct(s, o.times), 2, o);
  }

  /**
   * Drive one arm yourself from the cursor on, fixed or as a function of time, until the next arm move:
   * `.arm('R', (t) => ({to: [0.6, -0.4 + 0.05 * Math.sin(t / 6), -0.2], space: 'chest', hand: 'grip', exact: true}))`.
   * It blends in over `dur` (default 14 frames) and out into whatever comes next, like any move.
   * `(underneath, t, f) => ...` also gets what the arm is doing underneath (declare all three parameters); the old
   * `(t, f)` form still works but warns.
   */
  arm(side: SideName, set: ArmSet | ArmFnBoth, o: Timing = {}) {
    return this.control('arm', sideOf(side, 'arm', this.cur), set, o);
  }

  /**
   * Change a hand from the cursor on, over whatever its arm is doing (a hold, a wave, a walk's swing): its pose, wrist,
   * palm-to-face, or joint by joint with `shape`: `.hand('R', {shape: {curl: {index: [0, 0, 0]}}})` points the index
   * finger. A function of the hand it would have and the time works too. `hand(side, {})` lets go.
   */
  hand(side: SideName, h: HandSet | HandFn, o: Timing = {}) {
    return this.control('hand', sideOf(side, 'hand', this.cur), h, o);
  }

  /** Give the arm back to the body (and put down what it held). */
  rest(side: SideName | 'both' = 'both', o: Timing = {}) {
    for (const s of side === 'both' ? (['L', 'R'] as Side[]) : [sideOf(side, 'rest', this.cur)]) this.key(this.armCh[s], restAct(s), 16, o);
    return this;
  }

  // ---- Head and face ----

  /**
   * Look at a scene point, a hand ('L' / 'R'), a held thing by name ('phone'), 'camera' or 'ahead'. The eyes get
   * there first and the head follows. null hands the head back to the body.
   */
  look(target: Target | SideName | null | LookFn, o: LookOpts & Timing = {}) {
    const t = target === 'left' || target === 'right' ? sideOf(target as SideName) : target;
    // A look the scene sets wins over the automatic one a reach makes: any that reach into it are dropped.
    this.sceneLooks.push({at: this.cur, off: t === null});
    this.sceneLooks.sort((a, b) => a.at - b.at);
    if (t !== null) for (const a of this.autoLooks.filter((x) => x.end > this.cur)) { a.keys.forEach((k) => this.lookCh.remove(k)); this.autoLooks.splice(this.autoLooks.indexOf(a), 1); }
    return this.control('look', undefined, t, o);
  }

  /** Face preset by name (see head/expressions.ts) or a partial face over neutral. */
  face(f: string | Partial<Face>, o: Timing = {}) {
    return this.control('face', undefined, f, o);
  }

  // ---- Talking ----

  /**
   * Say a line: the mouth follows the baked clip (scripts/talk.sh makes `talk` from a voice file; bake it at the
   * scene's fps), with small nods and brow raises on the stressed beats. The scene plays the audio itself, from the
   * same frame. The cursor moves to the end of the line, so lines chain: a.say(l1); b.at(...).say(l2).
   * gestures: 0 (still) .. 1 (default) .. 2 (animated).
   */
  say(talk: Talk, o: {gestures?: number} = {}) {
    if (!talk || typeof talk.mouth !== 'string' || !Array.isArray(talk.phrases) || !Array.isArray(talk.stress)) throw new Error(`say() at frame ${this.cur}: needs a Talk from bakeTalk (scripts/talk.ts): {fps, mouth, stress, phrases}. Got ${JSON.stringify(talk)?.slice(0, 40)}.`);
    this.talks.push({at: this.cur, talk, k: o.gestures ?? 1});
    this.cur += talk.mouth.length;
    return this;
  }

  /** Listen to someone from now on: look at them and nod now and then at the end of what they say. nods: 0..1..2. */
  listen(to: Character, o: {nods?: number} & LookOpts & Timing = {}) {
    if (!(to instanceof Character) || to === this) throw new Error(`listen() at frame ${this.cur}: needs another character to listen to, like kai.listen(mira). Got ${to === this ? 'himself' : JSON.stringify(to)?.slice(0, 40)}.`);
    this.listens.push({at: this.cur, to, k: o.nods ?? 1});
    return this.look(to.head(), o);
  }

  /** The talk playing at f and the frame inside it. */
  private talkAt(f: number) {
    for (const t of this.talks) if (f >= t.at && f < t.at + t.talk.mouth.length) return {t, i: f - t.at};
    return undefined;
  }

  /** Head moves from talking and listening at f: nod (pitch), a slow sway (yaw, roll) and brow raise. */
  private gesture(f: number) {
    const out = {pitch: 0, yaw: 0, roll: 0, brow: 0};
    // One down-and-up, `len` frames, deepest at `apex`.
    const nod = (apex: number, len: number) => {
      const u = (f - apex) / len + 0.5;
      return u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u) ** 2;
    };
    for (const {at, talk, k} of this.talks) {
      const end = at + talk.mouth.length;
      if (f < at - 12 || f > end + 12) continue;
      talk.stress.forEach((b, j) => {
        // About every other beat gets a nod, one in three a brow raise; which ones is seeded, so renders match.
        if (rand(j, this.seed + at) < 0.55) out.pitch += 3 * k * nod(at + b, 9);
        if (rand(j, this.seed + at + 7) < 0.35) {
          const u = f - (at + b - 2);
          out.brow += 0.3 * k * (u < 0 ? 0 : u < 3 ? u / 3 : u < 10 ? 1 : u < 15 ? 1 - (u - 10) / 5 : 0);
        }
      });
      // While speaking the head never sets still: a slow drift, eased in and out over the line.
      const w = Math.min(1, Math.max(0, (f - at + 6) / 12), Math.max(0, (end + 6 - f) / 12));
      out.yaw += 2.5 * k * w * noise(f / 38, this.seed + 11);
      out.roll += 1.5 * k * w * noise(f / 45, this.seed + 13);
    }
    for (const {at, to, k} of this.listens) {
      // A quicker, smaller nod a moment after some of the speaker's phrase ends, at most one every 3 s.
      let last = -1e9;
      for (const t of to.talks) {
        if (t.at + t.talk.mouth.length < at) continue;
        t.talk.phrases.forEach(([, e], j) => {
          const apex = t.at + e + 6;
          if (apex < at || apex - last < 90 || rand(j, this.seed + t.at + 3) > 0.7) return;
          last = apex;
          out.pitch += 2 * k * nod(apex, 8);
        });
      }
    }
    return out;
  }

  private talkPose(f: number, p: Pose): Pose {
    if (!this.talks.length && !this.listens.length) return p;
    const g = this.gesture(f);
    return {...p, head: {...p.head, pitch: p.head.pitch + g.pitch, yaw: p.head.yaw + g.yaw, roll: p.head.roll + g.roll}};
  }

  /** The mouth from the talk at f (the jaw eases over a frame; the lips change at once), and the brow raises. */
  private talkFace(f: number, face: Face) {
    if (!this.talks.length) return;
    face.browRaise += this.gesture(f).brow;
    const now = this.talkAt(f);
    if (!now) return;
    const shape = (i: number) => MOUTHS[(now.t.talk.mouth[i] ?? 'X') as keyof typeof MOUTHS];
    const m = shape(now.i), was = shape(Math.max(0, now.i - 1));
    const open = (x: Partial<Face>) => x.open ?? face.open;
    face.open = 0.65 * open(m) + 0.35 * open(was);
    face.mouthW = m.mouthW ?? face.mouthW;
    face.round = m.round ?? 0;
    face.teeth = m.teeth ?? 0;
    // Words pull the mouth out of a smile a little.
    if (m !== MOUTHS.X) face.smile *= 0.6;
  }

  // ---- Output ----

  private need() {
    if (!this.place) throw new Error('character: give it a place ({place}) to read it from another character');
    return this.place;
  }

  /**
   * A body point as a moving target for another character: look(leela.head()), reach(...). It reads this character's
   * body pass only (walking, sitting, life, reactions; not arms or look), which never reads anyone else, so characters
   * can read each other in any order without a loop. Scene px [x, y, depth].
   */
  point(joint: Joint): (f: number) => V3 {
    return (f) => {
      const r = this.pass(f);
      return r.toWorld(r.j[joint]);
    };
  }

  /** The head, as a moving look target. */
  head() {
    return this.point('head');
  }

  private pass(f: number): Solved {
    const place = this.need(), k = `${f}`;
    let r = this.passes.get(k);
    if (!r) {
      const {env} = this.envFor(place);
      r = solve(this.body, applyPosture(env.bodyAt(f).pose, this.posture), place);
      if (this.passes.size > 256) this.passes.clear();
      this.passes.set(k, r);
    }
    return r;
  }

  /** The per-call evaluation context: caches the body, arms and pre-look solve by frame. */
  private envFor(place: Placement) {
    const body = this.body, seed = this.seed, alive = this.alive;
    const memo = new Map<string, unknown>();
    const cached = <T>(k: string, fn: () => T): T => {
      if (!memo.has(k)) {
        const v = fn();
        // A gait keeps the env of its first call for good, and every frame asked through it lands here: bound the memo (it only saves work).
        if (memo.size >= MEMO_MAX) memo.clear();
        memo.set(k, v);
      }
      return memo.get(k) as T;
    };
    let reading = false;
    const env: Env = {
      body,
      place,
      seed,
      bodyAt: (g) => cached(`b${g}`, () => {
        const out = stagger((d) => cached(`r${g - d}`, () => this.bodyCh.value(g - d, env)));
        const over = this.overCh.value(g, env);
        const m = this.moodAt(g);
        let pose = moodPose(out.pose, m);
        if (alive) pose = idle(life(pose, g, seed, out.breath, out.sway, m), g, seed, Math.max(out.breath, out.sway), m);
        pose = over(pose);
        for (const r of this.reactions) if (g >= r.at) pose = startle(pose, g - r.at, r.hold);
        for (const l of this.leans) {
          const k = kf(g, [[l.from, 0], [l.at - 2, 1], [l.at + 6, 1], [l.at + 28, 0]]);
          if (k > 0) pose = {...pose, pelvis: pose.pelvis + l.deg * k, spine: pose.spine + 0.4 * l.deg * k, neck: pose.neck - 0.5 * l.deg * k};
        }
        return {...out, pose};
      }),
      preAt: (g) => cached(`p${g}`, () => solve(body, build(g, NO_LOOK), place)),
      steadyAt: (g, side) => {
        // The other arm's channel, read without asking it about this one (two reaching arms would ask each other for ever).
        if (reading) return false;
        reading = true;
        try {
          const o = this.armCh[side === 'L' ? 'R' : 'L'].value(g, env);
          return !!o.held && (o.level ?? 0) >= 1 && !o.pin;
        } finally { reading = false; }
      },
      heldAt: (g) => ({L: arms(g).L.held, R: arms(g).R.held}),
      mood: (g) => this.moodAt(g),
      phys: this.phys,
      things: this.thingMap,
    };
    // A held arm is never frozen: a hand that is placed (not pinned to a contact) drifts a little, slowly.
    const drift = (a: ArmOut, g: number, k: number): ArmOut => {
      const l = a.limb, w = alive ? 0.012 * (1 - (a.pin ?? 0)) : 0;
      if (w <= 0 || !('to' in l) || l.space === 'scene') return a;
      const n = (i: number) => noise(g / 70, seed + k + i) * w;
      return {...a, limb: {...l, to: [l.to[0] + n(0), l.to[1] + n(1), l.to[2] + 0.6 * n(2)]}};
    };
    const arms = (g: number) => cached(`a${g}`, () => ({L: drift(this.armCh.L.value(g, env), g, 71), R: drift(this.armCh.R.value(g, env), g, 74)}));
    // What the body adds at g (both arms, capped), and that held back from dropping faster than it lets go.
    const help = (g: number) => cached(`h${g}`, () => { const a = arms(g); return sumFollow(body, a.L.body, a.R.body); });
    // An arm landing a hand on a point (it has an aim, now or in the next few frames) takes exactly the help it needs: only a body no arm asks anything of lets go slowly.
    const helped = (g: number) => cached(`H${g}`, () => { const asked = LOOKAHEAD.some((j) => { const a = arms(g + j); return a.L.aim || a.R.aim; }); return asked ? help(g) : letGo(help(g), Array.from({length: LET_GO - 1}, (_, i) => help(g - i - 1))); });
    const build = (g: number, lk: LookOut): Pose => {
      const a = arms(g), b = applyFollow(body, env.bodyAt(g).pose, helped(g));
      const off: V3 = [0, 1, 2].map((i) => (a.L.head?.[i] ?? 0) + (a.R.head?.[i] ?? 0)) as V3;
      return {
        ...b,
        armL: a.L.limb,
        handL: this.handCh.L.value(g, env)(a.L.hand),
        armR: a.R.limb,
        handR: this.handCh.R.value(g, env)(a.R.hand),
        neck: b.neck + lk.neck * lk.w,
        twist: b.twist + lk.twist * lk.w,
        hipYaw: (b.hipYaw ?? 0) + lk.hips * lk.w,
        head: {
          yaw: lerp(b.head.yaw, lk.yaw, lk.w) + off[1],
          pitch: lerp(b.head.pitch, lk.pitch, lk.w) + off[0],
          roll: lerp(b.head.roll, lk.roll, lk.w) + off[2],
        },
      };
    };

    return {env, arms, build};
  }

  /**
   * The drawn pose at f. Each frame's pose (as numbers, see smooth.ts) first gets the automatic anticipation and
   * settle (anticipate), then follows through the springs. The springs run from the first key at a fixed step and are
   * cached, so this is pure in f.
   */
  private smoothed(f: number, place: Placement): Pose | undefined {
    const key = JSON.stringify(place);
    let c = this.springs.get(key);
    if (!c) {
      const chs = [this.bodyCh, this.armCh.L, this.armCh.R, this.lookCh] as Channel<unknown>[];
      const first = Math.min(0, ...chs.flatMap((ch) => ch.keys.map((k) => k.at)));
      const S = Math.max(-400, Math.floor(first));
      // Where the arms change hands between actions: each arm's own keys and the body's (which carry the arms), from a
      // few frames before the blend to some after it; 1 inside, easing to 0 over 6 frames either side.
      const ctx0 = this.envFor(place), spans = (ch: Channel<unknown>) => ch.keys.map((k: Key<unknown>) => (k.span ? k.span(ctx0.env) : [k.at, k.at + k.dur]));
      const bodyJ = spans(this.bodyCh as Channel<unknown>);
      const nearOf = (J: number[][]) => (g: number) => {
        let m = 0;
        for (const [a, b] of J) {
          const d = g < a - 2 ? a - 2 - g : g > b + 8 ? g - b - 8 : 0;
          if (d < 6) m = Math.max(m, 0.5 + 0.5 * Math.cos((Math.PI * d) / 6));
        }
        return m;
      };
      const near = {L: nearOf([...bodyJ, ...spans(this.armCh.L as Channel<unknown>)]), R: nearOf([...bodyJ, ...spans(this.armCh.R as Channel<unknown>)])};
      c = {S, g: S, x: [], v: [], T: new Map(), A: new Map(), near, F: new Map(), out: new Map(), ck: new Map(), ctx: ctx0};
      this.springs.set(key, c);
    }
    if (f < c.S) return undefined;
    const cc = c;
    const target = (g: number): Aim => {
      g = Math.max(cc.S, g);
      let t = cc.T.get(g);
      if (!t) {
        const {env, arms, build} = cc.ctx;
        const pose = this.talkPose(g, applyPosture(build(g, this.lookCh.value(g, env)), this.posture));
        const r = solve(this.body, pose, place), a = arms(g), b = env.bodyAt(g);
        // A snap (a startle) is never anticipated.
        const snap = this.snaps.some((w) => g >= w.at && g <= w.end);
        const k = this.phys, an = (1 + 0.4 * (k.energy - 0.5) + 0.3 * (k.weight - 0.5)) * (snap ? 0 : 1), se = 1 + 0.6 * (k.weight - 0.5);
        const dial = (o: {an?: number; se?: number}, d: {an?: number; se?: number}): [number, number] => [(o.an ?? d.an ?? 1) * an, (o.se ?? d.se ?? 1) * se];
        t = {pose, r, vec: toVec(pose, r), pin: {L: a.L.pin ?? 0, R: a.R.pin ?? 0}, aimed: {L: !!a.L.aim?.exact, R: !!a.R.aim?.exact}, dial: {b: dial(b, {}), L: dial(a.L, b), R: dial(a.R, b)}};
        cc.T.set(g, t);
      }
      return t;
    };
    const A = (g: number) => {
      g = Math.max(cc.S, g);
      let v = cc.A.get(g);
      if (!v) cc.A.set(g, (v = anticipate(target, g)));
      return v;
    };
    const F = (g: number) => {
      g = Math.max(cc.S, g);
      let v = cc.F.get(g);
      if (!v) cc.F.set(g, (v = armJoins(A, target, g, cc.near)));
      return v;
    };
    // The spring state is only kept as a checkpoint every CK frames and the drawn poses for the last OUT frames, so the
    // cache stays the same size however long the scene; a frame older than that is stepped again from its checkpoint
    // (the same steps from the same state, so the same numbers).
    const emit = (g: number) => { const t = target(g); c.out.set(g, fromVec(t.pose, t.r, c.x, t.pin, t.aimed)); };
    if (!c.x.length) {
      c.x = [...F(c.S)];
      c.v = F(c.S + 1).map((y, i) => y - c!.x[i]);
      c.ck.set(c.S, [[...c.x], [...c.v]]);
      emit(c.S);
    }
    if (f < c.g && !c.out.has(f)) {
      const at = c.S + Math.floor((f - c.S) / CK) * CK, [x, v] = c.ck.get(at)!;
      c.x = [...x]; c.v = [...v]; c.g = at; c.out.clear();
      emit(at);
    }
    while (c.g < f) {
      const g = c.g, snap = this.snaps.some((w) => g + 1 >= w.at && g + 1 <= w.end);
      step(c.x, c.v, F, g, this.soft * (snap ? 0.3 : 1));
      c.g = g + 1;
      emit(c.g);
      if ((c.g - c.S) % CK === 0) c.ck.set(c.g, [[...c.x], [...c.v]]);
      for (const k of c.out.keys()) { if (k >= c.g - OUT) break; c.out.delete(k); }
      for (const k of c.T.keys()) if (k < c.g - 24) c.T.delete(k);
      for (const k of c.A.keys()) if (k < c.g - 24) c.A.delete(k);
      for (const k of c.F.keys()) if (k < c.g - 4) c.F.delete(k);
    }
    return c.out.get(f);
  }

  /** Solve one frame. Pure: the same frame always gives the same result. */
  frame(f: number, place: Placement | undefined = this.place): Frame {
    if (!place) throw new Error('character.frame: no place');
    // A fraction rounds to the nearest frame (halves up) so it is smoothed and drawn like that frame; the springs only exist at whole frames.
    if (!Number.isFinite(f)) throw new Error(`frame(${f}): the frame must be a number. Fix: frame(0).`);
    f = Math.round(f) + 0;
    const {env, arms, build} = this.envFor(place);
    const body = this.body, seed = this.seed, alive = this.alive;
    const lk = this.lookCh.value(f, env);
    // The character's own habitual posture goes on last, over whatever the scene asked for; then the smoothing springs.
    let pose = this.smoothed(f, place) ?? this.talkPose(f, applyPosture(build(f, lk), this.posture));
    for (const h of this.hooks) if (f >= h.at) {
      pose = h.fn(pose, f);
      if (!pose || typeof pose !== 'object' || !pose.root) throw new Error(`every() at frame ${h.at}: the function returned ${JSON.stringify(pose)?.slice(0, 40)} at frame ${f}. It must return the pose: every((pose, f) => ({...pose, neck: pose.neck + 5})).`);
    }
    const rig = solve(body, pose, place);
    if (rig.ground) checkStanding(rig, f);
    const a = arms(f);

    // Face: preset, then the eyes from the look, then lids from the arms (a sip) and blinks.
    const fc = this.faceCh.value(f, env);
    const turns = this.lookCh.keys.filter((k) => rand(k.at, seed + 5) < 0.75).map((k) => k.at + 1);
    const bl = alive ? blinks(f, seed, turns) : 0;
    const lid = (v: number) => {
      const l = Math.max(v, a.L.lids ?? 0, a.R.lids ?? 0);
      return l + (1 - l) * bl;
    };
    const dt = alive ? darts(f, seed, 0.5 + 0.5 * this.moodAt(f).idle) : [0, 0];
    const face: Face = {
      ...fc,
      lookX: lerp(fc.lookX, lk.ex, lk.ew) + dt[0],
      lookY: lerp(fc.lookY, lk.ey, lk.ew) + dt[1],
      lidL: lid(fc.lidL),
      lidR: lid(fc.lidR),
    };
    this.talkFace(f, face);

    const contacts = env.bodyAt(f).contacts.map((c) => {
      const s = rig.toScene(c.at);
      return {name: c.name, at: [s[0], s[1]] as V2, depth: rig.depthAt(c.at), press: c.press};
    });
    const g = rig.toScene([pose.root[0], 0, pose.root[2]]);
    // Secondary motion: a damped spring (about 14 frames a swing) driven by the part's acceleration, summed over the
    // last frames of the body pass. Still or moving steadily: nothing; starts, stops, bobs and jolts: a lagging swing.
    const passes = new Map<number, Solved>();
    const pass = (h: number) => {
      if (!passes.has(h)) passes.set(h, solve(body, applyPosture(env.bodyAt(h).pose, this.posture), place));
      return passes.get(h)!;
    };
    const spring = (joint: Joint, period: number, zeta: number, gain = 1): V2 => {
      const w = (2 * Math.PI) / period, wd = w * Math.sqrt(1 - zeta * zeta), N = Math.round(period * 1.6);
      const P = (h: number) => pass(h).s[joint];
      const out: V2 = [0, 0];
      for (let k = 0; k < N; k++) {
        const a = P(f - k), b = P(f - k - 1), c = P(f - k - 2), h = (Math.exp(-zeta * w * k) * Math.sin(wd * k)) / wd;
        for (const i of [0, 1]) out[i] -= h * (a[i] - 2 * b[i] + c[i]);
      }
      // Gain g, eased off toward at most lim: a soft stop reads, a hard landing does not throw the cloth off the body.
      const lim = 0.35 * rig.place.scale, n = Math.hypot(out[0], out[1]);
      if (n < 1e-9) return out;
      const k = (lim * Math.tanh((gain * n) / lim)) / n;
      return [out[0] * k, out[1] * k];
    };
    const sway = alive ? spring('head', 14, 0.3) : ([0, 0] as V2);
    // Cloth: a little slower and looser than it was, and 2.5x the drive, so hems and drawstrings visibly trail a stop.
    const bounce = alive ? spring('chest', 12, 0.25, 2.5) : ([0, 0] as V2);
    return {
      ...(this.thingEvents.length ? {things: this.thingsAt(f, rig, env, a)} : {}),
      ...(a.L.pair && a.L.held ? {pair: {thing: a.L.held, ...a.L.pair}} : a.R.pair && a.R.held ? {pair: {thing: a.R.held, ...a.R.pair}} : {}),
      rig, pose, face, contacts, held: {L: a.L.held, R: a.R.held}, by: {L: a.L.by, R: a.R.by}, byCall: {L: a.L.src, R: a.R.src}, level: {L: a.L.level ?? 0, R: a.R.level ?? 0}, aims: {L: a.L.aim, R: a.R.aim}, follow: {L: a.L.body, R: a.R.body}, angle: {L: a.L.angle ?? 0, R: a.R.angle ?? 0}, turn: {L: a.L.turn ?? 0, R: a.R.turn ?? 0},
      ground: [g[0], g[1]], groundHeight: rig.ground?.level ?? 0, sway, bounce,
    };
  }
}

/**
 * Standing on a scene ground: a planted foot over empty space (the ground far below the level under the hips), against
 * a rise taller than a knee, or the two feet more than a knee apart in height, throws naming the frame and the spot.
 */
const checkStanding = (rig: Solved, f: number) => {
  const g = rig.ground!, b = rig.body, knee = b.ankle + b.shin, units = rig.place.cam ? 'm' : 'px';
  const n = (v: number) => +v.toFixed(2);
  const spot = (s: Side) => `x ${n(g.at[s][0])}${rig.place.cam ? `, z ${n(g.at[s][1])}` : ''}`;
  const fix = `Keep him on one level (feet within ${n(knee * g.unit)} ${units} of each other), or cross a height change with a step or a jump.`;
  for (const s of ['L', 'R'] as Side[]) {
    const planted = rig.j[`ankle${s}`][1] - b.ankle - g.floor[s] < 0.06;
    if (!planted || Math.abs(g.floor[s]) <= knee) continue;
    const name = s === 'L' ? 'left' : 'right', d = n(Math.abs(g.floor[s]) * g.unit);
    throw new Error(
      `frame ${f}: his ${name} foot is ${g.floor[s] < 0 ? `over empty space at ${spot(s)}: the ground there is ${d} ${units} below the level under his hips` : `against ground ${d} ${units} above the level under his hips at ${spot(s)}`}. ` +
      `Standing allows up to knee height (${n(knee * g.unit)} ${units}) between a foot and the hips' level. ${fix}`);
  }
  // Both feet down: a foot in the air over an edge (a jump, a step) is not standing across it.
  const down = (s: Side) => rig.j[`ankle${s}`][1] - b.ankle - g.floor[s] < 0.06, apart = Math.abs(g.floor.L - g.floor.R);
  if (down('L') && down('R') && apart > knee) throw new Error(`frame ${f}: his feet are ${n(apart * g.unit)} ${units} apart in height (left at ${spot('L')}, right at ${spot('R')}); standing allows up to knee height (${n(knee * g.unit)} ${units}). ${fix}`);
};

/** Start a character from a skin (anything with a body shape). */
/**
 * Every call that builds the character is atomic: it either does all of what was asked or throws and leaves the
 * character as it was (also any other character it was handed, as in give). Every one forgets what frame() worked
 * out before it, so a call after a frame was read is not left with stale springs or passes.
 */
/** The public calls that build a character (each atomic, below). */
export const CALLS = ['stand', 'sit', 'pause', 'walk', 'run', 'jump', 'step', 'mood', 'snap', 'react', 'pose', 'every', 'hold', 'armsPickUp', 'armsPutDown', 'things', 'drink', 'carry', 'reach', 'give', 'wave', 'arm', 'hand', 'rest', 'look', 'face', 'say', 'listen', 'do', 'faceBefore', 'atBeat'];
/** What each argument of a call may be, checked at the call: a wrong one throws there, not as a TypeError at some later frame. */
type Kind = 'str' | 'num' | 'obj' | 'arr' | 'fn' | 'null' | 'chr' | 'undef';
const SHAPE: Record<string, [Kind[], string][]> = {
  stand: [[['undef', 'obj'], 'options, like {facing: 90}']],
  sit: [[['obj'], 'a seat, like {seat: [x, y]}'], [['undef', 'obj'], 'options']],
  walk: [[['undef', 'obj'], 'options, like {steps: 4}']], run: [[['undef', 'obj'], 'options, like {steps: 4}']], jump: [[['undef', 'obj'], 'options, like {height: 1}']], step: [[['obj'], 'options with `to`, like {to: [x, y]}']],
  mood: [[['str', 'obj'], "a mood name, like 'tired', or a mood"], [['undef', 'obj'], 'options, like {dur: 30}']],
  snap: [[['undef', 'obj'], 'options, like {dur: 10}']], react: [[['str'], "a reaction, like 'startle'"], [['undef', 'obj'], 'options']],
  pose: [[['obj', 'fn'], 'pose fields or a function'], [['undef', 'obj'], 'options']],
  every: [[['fn'], 'a function (pose, frame) => pose']],
  hold: [[['str'], "a side, like 'R'"], [['undef', 'str'], 'the name of a thing'], [['undef', 'obj'], 'options']],
  armsPickUp: [[['str'], 'a side'], [['str'], 'the name of a thing'], [['undef', 'obj'], 'options']], armsPutDown: [[['str'], 'a side'], [['undef', 'obj'], 'options']],
  things: [[['obj'], 'a map of names to things']],
  drink: [[['undef', 'str'], 'a side'], [['undef', 'str'], 'the name of a thing'], [['undef', 'obj'], 'options']],
  carry: [[['str'], 'a side'], [['str'], 'the name of a thing'], [['undef', 'obj'], 'options']],
  reach: [[['str'], 'a side'], [['arr', 'fn'], 'a point [x, y, z] or a function of the frame'], [['undef', 'obj'], 'options']],
  give: [[['str'], 'a side'], [['str'], 'the name of a thing'], [['chr'], 'another character'], [['obj'], 'options with `at`']],
  wave: [[['undef', 'str'], 'a side'], [['undef', 'obj'], 'options']],
  arm: [[['str'], 'a side'], [['obj', 'fn'], 'an arm set (like {up: 60, bend: 40}) or a function'], [['undef', 'obj'], 'options']],
  hand: [[['str'], 'a side'], [['obj', 'fn'], 'a hand set or a function'], [['undef', 'obj'], 'options']],
  rest: [[['undef', 'str'], 'a side'], [['undef', 'obj'], 'options']],
  look: [[['str', 'obj', 'arr', 'fn', 'null'], "a target: 'camera', 'ahead', a point, {yaw, pitch}, a function of the frame, or null"], [['undef', 'obj'], 'options']],
  face: [[['str', 'obj'], "a face name, like 'happy', or face fields"], [['undef', 'obj'], 'options']],
  say: [[['obj'], 'a Talk from bakeTalk'], [['undef', 'obj'], 'options']], listen: [[['chr'], 'another character'], [['undef', 'obj'], 'options']],
  faceBefore: [[['num'], 'a frame']], atBeat: [[['str'], 'a beat name'], [['undef', 'num'], 'an offset in frames']],
  do: [[['obj'], 'a move from defineMove']],
};
const kindOf = (v: unknown): Kind => (v === undefined ? 'undef' : v === null ? 'null' : typeof v === 'string' ? 'str' : typeof v === 'number' ? 'num' : typeof v === 'function' ? 'fn' : Array.isArray(v) ? 'arr' : v instanceof Character ? 'chr' : 'obj');
/** The first NaN inside a call's arguments (numbers in options and points; not inside functions or other characters), as a path. */
const nanIn = (v: unknown, path: string, depth = 0): string | undefined => {
  if (typeof v === 'number') return Number.isNaN(v) ? path : undefined;
  if (depth > 3 || !v || typeof v !== 'object' || v instanceof Character) return undefined;
  for (const [k, x] of Object.entries(v).slice(0, 40)) { const r = nanIn(x, Array.isArray(v) ? `${path}[${k}]` : `${path}.${k}`, depth + 1); if (r) return r; }
  return undefined;
};
const checkCall = (name: string, args: unknown[], at: number) => {
  (SHAPE[name] ?? []).forEach(([kinds, what], i) => {
    const k = kindOf(args[i]);
    if (!kinds.includes(k)) throw new Error(`${name}() at frame ${at}: argument ${i + 1} should be ${what}; got ${k === 'undef' ? 'nothing' : JSON.stringify(args[i])?.slice(0, 50) ?? k}.`);
  });
  const o = args.find((a) => kindOf(a) === 'obj') as Record<string, unknown> | undefined, a0 = args[0] as Record<string, unknown> | undefined;
  // A `to` is a point or a shape, never a word or a bare number.
  if (o && ['string', 'number', 'boolean'].includes(typeof o.to)) throw new Error(`${name}() at frame ${at}: to ${JSON.stringify(o.to)} is not a point or a shape. Fix: to: [x, y] (a scene point) or a ground shape.`);
  // The timing belongs in the options (the last argument), not in what is set.
  if ((name === 'arm' || name === 'hand') && kindOf(args[1]) === 'obj') for (const k of ['dur', 'ease', 'anticipation', 'settle']) if (k in (args[1] as object)) throw new Error(`${name}() at frame ${at}: '${k}' is a timing option, not a value to set. Fix: ${name}(${JSON.stringify(args[0])}, {...values}, {${k}: ...}).`);
  if (name === 'pose' && kindOf(a0) === 'obj') for (const k of ['dur', 'ease', 'anticipation', 'settle']) if (k in a0!) throw new Error(`pose() at frame ${at}: '${k}' is a timing option, not a pose field. Fix: pose({...fields}, {${k}: ...}).`);
  if (name === 'sit' && !Array.isArray(a0?.seat)) throw new Error(`sit() at frame ${at}: the seat needs \`seat\`, a point [x, y] (or [x, y, z]). Fix: sit({seat: [x, y]}).`);
  if (name === 'look' && kindOf(a0) === 'obj' && !(Number.isFinite(a0!.yaw) && Number.isFinite(a0!.pitch))) throw new Error(`look() at frame ${at}: an object target is {yaw, pitch} in degrees. Fix: look({yaw: 20, pitch: 0}).`);
  if (name === 'look' && Array.isArray(args[0]) && !((args[0].length === 2 || args[0].length === 3) && args[0].every((x) => Number.isFinite(x)))) throw new Error(`look() at frame ${at}: a point is [x, y] or [x, y, z], numbers. Got ${JSON.stringify(args[0])}.`);
  if (name === 'mood' && kindOf(a0) === 'obj') {
    const want = Object.keys(MOODS.neutral).filter((k) => typeof (MOODS.neutral as unknown as Record<string, unknown>)[k] === 'number'), miss = want.filter((k) => !Number.isFinite(a0![k]));
    if (miss.length) throw new Error(`mood() at frame ${at}: a mood object needs numbers for ${miss.join(', ')}. Fix: a name (${Object.keys(MOODS).map((k) => `'${k}'`).join(', ')}) or all of them.`);
  }
};
/** After a call that took its arguments without a complaint: a NaN left in them would draw nothing sensible, so it is an error too. */
const checkNaN = (name: string, args: unknown[], at: number) => {
  for (let i = 0; i < args.length; i++) {
    const bad = nanIn(args[i], `argument ${i + 1}`);
    if (bad) throw new Error(`${name}() at frame ${at}: ${bad} is NaN. Fix: give a number.`);
  }
};

for (const name of CALLS) {
  const proto = Character.prototype as unknown as Record<string, (this: Character, ...a: unknown[]) => unknown>;
  const fn = proto[name];
  if (typeof fn !== 'function') throw new Error(`puppet-js: no call '${name}' to make atomic`);
  proto[name] = function (this: Character, ...args: unknown[]) {
    const self = this as unknown as {save(): () => void; forget(): void; calling: string};
    const others = args.filter((a): a is Character => a instanceof Character && a !== this) as unknown as (typeof self)[];
    const at = this.cursor;
    checkCall(name, args, at);
    const undo = [self, ...others].map((c) => c.save()), was = self.calling;
    self.calling = name;
    try {
      for (const c of [self, ...others]) c.forget();
      const r = fn.apply(this, args);
      checkNaN(name, args, at);
      for (const c of [self, ...others]) c.forget();
      return r;
    } catch (e) {
      for (const u of undo) u();
      throw e;
    } finally { self.calling = was; }
  };
}

export const character = (skin: {body: BodyShape; posture?: Posture}, o?: CharacterOpts) => new Character(skin, o);

/**
 * Paint order for a scene with several people and props: far to near by depth (scene depth, bigger = nearer). Give a
 * character its frame's hip depth (depthOf) and a prop the depth of the part people pass behind or in front of.
 */
export const byDepth = <T extends {depth: number}>(items: T[]) => [...items].sort((a, b) => a.depth - b.depth);

/** A character's depth for byDepth: the hips; on a stage, how far it stands from the camera (right across characters). */
export const depthOf = (fr: Frame) => fr.rig.depth;

/** Find a contact by name in a frame. */
export const contact = (fr: Frame, name: string) => fr.contacts.find((c) => c.name === name);

/**
 * How fast a gait moves across the screen, px per second [x, y], for a placement and facing: scroll a background by
 * this for a run in place, or multiply by seconds to know where he ends up. Heads per second: gaitSpeed(kind, speed, body).
 */
export const travelPx = (body: BodyShape, kind: GaitKind, speed: Speed, place: Placement, facing: number): V2 => {
  const v = gaitSpeed(kind, speed, body) * place.scale, f = (facing * Math.PI) / 180, t = ((place.tilt ?? 8) * Math.PI) / 180;
  return [v * Math.sin(f), v * Math.cos(f) * Math.sin(t)];
};

/** Scene projection for a facing: lets a host build props in the same 3/4 space the character stands in. */
export const sceneView = (body: BodyShape, place: Placement, facing = 40) => {
  const r = solve(body, standing(facing, 0, 0), place);
  return {toScene: r.toScene, fromScene: r.fromScene};
};
