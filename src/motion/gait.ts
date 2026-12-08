// Walk and run: one footstep planner for both, driven by speed.
//
// Speed is a multiplier of a normal pace: run({speed: 1}) is a normal run, 0.55 an easy jog, 1.6 a sprint;
// walk({speed: 1}) is a normal walk, 0.65 a stroll, 1.35 brisk. Every part of the gait (cadence, stride, ground
// contact and flight, lean, heel kick and knee lift, arm swing and elbows, twist, bounce, how the foot lands) is
// read from tables sampled at those speeds, so one number drives all of it.
//
// The planner integrates ground speed and step phase over time (it never scales time), so speed, gait and facing can
// change mid-run without a pop. Each foot lands where the hips will be plus a reach, stays exactly there until it
// lifts, and swings to its next spot on a path drawn relative to the hips. Calls chain into one plan: run, then
// run({speed}), walk or stand continue the same footsteps, and stand() slows to a stop over about two steps.

import {Pose, LimbAngles, Side, stand as basePose, mixPose, refacePose} from '../body/pose';
import {V2, V3, add2, sub2, clamp, lerp} from '../math';
import {BodyShape} from '../types';
import {standHeight} from '../body/skeleton';
import {standing, REST_ARM, STAND_Y} from './actions/stand';
import {Act, BeatFn, BeatTime, BodyOut, Contact, Env, Pt, PHYS, pivot, soles, toChar} from './env';
import {Clip, ClipField, ClipOut, ease, kf, rand, hermite, playClip, onPose} from './kit';
import {Mood, MoodName, MOODS} from './life';
import {checkName, outOfRange} from './names';

/** The most entries a per-scene memo (gait profiles, timeline frames) holds before it starts over. */
export const MEMO_MAX = 4096;

export type GaitKind = 'walk' | 'run';
/** A multiplier of a normal pace (1), or a name for one. */
export type Speed = number | 'stroll' | 'walk' | 'brisk' | 'jog' | 'run' | 'sprint';

export type GaitOpts = {
  /** 1 = normal pace. Run: 0.55 jog, 1.6 sprint. Walk: 0.65 stroll, 1.35 brisk. */
  speed?: Speed;
  /** Stop with the hips over this scene point (only its distance along the facing is used). */
  to?: Pt;
  /** Take this many more steps, then stop. */
  steps?: number;
  /** false: the cycle runs in place (a treadmill); gaitSpeed says how fast the ground should scroll. */
  travel?: boolean;
  /** Turn to this facing (degrees) while moving; the path curves. */
  facing?: number;
  /** Carry a mood from here on (the character's mood channel): it sets pace, carriage, arm swing and foot lift. */
  mood?: MoodName;
  /**
   * Set gait numbers (see Stride), or a function over the gait's pose (StrideFn; values may carry one as `pose`). Called
   * again mid-walk it blends to the new numbers over `dur`; fields left out keep what they were.
   */
  stride?: StrideBeat | StrideFn;
  /** The setting-off clip (first call only): its key values and length (see JoinValues), or a function over the body for its length. */
  start?: JoinValues | BeatFn;
  /** The stopping clip (walk stop, run stop, or brake after a run that braked, whichever applies): values and length, or a function. */
  stop?: JoinValues | BeatFn;
  /**
   * Favour a leg: its stance (the time the foot is down) is shorter, so a limp reads as timing, not only shape. side: the
   * sore leg. amount: 0..1; 0 = no favour, 1 = the shortest stance the gait allows (a walk's contact 17% shorter, so the other foot lands just before this one lifts; a run's 40%). Called again mid-walk it blends over
   * `dur`; a call without one keeps the earlier one.
   */
  favour?: {side: Side; amount: number};
};

/** A stride number: one value, or {L, R} to differ per side (that leg's steps, that arm). */
type Two = number | {L: number; R: number};
/**
 * Gait numbers by plain name, absolute in the table's units (degrees; lengths in head heights at the reference leg, scaled
 * to the body like the tables). They replace the speed's value; undefined clears one back to the speed's. Where a
 * name says "number only" it cannot differ per side (it is the whole body's), so give a number.
 */
export type Stride = {
  /** Steps per second. Number only. */
  cadence?: number;
  /** Ground contact length: how far the hips travel over a planted foot (head heights). */
  contact?: Two;
  /** Share of the contact in front of the hips at touchdown (0..1). */
  ahead?: Two;
  /** Hip height offset (head heights, - = lower). Number only. */
  hipDrop?: number;
  /** Hip dip at mid-stance (head heights). Number only. */
  dip?: number;
  /** Hip rise in flight (head heights). Number only. */
  rise?: number;
  /** Forward lean (degrees). Number only. */
  lean?: number;
  /** Foot height at the heel kick (head heights). */
  heelKick?: Two;
  /** Foot height at the knee drive (head heights). */
  kneeLift?: Two;
  /** How far the foot reaches past its spot before landing (head heights). */
  reach?: Two;
  /** Foot pitch at touchdown (degrees, + = toes down). */
  footLand?: Two;
  /** Foot pitch at mid-stance (degrees). */
  footFlat?: Two;
  /** Foot pitch at toe-off (degrees). */
  toeOff?: Two;
  /** Foot pitch trailing in the air (degrees). */
  footHang?: Two;
  /** Arm swing each way (degrees). */
  armSwing?: Two;
  /** Arm lift at the shoulder (degrees). */
  armLift?: Two;
  /** Elbow bend (degrees). */
  elbow?: Two;
  /** Elbow bend added with the swing (degrees). */
  elbowSwing?: Two;
  /** Arm held out from the body (degrees). */
  armOut?: Two;
  /** Shoulder twist (degrees). Number only. */
  shoulderTwist?: number;
  /** Hip yaw (degrees). Number only. */
  hipYaw?: number;
  /** Hip drop to the swinging side (degrees). Number only. */
  hipRoll?: number;
  /** Side-to-side hip sway (head heights). Number only. */
  sway?: number;
  /** Step width: each foot's distance from the line of travel (head heights). */
  width?: Two;
  /** How late the hair and loose parts follow (0..1, lower = more). Number only. */
  lag?: number;
};

/** Where a stride beat is: one step cycle (both legs) in frames, and each leg's phase in it (0 = touchdown, 0..1 to the next one). u is L's. */
export type StrideTime = BeatTime & {L: number; R: number};
/** A stride function: the gait's pose, frames since the plan began, the scene frame, and where each leg is in its cycle. */
export type StrideFn = (underneath: Pose, t: number, f: number, beat: StrideTime) => Partial<Pose>;
/** Stride values with a function over the pose. */
export type StrideBeat = Stride & {pose?: StrideFn};

/** A join clip value: one number sets the clip's first key; a list sets its keys in order (undefined skips one). */
type JoinNum = number | (number | undefined)[];
/**
 * The setting-off and stopping clips as values, absolute (no speed or build scaling on a value set), each at the clip's
 * keys: walk start 2 keys, run start 2, walk stop 2, brake 2, run stop 3. A number sets the first key, a list the keys in
 * order. Unset values keep the built-in clip. Walk start is 17 frames, run start 21, walk stop 27, run stop 22 after its last
 * plant, brake 24. For a stop, the clip is the brake after a braked stop, else the run's or the walk's by the gait.
 */
export type JoinValues = {
  /** Hips height offset (head heights, - = lower). */
  hipDrop?: JoinNum;
  /** Hips forward (head heights). */
  hipForward?: JoinNum;
  /** Lean from the hips (degrees, + forward). */
  lean?: JoinNum;
  /** Round the back (degrees, + rounds it, - arches). */
  backBend?: JoinNum;
  /** Neck pitch (degrees, + chin down). */
  neck?: JoinNum;
  /** Head pitch (degrees, + chin down). */
  head?: JoinNum;
  /** Shoulder twist (degrees, + to the left). */
  shoulderTwist?: JoinNum;
  /** The arm of the foot that steps first: swing at the shoulder (degrees, + forward). */
  leadArm?: JoinNum;
  /** The lead arm's elbow bend added (degrees). */
  leadElbow?: JoinNum;
  /** The other arm's swing (degrees, + forward). */
  otherArm?: JoinNum;
  /** The other arm's elbow bend added (degrees). */
  otherElbow?: JoinNum;
  /** Whole body (+ wider and shorter, - taller and thinner; 0.07 = 7%). */
  squash?: JoinNum;
  /** Torso length added (+ longer, 0.07 = 7%). */
  stretch?: JoinNum;
  /** The clip's length in frames; its keys scale with it. */
  dur?: number;
  /** A function over the body for the clip's length (see BeatFn). */
  pose?: BeatFn;
};
/** Public join names -> clip fields (one list, for the docs and the checks). */
export const JOIN_FIELDS: Record<Exclude<keyof JoinValues, 'dur' | 'pose'>, ClipField> = {
  hipDrop: 'y', hipForward: 'x', lean: 'lean', backBend: 'bend', neck: 'neck', head: 'head', shoulderTwist: 'twist',
  leadArm: 'arm', leadElbow: 'elbow', otherArm: 'armB', otherElbow: 'elbowB', squash: 'squash', stretch: 'stretch',
};

const NAMED: Record<string, number> = {stroll: 0.65, walk: 1, brisk: 1.35, jog: 0.55, run: 1, sprint: 1.6};
/** A speed as a number; a name that is not one throws, naming the call (walk or run) and its scene frame. */
export const speedOf = (s: Speed = 1, call = 'walk', frame?: number) => {
  if (typeof s !== 'number') return NAMED[checkName('speed', s, Object.keys(NAMED), call, frame)];
  return Number.isFinite(s) && s >= 0.3 && s <= 2 ? s : outOfRange('speed', s, 0.3, 2, call, frame);
};

// ---- The tables: each row is the value at the table's three speeds; between and beyond them it is linear ----

const FIELDS = [
  'cad', 'dc', 'ahead', 'drop', 'dip', 'rise', 'lean', 'kick', 'knee', 'reach', 'land', 'flat', 'toeOff', 'hang',
  'arm', 'armUp', 'elbow', 'elbowSwing', 'armOut', 'twist', 'hipYaw', 'hipRoll', 'sway', 'width', 'lag',
] as const;
type GP = Record<(typeof FIELDS)[number], number>;
/** Public stride names -> table fields (one list, for the docs and the checks). */
export const STRIDE_FIELDS: Record<keyof Stride, keyof GP> = {
  cadence: 'cad', contact: 'dc', ahead: 'ahead', hipDrop: 'drop', dip: 'dip', rise: 'rise', lean: 'lean', heelKick: 'kick',
  kneeLift: 'knee', reach: 'reach', footLand: 'land', footFlat: 'flat', toeOff: 'toeOff', footHang: 'hang', armSwing: 'arm',
  armLift: 'armUp', elbow: 'elbow', elbowSwing: 'elbowSwing', armOut: 'armOut', shoulderTwist: 'twist', hipYaw: 'hipYaw',
  hipRoll: 'hipRoll', sway: 'sway', width: 'width', lag: 'lag',
};
/** The stride names that take {L, R}. */
export const STRIDE_SIDED: (keyof Stride)[] = ['contact', 'ahead', 'heelKick', 'kneeLift', 'reach', 'footLand', 'footFlat', 'toeOff', 'footHang', 'armSwing', 'armLift', 'elbow', 'elbowSwing', 'armOut', 'width'];
/** A stride set in table fields: each [L, R]; undefined clears it. */
type Over = Partial<Record<keyof GP, [number, number] | undefined>>;
type Table = {at: [number, number, number]; v: number; rows: Record<keyof GP, [number, number, number]>};

/**
 * v: ground speed at speed 1, heads per second. cad: steps per second. dc: ground contact length (how far the hips
 * travel over a planted foot), ahead: share of it in front of the hips at touchdown. drop / dip / rise: hip height,
 * its dip at mid-stance and its rise in flight. kick / knee: foot height at the heel kick and at the knee drive.
 * land / flat / toeOff / hang: foot pitch at touchdown, mid-stance, toe-off and trailing in the air (+ = toes down).
 * arm: swing each way; elbow: bend; twist / hipYaw / hipRoll: shoulder and hip rotation, hip drop. Angles in degrees.
 */
const RUN: Table = {
  at: [0.55, 1, 1.6],
  v: 7,
  rows: {
    cad: [2.6, 2.9, 3.4], dc: [1.25, 1.6, 1.9], ahead: [0.4, 0.34, 0.28],
    drop: [-0.05, -0.07, -0.1], dip: [0.06, 0.075, 0.075], rise: [0.02, 0.03, 0.02], lean: [7, 13, 20],
    kick: [0.5, 0.88, 1.12], knee: [0.42, 0.62, 0.8], reach: [0.1, 0.18, 0.26],
    land: [-14, -4, 10], flat: [0, 0, 6], toeOff: [30, 40, 50], hang: [15, 20, 25],
    arm: [26, 38, 52], armUp: [-6, -9, -8], elbow: [82, 88, 92], elbowSwing: [10, 16, 22], armOut: [12, 10, 8],
    twist: [8, 12, 15], hipYaw: [5, 7, 9], hipRoll: [3, 4, 4], sway: [0.03, 0.025, 0.02], width: [0.1, 0.08, 0.06],
    lag: [0.5, 0.4, 0.3],
  },
};
const WALK: Table = {
  at: [0.65, 1, 1.35],
  v: 2.9,
  rows: {
    cad: [1.49, 1.85, 2.15], dc: [1.59, 1.92, 2.11], ahead: [0.38, 0.38, 0.38],
    drop: [0, 0, 0], dip: [0.05, 0.06, 0.07], rise: [0, 0, 0], lean: [1, 3, 5],
    kick: [0.14, 0.2, 0.28], knee: [0.1, 0.11, 0.13], reach: [0.04, 0.07, 0.09],
    land: [-20, -25, -27], flat: [0, 0, 0], toeOff: [28, 32, 36], hang: [5, 8, 10],
    arm: [13, 18, 23], armUp: [-6, -6, -4], elbow: [16, 22, 30], elbowSwing: [12, 18, 22], armOut: [5, 5, 6],
    twist: [3, 3.6, 4.8], hipYaw: [3, 4, 5], hipRoll: [4, 4.5, 5.5], sway: [0.065, 0.06, 0.055], width: [0.13, 0.12, 0.11],
    lag: [0.7, 0.6, 0.55],
  },
};

/** The tables are tuned for a leg (hip height) of 2.26 heads; lengths and speeds scale with the body's leg. */
const REF_LEG = 2.26;
const LENGTHS: (keyof GP)[] = ['dc', 'drop', 'dip', 'rise', 'kick', 'knee', 'reach', 'sway'];
const legOf = (b: BodyShape) => standHeight(b) / REF_LEG;

const sample = (T: Table, s: number, k: keyof GP) => {
  const i = s < T.at[1] ? 0 : 1, r = T.rows[k];
  return lerp(r[i], r[i + 1], (s - T.at[i]) / (T.at[i + 1] - T.at[i]));
};
/** Gait parameters for a run share k (0 = walk, 1 = run) at speed s, for a leg scale L. */
const params = (k: number, s: number, L: number): GP => {
  const g = {} as GP;
  for (const f of FIELDS) g[f] = lerp(sample(WALK, s, f), sample(RUN, s, f), k);
  for (const f of LENGTHS) g[f] *= L;
  return g;
};
const groundSpeed = (k: number, s: number, L: number) => s * lerp(WALK.v, RUN.v, k) * L;

/** Ground speed of a gait for a body, heads per second. Times place.scale for px; see travelPx in the timeline. */
export const gaitSpeed = (kind: GaitKind, speed: Speed, body: BodyShape) => groundSpeed(kind === 'run' ? 1 : 0, speedOf(speed), legOf(body));

// ---- Small helpers ----

/** A smooth curve through keys [u, value]; end slopes (per unit u) given or taken from the neighbours. */
const curve = (u: number, keys: [number, number][], d0?: number, d1?: number) => {
  const n = keys.length;
  const slope = (i: number) =>
    i === 0 ? d0 ?? (keys[1][1] - keys[0][1]) / (keys[1][0] - keys[0][0])
    : i === n - 1 ? d1 ?? (keys[n - 1][1] - keys[n - 2][1]) / (keys[n - 1][0] - keys[n - 2][0])
    : (keys[i + 1][1] - keys[i - 1][1]) / (keys[i + 1][0] - keys[i - 1][0]);
  u = clamp(u);
  let i = 0;
  while (i < n - 2 && u > keys[i + 1][0]) i++;
  const [u0, v0] = keys[i], [u1, v1] = keys[i + 1], h = u1 - u0;
  return hermite(v0, slope(i), v1, slope(i + 1), h, (u - u0) / h);
};

const turnTo = (a: number, b: number, w: number) => a + (((((b - a) % 360) + 540) % 360) - 180) * w;
const dirOf = (f: number): V2 => [Math.sin((f * Math.PI) / 180), Math.cos((f * Math.PI) / 180)];
/** World ground point (scene right, toward the camera) to character space at a facing, and back. */
const toLocal = (w: V2, f: number): V2 => {
  const [s, c] = dirOf(f);
  return [w[0] * s + w[1] * c, w[0] * c - w[1] * s];
};
const toWorld = (p: V2, f: number): V2 => {
  const [s, c] = dirOf(f);
  return [p[0] * s + p[1] * c, p[0] * c - p[1] * s];
};
const lerp2 = (a: V2, b: V2, w: number): V2 => [lerp(a[0], b[0], w), lerp(a[1], b[1], w)];

// ---- The plan ----

type Seg = {at: number; dur: number; kind: number; s: number; facing?: number; to?: Pt; steps?: number; travel?: boolean; over?: Over; fav?: [number, number]};
type Step = {p: V2; side: Side; sigma: number; land: number; flat: number; toeOff: number};
/** f: the way the body faces; h: the way the hips travel (the same, except while a stop turns him into a new facing). */
type Prof = {k: number; s: number; f: number; h: number; m: number; v: number; cad: number; st?: Over; gs?: Record<'L' | 'R' | 'M', GP>};

/** How much shorter a favoured leg's contact is at amount 1: a walk's other foot is always down before this one lifts, so little; a run's stance shortens until its flight is long. */
const FAVOUR_WALK = 0.17, FAVOUR_RUN = 0.4;
/** The agent's start and stop (values or a function) and the stride function. */
type Beats = {start?: JoinValues | BeatFn; stop?: JoinValues | BeatFn; stride?: {fn: StrideFn; at: number}};
const DT = 0.25;
/** Sign from a change of facing to a yaw of the chest or head toward it. */
const TS = 1;

/** One continuous stretch of walking and running, from a start pose to a stop (or on and on). */
export class GaitPlan {
  private segs: Seg[] = [];
  private standAt?: number;
  private brake = false;
  private endFacing?: number;
  private memo?: {key: string; st: State};
  private beats: Beats = {};

  /** start: the body when the plan begins (the channel's value at the first call). */
  constructor(private start: (env: Env) => BodyOut) {}

  add(kind: GaitKind, o: GaitOpts, at: number, dur: number) {
    // A stride adds to the one before it (a call without one keeps it).
    const before = this.segs.filter((g) => g.at <= at).pop()?.over;
    let over = before;
    const sv = typeof o.stride === 'function' ? undefined : o.stride;
    if (!this.segs.length && o.start) this.beats.start = o.start;
    if (o.stop) this.beats.stop = o.stop;
    const sf = typeof o.stride === 'function' ? o.stride : o.stride?.pose;
    if (sf) this.beats.stride = {fn: sf, at};
    if (sv) {
      over = {...before};
      for (const [n, v] of Object.entries(sv)) if (n !== 'pose') over[STRIDE_FIELDS[n as keyof Stride]] = v === undefined ? undefined : typeof v === 'number' ? [v, v] : typeof v === 'function' ? undefined : [v.L, v.R];
    }
    // A favour replaces the one before it (a call without one keeps it).
    const a = o.favour ? clamp(o.favour.amount) : 0;
    const fav: [number, number] | undefined = o.favour ? (o.favour.side === 'L' ? [a, 0] : [0, a]) : this.segs.filter((g) => g.at <= at).pop()?.fav;
    this.segs.push({at, dur, kind: kind === 'run' ? 1 : 0, s: speedOf(o.speed), facing: o.facing, to: o.to, steps: o.steps, travel: o.travel, over, fav});
    this.segs.sort((a, b) => a.at - b.at);
    this.memo = undefined;
  }

  /** Take the plan's state; the function it returns puts it back (a call that throws changes nothing). */
  save() {
    const was = {segs: [...this.segs], standAt: this.standAt, brake: this.brake, endFacing: this.endFacing, beats: {...this.beats}};
    const copies = this.segs.map((g) => ({...g}));
    return () => {
      this.segs.length = 0;
      this.segs.push(...was.segs.map((g, i) => Object.assign(g, copies[i])));
      this.standAt = was.standAt; this.brake = was.brake; this.endFacing = was.endFacing; this.beats = was.beats;
      this.memo = undefined;
    };
  }

  /** Slow to a stop starting at frame `at` and settle into standing. brake: pull up short (about a step). */
  stand(at: number, brake = false) {
    this.standAt = at;
    this.brake = brake;
    this.memo = undefined;
  }

  /** Come out of the stop already facing f: the last steps pivot round into it (a turn inside the gait). */
  turnInto(f: number, weak = false) {
    if (weak && this.endFacing !== undefined) return;
    this.endFacing = f;
    this.memo = undefined;
  }

  /** Still going: no stop asked for yet, so more calls continue this plan. */
  get open() {
    return this.standAt === undefined && !this.segs.some((s) => s.to || s.steps);
  }

  act: Act<BodyOut> = (t, f, env) => this.state(env).out(f);

  /** The frame the stop has fully settled (Infinity while still going). */
  endAt(env: Env) {
    return this.state(env).end;
  }

  /**
   * The frame a following action can take over: as the closing foot plants, before the settle, so the next action
   * blends from the still-moving body instead of from rest.
   */
  handAt(env: Env) {
    return this.state(env).hand;
  }

  /** The first frame of each beat: start (the plan's first call), stride (after the start clip), stop (Infinity while still going). */
  beatsAt(env: Env) {
    return this.state(env).beatFrames;
  }

  private state(env: Env): State {
    const key = JSON.stringify(env.place);
    if (this.memo?.key !== key) this.memo = {key, st: new State(env, this.start(env), this.segs, this.standAt, this.endFacing, this.brake, this.beats)};
    return this.memo.st;
  }
}

/** The plan solved for one placement: integrated tables of hip position and step phase, and the footsteps. */
class State {
  private t0: number;
  private f0: number;
  private W0: V2;
  private feet0: {A: V2; B: V2};
  private A: Side;
  private travel: boolean;
  private Tacc: number;
  // Integrated tables, one entry per DT frames from t0: hip position (world ground) and step phase.
  private wx: number[] = [];
  private wz: number[] = [];
  private ph: number[] = [];
  // The stop: when it starts, how long it takes, the last step K, where the hips end, the speed it stopped from.
  private ts?: number;
  private Td = 0;
  private K?: number;
  private tK = 0;
  private tK1 = 0;
  private Pk = 10;
  private Wend: V2 = [0, 0];
  private vStop = 0;
  private steps = new Map<number, Step>();
  private L: number;
  private lifts = new Map<number, number>();

  private wt: number;
  private en: number;
  // prof and par are asked for the same times and gaits many times a frame; both are fixed until reset().
  private profs = new Map<number, Prof>();
  private pars = new Map<string, GP>();

  constructor(private env: Env, private B0: BodyOut, private segs: Seg[], standAt?: number, private endFacing?: number, private brake = false, private beats: Beats = {}) {
    const P = B0.pose, sg = segs[0];
    this.L = legOf(env.body);
    this.wt = (env.phys ?? PHYS).weight - 0.5;
    this.en = (env.phys ?? PHYS).energy - 0.5;
    this.t0 = sg.at;
    this.f0 = P.facing;
    this.travel = sg.travel ?? true;
    this.W0 = toWorld([P.root[0], P.root[2]], P.facing);
    const sp = soles(env, P);
    const L = toWorld([sp.L[0], sp.L[2]], P.facing), R = toWorld([sp.R[0], sp.R[2]], P.facing);
    // The back foot steps first; the front one pushes.
    this.A = sp.L[0] >= sp.R[0] ? 'L' : 'R';
    this.feet0 = this.A === 'L' ? {A: L, B: R} : {A: R, B: L};
    this.Tacc = lerp(8 + 4 * sg.s, 10 + 9 * sg.s, sg.kind) * this.inertia();
    this.reset();

    // Where to stop: stand() at a frame, after a number of steps, or so the hips end over a point.
    let ts = standAt, K: number | undefined;
    for (const g of segs) {
      if (g.steps) {
        // The first new step is the next whole phase; the last one (K + 1) comes up beside the stopping step K.
        const k = Math.max(1, Math.floor(this.phase(g.at)) + Math.round(g.steps) - 1);
        const tk = this.timeOf(k), pr = this.prof(tk);
        const t = Math.max(g.at, tk - this.decel(tk) + 0.5 * (30 / this.par(pr).cad));
        if (ts === undefined || t < ts) [ts, K] = [t, k];
      } else if (g.to) {
        const fa = this.prof(g.at).f, c = toChar(env, fa, g.to), tgt = toWorld([c[0], c[2]], fa);
        const name = g.kind ? 'run' : 'walk', at0 = Math.round(g.at);
        if (g.travel === false) throw new Error(`${name}() at frame ${at0}: to ${JSON.stringify(g.to)} cannot be reached with travel: false (he walks in place). Fix: leave out travel: false, or use steps.`);
        let hit = false;
        for (let t = g.at; t < g.at + 4000; t += DT) {
          const pr = this.prof(t), d = dirOf(pr.h), W = this.W(t), r = (pr.v * this.decel(t)) / 60;
          if ((W[0] + d[0] * r - tgt[0]) * d[0] + (W[1] + d[1] * r - tgt[1]) * d[1] >= 0) {
            // Already past it (behind him as he faces): he would stop at once, somewhere he was not asked to.
            if (t === g.at && g.facing === undefined && (W[0] - tgt[0]) * d[0] + (W[1] - tgt[1]) * d[1] > 0.05) throw new Error(`${name}() at frame ${at0}: to ${JSON.stringify(g.to)} is behind him as he faces. Fix: give facing: toward it (a turn on the way), or a spot ahead of him.`);
            if (ts === undefined || t < ts) [ts, K] = [t, undefined];
            hit = true;
            break;
          }
        }
        if (!hit) throw new Error(`${name}() at frame ${at0}: he does not get to ${JSON.stringify(g.to)} within 4000 frames at this speed. Fix: a faster speed, or a nearer spot.`);
      }
      if (g.to || g.steps) break;
    }
    if (ts === undefined) return;
    this.Td = this.decel(ts);
    this.vStop = this.prof(ts).v;
    this.ts = ts;
    this.reset();
    const P0 = 30 / this.par(this.prof(ts)).cad;
    // The stopping step lands as the hips are still coming to rest, and the other foot closes up as they stop, so the
    // stop has no shuffle after it.
    this.K = K ?? Math.max(1, Math.round(this.phase(ts + this.Td - 0.5 * P0)));
    this.tK = this.timeOf(this.K);
    this.Pk = P0;
    this.tK1 = this.tK + Math.max(6, 0.65 * P0);
    this.Wend = this.W(ts + this.Td + 1);
  }

  /** Stopping time in frames: about two steps, a little longer when faster. */
  private decel(t: number) {
    const pr = this.prof(t);
    // A walk stops within about a step; a run needs two or so.
    return (30 / this.par(pr).cad) * lerp(0.9 + 0.4 * pr.s, 1.3 + 0.8 * pr.s, pr.k) * this.inertia() * (this.brake ? 0.55 : 1);
  }

  /** Heavy builds take longer to get going and to stop; energetic ones less. */
  private inertia() {
    return 1 + 0.9 * this.wt - 0.3 * this.en;
  }

  /** The gait tables for this build: energy quickens the steps and swings the arms more; weight damps the bounce. */
  private base(k: number, s: number): GP {
    const key = `${k} ${s}`, hit = this.pars.get(key);
    if (hit) return hit;
    const g = params(k, s, this.L), w = this.wt, e = this.en;
    const bob = Math.max(0.2, (1 - 0.8 * w) * (1 + 0.8 * e));
    const out = {...g, cad: g.cad * (1 + 0.2 * e - 0.1 * w), dip: g.dip * bob, rise: g.rise * bob, arm: g.arm * (1 + 0.5 * e), elbowSwing: g.elbowSwing * (1 + 0.5 * e), twist: g.twist * (1 + 0.3 * e)};
    this.pars.set(key, out);
    return out;
  }

  /** The gait numbers of a profile for one side (M: both, for the body's own); the stride's values replace the table's. */
  private par(pr: Prof, side: Side | 'M' = 'M'): GP {
    if (!pr.st) return this.base(pr.k, pr.s);
    const gs = pr.gs ??= {} as Record<'L' | 'R' | 'M', GP>;
    if (!gs[side]) {
      const g = {...this.base(pr.k, pr.s)}, i = side === 'R' ? 1 : 0;
      for (const f of Object.keys(pr.st) as (keyof GP)[]) {
        const v = pr.st[f]!;
        g[f] = side === 'M' ? (v[0] + v[1]) / 2 : v[i];
      }
      gs[side] = g;
    }
    return gs[side];
  }

  /** The stride at time t: each set field blended from the table value (or the stride before) to its new value over its call's dur. */
  private strided(t: number, k: number, s: number): Over | undefined {
    if (!this.segs.some((g) => g.over || g.fav?.[0] || g.fav?.[1])) return undefined;
    const b = this.base(k, s), st: Over = {};
    let fv: [number, number] = [0, 0];
    this.segs.forEach((g, i) => {
      if (i > 0 && t <= g.at) return;
      const w = i ? ease.sine(clamp((t - g.at) / Math.max(1, g.dur))) : 1;
      if (g.fav) fv = [lerp(fv[0], g.fav[0], w), lerp(fv[1], g.fav[1], w)];
      if (!g.over) return;
      for (const f of Object.keys(g.over) as (keyof GP)[]) {
        const x = g.over[f], from = st[f] ?? [b[f], b[f]], sc = LENGTHS.includes(f) ? this.L : 1;
        const to: [number, number] = x ? [x[0] * sc, x[1] * sc] : [b[f], b[f]];
        st[f] = [lerp(from[0], to[0], w), lerp(from[1], to[1], w)];
      }
    });
    // A favoured leg's contact (after the stride's): shorter, down to the shortest stance the gait allows.
    if (fv[0] || fv[1]) {
      const d = st.dc ?? [b.dc, b.dc], m = lerp(FAVOUR_WALK, FAVOUR_RUN, k);
      st.dc = [d[0] * (1 - m * fv[0]), d[1] * (1 - m * fv[1])];
    }
    return st;
  }

  /** The asked-for gait at time t: run share, speed, facing, and how much of that speed is reached (start, stop). */
  prof(t: number): Prof {
    let pr = this.profs.get(t);
    if (!pr) {
      pr = this.prof0(t);
      // Asked at every frame read for as long as the scene is played: it only saves work, so keep it bounded.
      if (this.profs.size >= MEMO_MAX) this.profs.clear();
      this.profs.set(t, pr);
    }
    return pr;
  }

  private prof0(t: number): Prof {
    const segs = this.segs, s0 = segs[0];
    let k = s0.kind, s = s0.s;
    let f = turnTo(this.f0, s0.facing ?? this.f0, ease.sine(clamp((t - s0.at) / Math.max(12, s0.dur))));
    for (let i = 1; i < segs.length; i++) {
      const g = segs[i];
      if (t <= g.at) break;
      const w = ease.sine(clamp((t - g.at) / Math.max(1, g.dur)));
      k = lerp(k, g.kind, w);
      s = lerp(s, g.s, w);
      if (g.facing !== undefined) f = turnTo(f, g.facing, w);
    }
    const x = clamp((t - this.t0) / this.Tacc);
    let m = 1 - (1 - x) * (1 - x);
    const h = f;
    if (this.ts !== undefined) {
      m *= 1 - ease.sine(clamp((t - this.ts) / this.Td));
      // A turn asked for at the stop: the body comes round over the slowing steps and the last two land facing it.
      if (this.endFacing !== undefined) f = turnTo(f, this.endFacing, ease.inOut(clamp((t - this.ts + 0.4 * this.Td) / (1.3 * this.Td))));
    }
    const st = this.strided(t, k, s), pr: Prof = {k, s, f, h, m, v: groundSpeed(k, s, this.L) * m, cad: 0, st};
    pr.cad = this.par(pr).cad * (0.85 + 0.15 * m);
    return pr;
  }

  private reset() {
    this.wx = [this.W0[0]];
    this.wz = [this.W0[1]];
    this.ph = [0];
    this.steps.clear();
    this.lifts.clear();
    this.profs.clear();
  }

  private grow(t: number) {
    const n = Math.ceil((t - this.t0) / DT) + 2;
    for (let i = this.ph.length; i < n; i++) {
      const pr = this.prof(this.t0 + (i - 0.5) * DT), d = dirOf(pr.h), r = (pr.v * DT) / 30;
      this.wx.push(this.wx[i - 1] + d[0] * r);
      this.wz.push(this.wz[i - 1] + d[1] * r);
      this.ph.push(this.ph[i - 1] + (pr.cad * this.jitT(Math.floor(this.ph[i - 1])) * DT) / 30);
    }
  }

  private look(arr: () => number[], t: number) {
    const x = Math.max(0, (t - this.t0) / DT);
    this.grow(t);
    const a = arr(), i = Math.floor(x), u = x - i;
    return lerp(a[i], a[i + 1], u);
  }

  W(t: number): V2 {
    return [this.look(() => this.wx, t), this.look(() => this.wz, t)];
  }

  phase(t: number) {
    return this.look(() => this.ph, t);
  }

  /** When the step phase reaches x. */
  timeOf(x: number) {
    if (x <= 0) return this.t0;
    let hi = 8;
    while (this.phase(this.t0 + hi) < x) hi *= 2;
    let lo = 0;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      if (this.phase(this.t0 + m) < x) lo = m;
      else hi = m;
    }
    return this.t0 + hi;
  }

  /**
   * No two steps alike: each step's time and length and width vary a little, seeded per character (stride time about
   * 1.5%, length 2.5%, width 5%), with a small fixed left-right difference (1.5%). Feet still stay where they land.
   */
  private jit(k: number, n: number) {
    return 2 * rand(k * 7 + n, (this.env.seed ?? 1) + 101) - 1;
  }
  private jitT(k: number) {
    return k < 1 ? 1 : 1 + 0.015 * this.jit(k, 1) + (k % 2 === 0 ? 0.008 : -0.008);
  }

  private sideOf(k: number): Side {
    return k % 2 === 0 ? this.A : this.A === 'L' ? 'R' : 'L';
  }

  /** Step k: where that foot lands, how long it stays (sigma, in steps) and how it rolls. Steps 0 and -1 are the start. */
  step(k: number): Step {
    const c = this.steps.get(k);
    if (c) return c;
    const side = this.sideOf(k), sg = side === 'L' ? 1 : -1;
    const t = this.down(k);
    const pr = this.prof(t), g = this.par(pr, side);
    const len = pr.v / pr.cad;
    const duty = len > 1e-4 ? clamp(g.dc / (2 * len), 0.2, 0.75) : 0.75;
    let p: V2;
    if (k <= 0) p = k === 0 ? this.feet0.A : this.feet0.B;
    else if (this.K !== undefined && k >= this.K) {
      // The stopping step and the one that comes up beside it: feet under the hips, standing width.
      const f = this.prof(this.tK1).f;
      p = add2(this.Wend, toWorld([sg > 0 ? 0.05 : -0.06, 0.27 * sg], f));
    } else {
      const ahead = g.ahead * 2 * duty * len, a = k % 2 === 0 ? 0.012 : -0.012;
      const dl = len * (0.025 * this.jit(k, 2) + a), dw = g.width * 0.05 * this.jit(k, 3);
      p = add2(this.W(t), toWorld([ahead + dl, (g.width + dw) * sg], pr.f));
    }
    // A low mood lands flatter and pushes off less.
    const lift = this.mood(t).lift;
    const s: Step = {p, side, sigma: 2 * duty, land: g.land * lift, flat: g.flat, toeOff: g.toeOff * lift};
    this.steps.set(k, s);
    return s;
  }

  /** Touchdown and lift-off times of step k. */
  private down(k: number) {
    return k <= 0 ? this.t0 : this.K !== undefined && k === this.K + 1 ? this.tK1 : this.timeOf(k);
  }
  private lift(k: number) {
    const K = this.K;
    if (K !== undefined && k >= K) return Infinity;
    const c = this.lifts.get(k);
    if (c !== undefined) return c;
    let t = this.timeOf(k === -1 ? 0.25 : k + this.step(k).sigma);
    // While speeding up the hips outrun the stance planned at touchdown: lift once they are a full contact past it.
    const st = this.step(k), lo = this.down(k);
    const past = (x: number) => {
      const pr = this.prof(x), g = this.par(pr, st.side), d = dirOf(pr.h), W = this.W(x);
      return (W[0] - st.p[0]) * d[0] + (W[1] - st.p[1]) * d[1] - (1 - g.ahead) * g.dc;
    };
    if (past(t) > 0) {
      let a = lo, b = t;
      for (let i = 0; i < 30; i++) {
        const m = (a + b) / 2;
        if (past(m) > 0) b = m;
        else a = m;
      }
      t = b;
    }
    // A walk always has both feet down for a moment: never lift before the other foot lands.
    if (this.prof(lo).k < 0.5) t = Math.max(t, this.down(k + 1) + 1);
    if (K !== undefined && k === K - 1) t = Math.min(t, this.tK + 0.15 * this.Pk);
    this.lifts.set(k, t);
    return t;
  }

  /** A foot at time t: its sole target (character space, at facing f), its pitch, and whether it is down. */
  private foot(par: 0 | 1, t: number, f: number, shift: V2, pr: Prof) {
    const b = this.env.body, K = this.K, ph = this.phase(t);
    let k = par + 2 * Math.floor((ph - par) / 2);
    if (K !== undefined) {
      if (k > K + 1) k -= 2 * Math.ceil((k - K - 1) / 2);
      if ((K + 1 - par) % 2 === 0) k = t >= this.tK1 ? K + 1 : Math.min(k, K - 1);
    }
    const st = this.step(k), side = st.side;
    const local = (w: V2, y: number): V3 => {
      const l = toLocal(sub2(w, shift), f);
      return [l[0], y, l[1]];
    };
    const tl = this.lift(k), td = this.down(k);
    if (t < tl) {
      let p: number;
      if (k <= 0) p = kf((t - td) / Math.max(1, tl - td), [[0, 0], [0.5, 0], [1, st.toeOff, ease.in]]);
      else if (tl === Infinity) p = kf(t - td, [[0, st.land], [5, 0]]);
      else p = kf((t - td) / (tl - td), [[0, st.land], [0.14, st.flat, ease.out], [0.52, st.flat], [1, st.toeOff, ease.in]]);
      // A planted foot turning with the body (a spin, a turn into a stop or a start) pivots on its ball, which stays
      // where it came down; the heel swings round it.
      const fl = Number.isFinite(td) && td > this.t0 ? this.prof(td).f : this.f0, sg = side === 'L' ? 1 : -1;
      const o: V2 = [0.75 * b.foot * Math.cos(Math.PI / 18), sg * 0.75 * b.foot * Math.sin(Math.PI / 18)];
      const sole = local(add2(st.p, sub2(toWorld(o, fl), toWorld(o, f))), 0);
      // Up on the ball while it turns, the faster the higher.
      const spin = Math.abs(((((this.prof(t + 1).f - this.prof(t - 1).f) % 360) + 540) % 360) - 180) / 2;
      p = Math.max(p, Math.min(30, 4 * Math.max(0, spin - 6)));
      return {to: pivot(b, sole, p, side), pitch: p, sole, down: true, u: tl === Infinity ? 0.5 : clamp((t - td) / (tl - td))};
    }
    // Swinging from this step's spot to the next one of the same foot, on a path drawn relative to the hips.
    const n = K !== undefined && k === K - 1 ? K + 1 : k + 2;
    const nx = this.step(n), tT = this.down(n), Tsw = Math.max(1, tT - tl), u = (t - tl) / Tsw;
    const r0 = toLocal(sub2(st.p, this.W(tl)), this.prof(tl).f), r1 = toLocal(sub2(nx.p, this.W(tT)), this.prof(tT).f);
    const g = this.par(pr, side), kk = pr.k;
    const last = K !== undefined && n === K + 1 ? 0.35 : 1;
    const e = clamp(pr.m * 1.3) * last;
    // Walk: the foot travels slow-fast-slow over the ground (eased in world space), reaches a touch past its spot and is
    // brought back onto it. Run: a path relative to the hips, the heel recovering up behind.
    const Pw = add2(lerp2(st.p, nx.p, ease.sine(u)), toWorld([g.reach * e * 12.2 * u ** 4 * (1 - u), 0], pr.f));
    const xWalk = toLocal(sub2(Pw, this.W(t)), pr.f)[0];
    const xRun = curve(u, [
      [0, r0[0]],
      [0.3, lerp(lerp(r0[0], r1[0], 0.22), r0[0] * 0.62, kk * last)],
      [0.6, lerp(lerp(r0[0], r1[0], 0.62), 0.15 * r1[0] + 0.05, kk * last)],
      [0.84, r1[0] + g.reach * e],
      [1, r1[0]],
    ], (-this.prof(tl).v / 30) * Tsw, (-this.prof(tT).v / 30) * Tsw * lerp(1, 1.1, kk));
    const x = lerp(xWalk, xRun, kk);
    const lift = Math.max(0.35, this.mood(t).lift);
    const y = lift * Math.max(0, curve(u, [[0, 0], [0.3, g.kick * e], [0.6, g.knee * e], [0.84, lerp(0.04, 0.22 * g.knee, kk) * e], [1, 0]]));
    const p = curve(u, [[0, st.toeOff], [0.3, st.toeOff + g.hang * last * lift], [0.6, lerp(-4, 15, kk) * last], [0.84, nx.land - lerp(2, 4, kk)], [1, nx.land]]);
    // In a run the recovering shin swings a little outward, so seen from the front the leg does not end in a stub.
    const z = lerp(r0[1], r1[1], ease.sine(u)) + (side === 'L' ? 1 : -1) * 0.09 * this.L * kk * e * Math.sin(Math.PI * u);
    const W = this.W(t), sole = local(add2(W, toWorld([x, z], pr.f)), y);
    return {to: pivot(b, sole, p, side), pitch: p, sole, down: false, u, next: pivot(b, local(nx.p, 0), nx.land, side)};
  }

  get end() {
    return this.K === undefined ? Infinity : this.tK1 + 3;
  }

  get hand() {
    return this.K === undefined ? Infinity : this.tK1 - 1;
  }

  /** The start clip's length in frames: its `dur`, else the built-in (walk 17, run 21). Read here for the clip and for the beats. */
  private get startLen() {
    return valuesOf(this.beats.start)?.dur ?? (this.segs[0].kind ? 21 : 17);
  }

  /** The first frame of each beat: start, stride (after the start clip), stop (Infinity while still going). */
  get beatFrames() {
    return {start: this.t0, stride: this.t0 + this.startLen, stop: this.ts ?? Infinity};
  }

  private mood(t: number): Mood {
    return this.env.mood ? this.env.mood(t) : MOODS.neutral;
  }

  /** A gait-world ground point (heads, scene right / toward the viewer) in the scene ground's coordinates: [x, z]. */
  private sceneXZ(w: V2): V2 {
    const pl = this.env.place, cam = pl.cam;
    return cam ? [cam.at[0] + w[0] * cam.mph, cam.at[1] - w[1] * cam.mph] : [pl.x + w[0] * pl.scale, 0];
  }

  private checked?: {t: number; k: number};

  /**
   * With a scene ground: a walk or run stays on the one level it starts on. The hips' path and every foot's landing up
   * to frame `tEnd` are checked; a height change (an edge, a stair, a slope) throws with the frame, the spot and the fix.
   */
  private checkLevel(tEnd: number) {
    const G = this.env.place.ground;
    if (!G || G.empty) return;
    const c = (this.checked ??= {t: this.t0, k: -1});
    const hAt = (w: V2) => { const p = this.sceneXZ(w); return G.heightAt(p[0], p[1]); };
    const ref = hAt(this.W0), name = this.segs[0].kind === 1 ? 'run' : 'walk', cam = !!this.env.place.cam, u = cam ? 'm' : 'px';
    const n = (v: number) => +v.toFixed(2);
    const fail = (a: V2, b: V2, t: number, what: string): never => {
      const pa = this.sceneXZ(a), pb = this.sceneXZ(b), es = G.edges(pa, pb);
      const spot = (p: V2) => `x ${n(p[0])}${cam ? `, z ${n(p[1])}` : ''}`;
      if (es.length) {
        const e = es[0];
        throw new Error(
          `${name}() at frame ${Math.round(t)}: the ${what} crosses a height change at ${spot([e.x, e.z])}, where the ground goes from ${n(e.from)} to ${n(e.to)} ${u}. ` +
          `A ${name} stays on one level (it starts at ${n(ref)} ${u}). Fix: ${name} to the edge, then use step() or jump() to change level, and ${name} on from there.`);
      }
      throw new Error(
        `${name}() at frame ${Math.round(t)}: the ${what} goes onto a slope near ${spot(pb)} (ground ${n(hAt(b))} ${u}, starting level ${n(ref)} ${u}). ` +
        `Walking and running up and down slopes and stairs is not built yet. Fix: keep the ${name} on one flat level, and cross to another with step() or jump().`);
    };
    // The hips, every frame.
    let prev = this.W(c.t);
    for (let t = Math.floor(c.t) + 1; t <= tEnd; t++) {
      const w = this.W(t);
      if (Math.abs(hAt(w) - ref) > 1e-6) fail(prev, w, t, 'path');
      prev = w;
    }
    c.t = Math.max(c.t, Math.floor(tEnd));
    // Each foot, where it lands.
    for (; this.down(c.k) <= tEnd && (this.K === undefined || c.k <= this.K + 1) && c.k < 100000; c.k++) {
      const st = this.step(c.k), t = this.down(c.k);
      if (Math.abs(hAt(st.p) - ref) > 1e-6) fail(this.W(Math.max(t, this.t0)), st.p, t, `${st.side === 'L' ? 'left' : 'right'} foot's landing`);
    }
  }

  out(t: number): BodyOut {
    if (this.env.place.ground) this.checkLevel(this.ts !== undefined ? this.ts + this.Td + 1 : t + 12);
    const md = this.mood(t), seed = this.env.seed ?? 1;
    const t0 = this.t0, pr = this.prof(t), g = this.par(pr), f = pr.f, K = this.K;
    const shift: V2 = this.travel ? [0, 0] : sub2(this.W(t), this.W0);
    const ph = this.phase(t), kk = pr.k;
    const acc = ((this.prof(t + 0.5).v - this.prof(t - 0.5).v) * 30) * (t - 0.5 >= t0 ? 1 : 0);
    const eng = ease.sine(clamp((t - t0) / lerp(18, 24, this.prof(t).k)));
    const amp = clamp(pr.m + Math.max(0, acc) / 60, 0, 1.2) * eng; // the start clip does the first push
    const dA = this.A === 'L' ? 1 : -1;

    // Feet.
    const fA = this.foot(0, t, f, shift, pr), fB = this.foot(1, t, f, shift, pr);
    const [fL, fR] = this.A === 'L' ? [fA, fB] : [fB, fA];

    // Hips: over the ground track; bounce (down at mid-stance, up in flight for a run; up mid-stance for a walk).
    const psi = ph - Math.floor(ph), sig = clamp(this.step(Math.floor(ph)).sigma, 0.2, 1.5), sr = Math.min(sig, 0.95);
    const cp = psi < sr ? Math.sin((Math.PI * psi) / sr) : 0;
    // Run: lowest at mid-stance; the push straightens the leg and lifts the hips into toe-off, then a flight arc
    // back down to the next landing. The knee never locks and is still bent at toe-off.
    const P = 0.12 * this.L, xs = psi / sr, xf = (psi - sr) / (1 - sr);
    const yRun = g.drop + (psi < sr ? -g.dip * cp + P * xs * xs * xs : lerp(P, 0, xf) + g.rise * Math.sin(Math.PI * xf));
    const yWalk = g.drop + g.dip * Math.cos(2 * Math.PI * (psi - sig / 2));
    const hl = toLocal(sub2(this.W(t), shift), f);
    const c = Math.cos(Math.PI * ph);
    // Side to side: farthest over the planted foot just after the passing position.
    const hz = hl[1] + g.sway * amp * dA * Math.cos(Math.PI * (ph - 0.58));
    // Forward: not at a constant speed. A walk is slowest at the top of the vault (mid-stance) and fastest through
    // double support; a run slows a little through stance and gains in flight. Only the hips move; the feet stay put.
    const len = pr.v / Math.max(1e-6, pr.cad), u0 = lerp(0.1, sr / 2 + 0.5, kk);
    const hx = hl[0] + ((lerp(0.12, 0.05, kk) * amp * len) / (2 * Math.PI)) * Math.sin(2 * Math.PI * (psi - u0));
    // Walk height from the planted legs: each one holds the hips at the height its knee allows at that point of
    // stance (nearly straight at heel strike, giving 15-18 degrees as it takes the weight, straight again over the
    // foot; a trailing foot only limits the reach). The lower one wins, smoothly. The hips vault over a stiff leg and
    // drop into the next.
    const b = this.env.body, l1 = b.thigh, l2 = b.shin, SH = standHeight(b);
    const reachY = (ft: {to: V3; down: boolean; u: number; next?: V3}, side: Side) => {
      const to = ft.down || !ft.next ? ft.to : ft.next;
      const kap = ((ft.down ? kf(ft.u, [[0, 6], [0.2, 18], [0.45, 7], [0.62, 6], [1, 6]]) : 4) * Math.PI) / 180;
      const d = Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(kap));
      // The hip joint, turned with the pelvis.
      const sg = side === 'L' ? 1 : -1, yw = (-g.hipYaw * amp * c * dA * Math.PI) / 180;
      const dx = to[0] - (hx - sg * b.hipW * Math.sin(yw)), dz = to[2] - (hz + sg * b.hipW * Math.cos(yw));
      return to[1] + b.ankle + Math.sqrt(Math.max(0, d * d - dx * dx - dz * dz)) - SH;
    };
    // A foot about to land counts too, more as it comes down, so the hips are already low enough for it to reach its
    // spot (the drop into the next step starts just before the heel strikes).
    const wW = eng * clamp(pr.m * 2);
    const ys = ([[fL, 'L'], [fR, 'R']] as const)
      .filter(([ft]) => ft.down || ft.u > 0.6)
      .map(([ft, sd]) => reachY(ft, sd) + (ft.down ? 0 : 0.3 * (1 - ease.inOut(clamp((ft.u - 0.6) / 0.35)))));
    const kS = 0.012, hLeg = ys.length ? -kS * Math.log(ys.reduce((a2, y) => a2 + Math.exp(-y / kS), 0)) : STAND_Y + g.drop;
    const hyWalk = lerp(STAND_Y + yWalk * Math.sqrt(pr.m), hLeg + g.drop, wW);
    // Never higher than the planted legs reach (starting, slowing, changing gait).
    const hy0 = lerp(hyWalk, STAND_Y + yRun * Math.sqrt(pr.m), kk);
    // (A run's legs are already bent enough; its landings are reached by the flight arc.)
    const hy = ys.length ? lerp(-kS * Math.log(Math.exp(-hy0 / kS) + Math.exp(-hLeg / kS)), hy0, kk) : hy0;

    // Upper body: lean with speed and with acceleration, arms against the legs, shoulders against the hips.
    const lean = g.lean * Math.min(1, pr.m * 1.5) + clamp(acc * 0.8, -14, 16) * eng;
    // The mood's arm swing is for walks; a run pumps the arms whatever the mood.
    const swing = lerp(md.swing, Math.min(1, md.swing), kk);
    // The chest turns against the pelvis, but short of exact opposition, and nearly with it when slow: about 20
    // degrees apart below 0.8 m/s, 140-150 at a brisk walk (a leg of about 0.9 m) or a run.
    const vm = (pr.v / SH) * 0.91, D = lerp(clamp(20 + (vm - 0.6) * 240, 20, 150), 150, kk);
    const shoulders = g.twist * amp * Math.cos(Math.PI * ph - ((180 - D) * Math.PI) / 180) * dA * Math.sqrt(swing), hips = -g.hipYaw * amp * c * dA;
    // Arms from the shoulders' swing: the elbow closes going forward and opens going back; the wrist trails. Each
    // character's two arms differ a little (seeded): one swings wider, one hangs more bent.
    const armFwd = (s: Side, lag = 0) => (s === this.A ? -1 : 1) * Math.cos(Math.PI * (ph - 0.12 - lag));
    const asym = (s: Side) => 1 + 0.14 * (rand(s === 'L' ? 3 : 4, seed) - 0.5) * 2;
    const arm = (s: Side): LimbAngles => {
      const a = this.par(pr, s);
      return {
        up: lerp(REST_ARM.up, a.armUp, eng) + a.arm * amp * swing * asym(s) * armFwd(s),
        bend: lerp(REST_ARM.bend, a.elbow, eng) * (2 - asym(s)) + a.elbowSwing * amp * swing * Math.max(-0.4, armFwd(s, 0.08)),
        out: lerp(REST_ARM.out ?? 8, a.armOut, eng) + 2 * (asym(s) - 1) * 10,
        turn: 12 * kk * amp * Math.max(0, armFwd(s)),
      };
    };
    const flop = (s: Side) => 8 - lerp(16 * swing, 14, kk) * amp * Math.sin(Math.PI * (ph - lerp(0.42, 0.3, kk))) * (s === this.A ? -1 : 1);
    // Side to side: the pelvis drops on the swinging side, the shoulders tilt against it, the head stays level and
    // settles a moment after each footfall.
    const hipRoll = -g.hipRoll * amp * Math.sin(Math.PI * ph) * dA;
    const chestRoll = -0.75 * hipRoll * (1 - 0.5 * kk);
    const nod = (1 - kk) * amp * 1.6 * Math.sin(2 * Math.PI * (psi - sig / 2 - 0.12));
    const hand = kk > 0.5 ? 'fist' : 'relaxed';
    const comp = 0.4 * kk * cp * amp; // a little give in the trunk at mid-stance (more would bob the head)
    // Turning, the head goes first, then the chest, and the hips follow: each looks a few frames ahead along the turn.
    const ahead = (d: number) => ((((this.prof(t + d).f - f) % 360) + 540) % 360) - 180;
    const chestLead = clamp(0.45 * ahead(3), -30, 30), headLead = clamp(0.8 * ahead(6), -60, 60) - chestLead;
    let pose: Pose = basePose({
      facing: f,
      root: [hx, hy - this.env.body.hipW * Math.sin((Math.abs(hipRoll) * Math.PI) / 180), hz],
      pelvis: 2 + 0.55 * lean + 3 * comp,
      spine: 0.3 * lean + 2 * comp,
      chest: -1 + 0.15 * lean + 2 * kk * eng + 1.2 * (1 - kk) * amp * Math.cos(2 * Math.PI * (psi - sig / 2)),
      twist: shoulders - hips + TS * chestLead,
      hipYaw: hips,
      hipRoll,
      chestRoll,
      neck: 1 - 0.55 * lean,
      head: {yaw: -shoulders * lerp(0.4, 0.8, kk) + TS * headLead, pitch: -0.3 * lean + nod, roll: -0.6 * chestRoll},
      armL: arm('L'),
      armR: arm('R'),
      legL: {to: fL.to},
      legR: {to: fR.to},
      footL: fL.pitch,
      footR: fR.pitch,
      handL: {pose: hand, wrist: flop('L')},
      handR: {pose: hand, wrist: flop('R')},
    });
    let breath = lerp(1, 0.4, eng), sway = 1 - eng, lag = lerp(1, g.lag, eng);

    // Stopping: settle into standing over the last two steps; the body carries on a little and comes back.
    if (K !== undefined) {
      const w = ease.inOut(clamp((t - (this.tK - 0.3 * this.Pk)) / (this.tK1 - this.tK + 0.3 * this.Pk + 14)));
      const end = toLocal(sub2(this.Wend, shift), f);
      const S = standing(f, end[0], end[1], {L: fL.sole, R: fR.sole});
      pose = mixPose(pose, S, w);
      // The stop clips: a walk carries on a little over the planted feet and comes back; a run braces back as it
      // slows, then pitches forward over the feet and settles.
      const v = this.vStop / this.L, kS = this.prof(this.ts!).k, wk = 1 + 0.5 * this.wt, sv = valuesOf(this.beats.stop);
      // A value the agent sets replaces that field of the one clip that applies (the others give nothing there).
      const main = this.brake ? 2 : kS >= 0.5 ? 1 : 0;
      pose = onPose(pose, join(WALK_STOP, t - this.tK, (v / 2.2) * (1 - kS) * wk, sv, main === 0), this.A);
      pose = onPose(pose, join(runStop(this.Td, this.tK - this.ts!), t - this.ts!, (v / 7) * kS * wk, sv, main === 1), this.A);
      if (this.brake) pose = onPose(pose, join(BRAKE, t - this.ts!, wk, sv, true), this.A);
      pose = {
        ...pose,
        legL: {to: fL.to},
        legR: {to: fR.to},
        footL: fL.pitch,
        footR: fR.pitch,
      };
      breath = lerp(breath, 1, w);
      sway = lerp(sway, 1, w);
      lag = lerp(lag, 1, w);
    }

    // The start clips (both feet still down for the first frames): a walk sinks a touch and leans into the first
    // step; a run sinks, leans in, cocks the arms and pushes up long.
    const k0 = this.segs[0].kind, wk0 = 1 + 0.5 * this.wt + 0.3 * this.en;
    const sv = valuesOf(this.beats.start);
    if (t - t0 < (sv?.dur ? Math.max(20, sv.dur + 3) : 20)) {
      pose = onPose(pose, join(WALK_START, t - t0, (1 - k0) * wk0, sv, k0 === 0), this.A);
      pose = onPose(pose, join(RUN_START, t - t0, k0 * wk0 * clamp(this.segs[0].s), sv, k0 !== 0), this.A);
    }

    // Out of whatever the body was doing (standing, rising from a seat): blend from it over the first frames, the
    // feet already on the plan.
    const w0 = ease.sine(clamp((t - t0) / 8));
    if (w0 < 1) {
      const m = refacePose(mixPose(this.B0.pose, pose, w0), pose.facing);
      pose = {...m, legL: pose.legL, legR: pose.legR, footL: pose.footL, footR: pose.footR};
    }

    // The agent's functions have the last word on the pose: the cycle's, then the start's and the stop's over their stretch.
    const over = (fn: BeatFn | undefined, t1: number, dur: number) => {
      if (fn && t >= t1 && t <= t1 + dur) pose = {...pose, ...fn(pose, t - t1, t, {dur, u: clamp((t - t1) / dur)})};
    };
    const sfn = this.beats.stride;
    if (sfn && t >= sfn.at) {
      const frac = (x: number) => x - Math.floor(x), pA = frac(ph / 2), pB = frac((ph - 1) / 2);
      const [L, R] = this.A === 'L' ? [pA, pB] : [pB, pA];
      pose = {...pose, ...sfn.fn(pose, t - t0, t, {dur: 60 / pr.cad, u: L, L, R})};
    }
    over(fnOf(this.beats.start), t0, this.startLen);
    if (this.ts !== undefined) {
      const sp = valuesOf(this.beats.stop), kS = this.prof(this.ts).k, d = sp?.dur;
      const end = Math.max(kS < 1 ? this.tK + (d ?? 27) : 0, kS > 0 ? this.ts + (d ?? this.tK - this.ts + 22) : 0, this.brake ? this.ts + (d ?? 24) : 0);
      over(fnOf(this.beats.stop), this.ts, end - this.ts);
    }

    const contacts: Contact[] = [
      {name: 'footL', at: fL.sole, press: fL.down ? 1 : 0},
      {name: 'footR', at: fR.sole, press: fR.down ? 1 : 0},
    ];
    // A gait has its own starts and stops: no automatic anticipation or settle on top.
    return {pose, contacts, breath, sway, lag, an: 0, se: 0, gait: 1};
  }
}

/** An agent's values (none for a bare function) and its function. */
const valuesOf = (v: JoinValues | BeatFn | undefined) => (typeof v === 'function' ? undefined : v);
const fnOf = (v: JoinValues | BeatFn | undefined) => (typeof v === 'function' ? v : v?.pose);

/** A clip with the agent's values on its keys and its length: the clip, and the fields they set. */
const tune = (c: Clip, v: JoinValues) => {
  const sc = v.dur ? v.dur / c.keys[c.keys.length - 1].t : 1, keys = c.keys.map((k) => ({...k, t: k.t * sc})), set: ClipField[] = [];
  for (const [n, fd] of Object.entries(JOIN_FIELDS) as [keyof typeof JOIN_FIELDS, ClipField][]) {
    const x = v[n], xs = typeof x === 'number' ? [x] : x ?? [];
    // Only the keys between the first and the last (those are zero) can be set.
    xs.forEach((y, i) => {
      if (y === undefined) return;
      if (i < keys.length - 2) keys[1 + i][fd] = y;
      if (!set.includes(fd)) set.push(fd);
    });
  }
  return {clip: {...c, keys}, set};
};
/** A clip's offsets t frames in, times k; with the agent's values: its length, and the fields it sets absolute (main) or left to the clip that is main. */
const join = (c: Clip, t: number, k: number, v: JoinValues | undefined, main: boolean): ClipOut => {
  if (!v) return playClip(c, t, k);
  const {clip, set} = tune(c, v), o = playClip(clip, t, k), abs = main ? playClip(clip, t, 1) : {};
  for (const fd of set) abs[fd] === undefined ? delete o[fd] : (o[fd] = abs[fd]);
  return o;
};

// ---- The join clips (offsets on the gait; t in frames; arm = the side whose foot steps first) ----

const WALK_START: Clip = {
  keys: [{t: 0}, {t: 4, y: -0.02, lean: 2.5, arm: -5, armB: 4, flat: true}, {t: 9, y: 0.004, lean: 1.5}, {t: 17}],
  lag: {arm: 2, armB: 2},
};
/** The frames after the call where the start clip's settable keys fall (with the clip's `dur` if the agent gave one), for checking the start. */
export const startKeyTimes = (run: boolean, dur?: number) => {
  const ks = (run ? RUN_START : WALK_START).keys, sc = dur ? dur / ks[ks.length - 1].t : 1;
  return ks.slice(1, -1).map((k) => k.t * sc);
};
const RUN_START: Clip = {
  keys: [
    {t: 0},
    {t: 6, y: -0.18, lean: 10, bend: 4, head: -5, arm: -26, elbow: 40, armB: 24, elbowB: 35, squash: 0.07, flat: true},
    {t: 11, y: 0.03, lean: 7, squash: -0.06, stretch: 0.07, arm: -10, armB: 8, elbow: 18, elbowB: 18},
    {t: 21},
  ],
  lag: {head: 1, arm: 1, armB: 1},
};
const WALK_STOP: Clip = {
  keys: [{t: 0}, {t: 6, x: 0.044, lean: 4.4, y: -0.026}, {t: 16, x: -0.013, lean: -1.3, y: 0.004}, {t: 27}],
  lag: {lean: 1},
};
/** Pulling up short: the body checks back over the braking foot, the arms come up, then it all settles. */
const BRAKE: Clip = {
  keys: [{t: 0}, {t: 5, y: -0.05, lean: -7, bend: -3, head: 4, arm: 16, armB: 12, elbow: 20, elbowB: 25}, {t: 13, y: -0.02, lean: 2}, {t: 24}],
  lag: {head: 2, arm: 2, armB: 3},
};
/** Brace from the start of the stop (frame 0) to the last plant (K), pitch forward over the feet, settle. */
const runStop = (Td: number, K: number): Clip => ({
  keys: [
    {t: 0},
    {t: 0.4 * Td, y: -0.12, lean: -7, bend: -4, head: 4, arm: 26, armB: 26, elbow: -18, elbowB: -18, squash: 0.03},
    {t: K, y: -0.18, lean: 16, bend: 8, head: -4, arm: 14, armB: 14, squash: 0.06},
    {t: K + 10, y: 0.01, lean: -2.5},
    {t: K + 22},
  ],
  lag: {head: 2, arm: 2, armB: 3},
});

/** The gait tables and the join clips, for the beat list (src/motion/beats.ts), which prints their built-in values. */
export const GAIT_TABLES = {walk: WALK, run: RUN};
export const JOIN_CLIPS = {walkStart: WALK_START, runStart: RUN_START, walkStop: WALK_STOP, runStop: runStop(1, 1), brake: BRAKE};
