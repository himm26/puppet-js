// The beat list: for each built-in move its beats, in order, and every value a beat takes (GLOSSARY: Beat). Each entry
// describes itself (what it does, units, range, an example, its built-in value), so one left out does not type check:
// every value record below is keyed by the move's own value names. Errors for names and ranges, and the Beats section of
// docs/for-agents.md, come from here. Adding a value is one entry in its record; adding a beat is one entry in its move.

import {JUMP_BEATS, builtIn, Y_AIR, JumpKey, Arm} from './actions/jump';
import {STEP_BEATS, builtIn as stepBuiltIn, StepKey} from './actions/step';
import {STRIDE_FIELDS, JoinValues, Stride, GAIT_TABLES, JOIN_CLIPS, JOIN_FIELDS} from './gait';
import type {Pose} from '../body/pose';
import {checkName, outOfRange, unknownName} from './names';
import {PICK_VALUES, PICK_DEFAULTS, PICK_BEATS} from './actions/pick';
import {TOUCH_VALUES, TOUCH_BEATS, touchBuiltIn} from './actions/touch';

/** What every value tells an agent about itself. All of it is required. */
export type ValueInfo = {
  /** What it does, in plain words. */
  description: string;
  /** Units, in plain words. */
  units: string;
  /** The allowed numbers [lo, hi], or the allowed names. */
  range: readonly [number, number] | readonly string[];
  /** A value that works (the numbers test builds a call from it and runs it). */
  example: number | string | {L: number; R: number} | number[];
  /** Takes {L, R} for one value per side. */
  sided?: boolean;
  /** Takes a list of numbers, one per key of the clip. */
  list?: boolean;
};
/** Values by path: `pelvis`, `armL.up`, `peak.tuck`. */
export type Values = Record<string, ValueInfo>;

export type BeatInfo = {
  /** What the body does in this beat. */
  description: string;
  /** How long it lasts, and what changes that. */
  length: string;
  /** Every value it takes. */
  values: Values;
  /** The built-in values to print: one column each, and the value at a path in a column ('' = none). */
  columns: string[];
  builtIn: (path: string, column: string) => string;
};
export type MoveBeats = {
  /** The calls that take these beats. */
  calls: ('jump' | 'step' | 'walk' | 'run' | 'pickUp' | 'putDown' | 'press' | 'write' | 'unlock')[];
  /** Other options the calls take (not beats). */
  options: string[];
  /** The beats in order; each is an option of the call. */
  beats: Record<string, BeatInfo>;
};

const num = (n: number) => String(Math.round(n * 1000) / 1000);

// ---- Jump ----

type JumpName = Exclude<keyof JumpKey, 'armL' | 'armR'> | `${'armL' | 'armR'}.${keyof Arm}` | 'dur';
type PeakName = Exclude<JumpName, 'root' | 'shift' | 'dur'> | 'tuck';
const armInfo = (s: 'left' | 'right'): Record<keyof Arm, ValueInfo> => ({
  up: {description: `The ${s} arm raised at the shoulder (0 hangs, 90 straight out forward, 180 straight up).`, units: 'degrees', range: [-30, 180], example: 120},
  bend: {description: `The ${s} elbow bend.`, units: 'degrees', range: [0, 150], example: 30},
  out: {description: `The ${s} arm held out from the body.`, units: 'degrees', range: [-30, 90], example: 20},
});
const JUMP_VALUES: Record<JumpName, ValueInfo> = {
  root: {description: 'Hip height (0 = standing tall, below 0 = crouched).', units: 'head heights', range: [-1.5, 1], example: -0.9},
  shift: {description: 'Hips forward of where he stood (the crouch and push keep him over the take-off spot; the later beats over the landing spot).', units: 'head heights', range: [-0.5, 0.5], example: 0.05},
  pelvis: {description: 'Hips tipped forward.', units: 'degrees', range: [-45, 90], example: 45},
  spine: {description: 'Lower back bent forward.', units: 'degrees', range: [-45, 60], example: 20},
  chest: {description: 'Upper back bent forward.', units: 'degrees', range: [-45, 45], example: 8},
  neck: {description: 'Neck bent forward (+ chin down).', units: 'degrees', range: [-60, 60], example: -20},
  head: {description: 'Head pitch (+ chin down).', units: 'degrees', range: [-60, 60], example: -5},
  'armL.up': armInfo('left').up, 'armL.bend': armInfo('left').bend, 'armL.out': armInfo('left').out,
  'armR.up': armInfo('right').up, 'armR.bend': armInfo('right').bend, 'armR.out': armInfo('right').out,
  foot: {description: 'Both feet pitched toes down.', units: 'degrees', range: [-30, 80], example: 40},
  squash: {description: 'Whole body squashed (+ wider and shorter, - taller and thinner).', units: 'fraction (0.08 = 8%)', range: [-0.3, 0.3], example: 0.05},
  stretch: {description: 'Torso length (1 = no change, above 1 a tall stretch).', units: 'factor', range: [0.7, 1.4], example: 1.05},
  dur: {description: 'The beat\'s length. Later beats move with it and the jump ends later or sooner.', units: 'frames', range: [1, 120], example: 12},
};
const PEAK_VALUES: Record<PeakName, ValueInfo> = (() => {
  const o: Record<string, ValueInfo> = {tuck: {description: 'How much of the leg is drawn up at the top of the arc.', units: 'share of the leg (0 = hangs straight, 1 = fully drawn up)', range: [0, 1], example: 0.2}};
  for (const [k, v] of Object.entries(JUMP_VALUES)) if (!['root', 'shift', 'dur'].includes(k)) o[k] = {...v, description: 'At the top of the arc: ' + v.description[0].toLowerCase() + v.description.slice(1)};
  return o as Record<PeakName, ValueInfo>;
})();
const peakPaths = (): Values => Object.fromEntries(Object.entries(PEAK_VALUES).map(([k, v]) => ['peak.' + k, v]));

/** The built-in keys, read from the code that builds them. The recover's pelvis, spine, chest and neck are the standing pose (NaN here). */
const KEYS = builtIn({pelvis: NaN, spine: NaN, chest: NaN, neck: NaN} as Pose, Y_AIR);
const jumpCell = (beat: 'crouch' | 'push' | 'peak' | 'air' | 'land' | 'recover', path: string): string => {
  if (path === 'peak.tuck') return num(KEYS.tuck);
  const [a, b] = path.replace(/^peak\./, '').split('.') as [keyof JumpKey, keyof Arm | undefined];
  const k = KEYS[beat], v = b ? (k[a] as Arm)[b] : (k[a] as number);
  return Number.isNaN(v) ? 'his standing pose' : num(v);
};
const jumpBeat = (beat: (typeof JUMP_BEATS)[number], description: string, length: string, extra: Values = {}): BeatInfo => ({
  description, length, values: {...JUMP_VALUES, ...extra}, columns: [beat],
  builtIn: (path) => (path === 'dur' ? length : jumpCell(path.startsWith('peak.') ? 'peak' : beat, path)),
});
// One entry per beat of the jump (a beat added to JUMP_BEATS without one fails to type check).
const JUMP_INFO: Record<(typeof JUMP_BEATS)[number], BeatInfo> = {
  crouch: jumpBeat('crouch', 'He sinks and tips forward to load the jump, the arms swinging back and down. Values are the body at the deepest point.', '10 frames (a heavier build: up to 20% more)'),
  push: jumpBeat('push', 'He drives off, rising onto his toes with the arms flung up and the body stretched. Values are the body as the feet leave the ground.', '4 frames'),
  air: jumpBeat('air', 'Flight: up along an arc and down, the legs drawn up and let down again, the arms coming down from the top. Values are the body as the feet meet the ground; `peak` holds the body at the top of the arc.', '9 + 7 x sqrt(height) frames (about 16 at the default height); a `dur` keeps the height and fits the arc to it', peakPaths()),
  land: jumpBeat('land', 'The feet meet the ground and he squashes down, the arms coming down and out. Values are the body at the deepest squash. The table shows the built-in landing at the same height; on a scene ground a drop deepens it by an amount that grows with the drop (a smooth curve over 0 to about 1.5 m, the full landing at 1.5 m): the hips sink up to 0.5 head heights lower (root -1.18), the pelvis tips up to 6 degrees more, the spine 6 and the chest 2, the head comes up (neck -34), the squash rises to 0.16, the length grows to 10 frames and the arms come forward and straighter (armL.up 62, bend 33). Past about hip height of drop (the left hand from 0.7 m, fully down by 1 m) it reaches to the ground in front of him, and the right hand too from 1.2 m (fully down by 1.5 m), until the recover. Any value you give here replaces the drop\'s; an arm you give stays yours (no hand to the ground).', '4 frames at the same height; up to 10 for a drop (about 5 at 0.5 m, 8 at 1 m, 10 at 1.5 m)'),
  recover: jumpBeat('recover', 'He rises back to standing and everything settles. Values are the body at the end.', '18 frames (a heavier build: up to 20% more)'),
};
const JUMP: MoveBeats = {calls: ['jump'], options: ['height', 'forward', 'to', 'dur', 'ease', 'anticipation', 'settle'], beats: JUMP_INFO};

// ---- Step ----

type StepName = Exclude<keyof StepKey, 'armL' | 'armR'> | `${'armL' | 'armR'}.${keyof Arm}` | 'dur' | 'clear' | 'trailClear';
const STEP_VALUES: Record<StepName, ValueInfo> = {
  root: {description: 'Hip height over the ground he stands on (0 = standing tall, below 0 = lower).', units: 'head heights', range: [-1.5, 0.5], example: -0.2},
  shift: {description: 'How far the hips have travelled from where he stood to the spot he steps to (1 = over it).', units: 'share of the way (0 = where he stood, 1 = at the spot)', range: [-0.5, 1.5], example: 0.5},
  side: {description: 'Hips sideways toward the trail foot (+) or the lead foot (-): the weight shift.', units: 'head heights', range: [-0.4, 0.4], example: 0.1},
  pelvis: {...JUMP_VALUES.pelvis, example: 12},
  spine: {...JUMP_VALUES.spine, example: 10},
  chest: {...JUMP_VALUES.chest, example: 5},
  neck: {...JUMP_VALUES.neck, example: 4},
  head: JUMP_VALUES.head,
  'armL.up': JUMP_VALUES['armL.up'], 'armL.bend': JUMP_VALUES['armL.bend'], 'armL.out': JUMP_VALUES['armL.out'],
  'armR.up': JUMP_VALUES['armR.up'], 'armR.bend': JUMP_VALUES['armR.bend'], 'armR.out': JUMP_VALUES['armR.out'],
  foot: {description: 'The lead foot pitched toes down (- toes up).', units: 'degrees', range: [-45, 60], example: -10},
  trailFoot: {description: 'The trail foot pitched toes down (a heel lifting off pushes it up).', units: 'degrees', range: [-45, 80], example: 30},
  clear: {description: 'How high the lead foot goes over the higher of the two grounds at the top of its lift.', units: 'head heights', range: [0, 1.2], example: 0.4},
  trailClear: {description: 'How high the trail foot swings over the straight way from its ground to the new one.', units: 'head heights', range: [0, 1], example: 0.2},
  dur: {description: 'The beat\'s length. Later beats move with it and the step ends later or sooner.', units: 'frames', range: [1, 120], example: 12},
};
const NAN_STAND = {pelvis: NaN, spine: NaN, chest: NaN, neck: NaN} as Pose;
const STEP_KEYS = {R: stepBuiltIn(NAN_STAND, 'R'), L: stepBuiltIn(NAN_STAND, 'L')};
const stepCell = (beat: (typeof STEP_BEATS)[number], path: string): string => {
  if (path === 'clear' || path === 'trailClear') return num(STEP_KEYS.R[path]);
  const [a, c] = path.split('.') as [keyof StepKey, keyof Arm | undefined];
  const at = (side: 'L' | 'R') => (c ? (STEP_KEYS[side][beat][a] as Arm)[c] : (STEP_KEYS[side][beat][a] as number));
  const r = at('R'), l = at('L');
  if (Number.isNaN(r)) return 'his standing pose';
  return r === l ? num(r) : `${num(r)} (lead R), ${num(l)} (lead L)`;
};
const stepBeat = (beat: (typeof STEP_BEATS)[number], description: string, length: string, extra: string[]): BeatInfo => ({
  description, length, columns: [beat],
  values: Object.fromEntries(Object.entries(STEP_VALUES).filter(([k]) => !['clear', 'trailClear'].includes(k) || extra.includes(k))),
  builtIn: (path) => (path === 'dur' ? length : stepCell(beat, path)),
});
const STEP_INFO: Record<(typeof STEP_BEATS)[number], BeatInfo> = {
  lift: stepBeat('lift', 'The weight goes onto the trail foot, the hips lean toward the step, and the lead foot lifts and reaches out over the edge. Values are the body at the top of the lift (`clear` is how high the lead foot is).', '8 frames (a heavier build: up to 15% more)', ['clear']),
  place: stepBeat('place', 'The lead foot is placed on the ground at the spot, the weight comes over it, and the trail foot pushes off its heel and swings up or down after it. Values are the body as the trail foot swings through (`trailClear` is how high it swings).', '10 frames (a heavier build: up to 15% more)', ['trailClear']),
  settle: stepBeat('settle', 'The trail foot lands beside the lead foot and he straightens to standing. Values are the body at the end. A number given as `settle` is the automatic-settle dial every move has; an object or a function is this beat.', '12 frames (a heavier build: up to 15% more)', []),
};
const STEP: MoveBeats = {calls: ['step'], options: ['to', 'lead', 'dur', 'ease'], beats: STEP_INFO};

// ---- Walk and run ----

type StrideName = Exclude<keyof Stride, 'pose'>;
const sv = (description: string, units: string, range: [number, number], example: ValueInfo['example'], sided = false): ValueInfo => ({description, units, range, example, sided});
const HEADS = 'head heights';
const STRIDE_VALUES: Record<StrideName, ValueInfo> = {
  cadence: sv('Steps per second.', 'steps per second', [0.5, 5], 1.4),
  contact: sv('Ground contact length: how far the hips travel over a planted foot.', HEADS, [0.3, 3.5], 1.4, true),
  ahead: sv('Share of the contact in front of the hips at touchdown.', 'share, 0..1', [0, 1], 0.45, true),
  hipDrop: sv('Hip height offset (- lower).', HEADS, [-0.5, 0.3], -0.06),
  dip: sv('How far the hips dip at mid-stance.', HEADS, [0, 0.3], 0.03),
  rise: sv('How far the hips rise in flight (runs).', HEADS, [0, 0.3], 0.02),
  lean: sv('Forward lean of the body.', 'degrees', [-20, 45], 8),
  heelKick: sv('Foot height at the heel kick behind.', HEADS, [0, 2], 0.15, true),
  kneeLift: sv('Foot height at the knee drive.', HEADS, [0, 1.5], 0.05, true),
  reach: sv('How far the foot reaches past its spot before landing.', HEADS, [0, 0.6], 0.03, true),
  footLand: sv('Foot pitch at touchdown (+ toes down).', 'degrees', [-60, 45], -15, true),
  footFlat: sv('Foot pitch at mid-stance.', 'degrees', [-45, 45], 0, true),
  toeOff: sv('Foot pitch at toe-off.', 'degrees', [0, 90], 25, true),
  footHang: sv('Foot pitch trailing in the air.', 'degrees', [-30, 90], 5, true),
  armSwing: sv('Arm swing each way at the shoulder.', 'degrees', [0, 90], 8, true),
  armLift: sv('Arm lift at the shoulder (- hangs back).', 'degrees', [-60, 90], -6, true),
  elbow: sv('Elbow bend.', 'degrees', [0, 150], 30, true),
  elbowSwing: sv('Elbow bend added with the swing.', 'degrees', [0, 60], 10, true),
  armOut: sv('Arm held out from the body.', 'degrees', [-30, 90], 5, true),
  shoulderTwist: sv('Shoulders turning against the hips.', 'degrees', [-45, 45], 3),
  hipYaw: sv('Hips turning with each step.', 'degrees', [-30, 30], 3),
  hipRoll: sv('Hip drop toward the swinging side.', 'degrees', [-20, 20], 4),
  sway: sv('Side-to-side sway of the hips.', HEADS, [0, 0.3], 0.07),
  width: sv('Step width: each foot\'s distance from the line of travel.', HEADS, [0, 0.6], 0.12, true),
  lag: sv('How late the hair and loose parts follow (lower = later).', 'share, 0..1', [0, 1], 0.5),
};

const join = (description: string, units: string, range: [number, number], example: number): ValueInfo =>
  ({description: description, units, range, example, list: true});
const JOIN_VALUES: Record<Exclude<keyof JoinValues, 'pose'>, ValueInfo> = {
  dur: {description: 'The clip\'s length; its keys scale with it.', units: 'frames', range: [4, 120], example: 20},
  hipDrop: join('Hips height offset (- lower).', 'head heights', [-0.6, 0.3], -0.1),
  hipForward: join('Hips forward.', 'head heights', [-0.3, 0.3], 0.05),
  lean: join('Lean from the hips (+ forward).', 'degrees', [-30, 45], 6),
  backBend: join('Round the back (+ rounds it, - arches).', 'degrees', [-30, 30], 4),
  neck: join('Neck pitch (+ chin down).', 'degrees', [-45, 45], 5),
  head: join('Head pitch (+ chin down).', 'degrees', [-45, 45], -4),
  shoulderTwist: join('Shoulder twist (+ to the left).', 'degrees', [-45, 45], 6),
  leadArm: join('Swing at the shoulder of the arm of the foot that steps first (+ forward).', 'degrees', [-90, 90], -10),
  leadElbow: join('Elbow bend added to that arm.', 'degrees', [-90, 120], 20),
  otherArm: join('Swing of the other arm (+ forward).', 'degrees', [-90, 90], 8),
  otherElbow: join('Elbow bend added to the other arm.', 'degrees', [-90, 120], 15),
  squash: join('Whole body squash (+ wider and shorter, - taller and thinner).', 'fraction (0.07 = 7%)', [-0.3, 0.3], 0.05),
  stretch: join('Torso length added (+ longer).', 'fraction (0.07 = 7%)', [-0.3, 0.3], 0.05),
};
const FAVOUR_VALUES: Record<'side' | 'amount', ValueInfo> = {
  side: {description: 'The sore leg.', units: 'a side', range: ['L', 'R'], example: 'L'},
  amount: {description: 'How much shorter its stance is: 0 = none, 1 = the shortest the gait allows (a walk\'s contact 17% shorter, a run\'s 40%).', units: 'share, 0..1', range: [0, 1], example: 0.6},
};

/** The stride values in the three speeds of each table. */
const SPEEDS = GAIT_TABLES.walk.at.map((s) => `walk ${s}`).concat(GAIT_TABLES.run.at.map((s) => `run ${s}`));
const strideCell = (path: string, col: string) => {
  const kind = col.split(' ')[0] as 'walk' | 'run';
  return num(GAIT_TABLES[kind].rows[STRIDE_FIELDS[path as StrideName]][SPEEDS.filter((c) => c.startsWith(kind)).indexOf(col)]);
};
/** A join value in a clip: at its interior keys. */
const clipCell = (cols: Record<string, keyof typeof JOIN_CLIPS>) => (path: string, col: string) => {
  const keys = JOIN_CLIPS[cols[col]].keys;
  if (path === 'dur') return cols[col] === 'runStop' ? '22 after its last plant' : String(keys[keys.length - 1].t);
  const ks = keys.slice(1, -1).map((k) => k[JOIN_FIELDS[path as keyof typeof JOIN_FIELDS]]);
  while (ks.length && ks[ks.length - 1] === undefined) ks.pop();
  return ks.length ? ks.map((x) => (x === undefined ? '-' : num(x))).join(', ') : 'none';
};
const START = {'walk start': 'walkStart', 'run start': 'runStart'} as const, STOP = {'walk stop': 'walkStop', 'run stop': 'runStop', brake: 'brake'} as const;

const GAIT_INFO: Record<'start' | 'stride' | 'stop' | 'favour', BeatInfo> = {
  start: {
    description: 'Setting off: a walk sinks a touch and leans into the first step; a run sinks, leans in, cocks the arms and pushes up long. Used on the first call of a walk or run. Keys (frames in): walk start 4 and 9, run start 6 and 11. A value is a number (the first key of the clip) or a list (the keys in order, undefined skips one). Each value is an offset on the gait over the clip, and is absolute: the speed and build scaling do not apply to a value set.',
    length: 'walk 17 frames, run 21',
    values: JOIN_VALUES, columns: Object.keys(START), builtIn: clipCell(START),
  },
  stride: {
    description: 'The repeating cycle of steps. Each value is a gait number at its moment in the step. The built-in numbers change with speed (the three speeds of each table are listed, linear between and beyond), and with mood and build (energy, weight); a value you set is absolute. Lengths are in head heights at the reference leg (2.26 heads), scaled to the body\'s leg. Called again mid-walk it blends to the new values over `dur` (default 15) without breaking step.',
    length: 'one step cycle (both legs) is 60 / cadence frames; the beat lasts as long as the gait',
    values: STRIDE_VALUES, columns: SPEEDS, builtIn: strideCell,
  },
  stop: {
    description: 'Coming to rest: a walk carries on a little over the planted feet and comes back; a run braces back as it slows, pitches forward over the feet and settles; a run that pulls up short also brakes. The one clip that applies takes the values (the brake after a braked stop, else the run\'s or the walk\'s by the gait). Keys (frames in): walk stop 6 and 16, brake 5 and 13, run stop 0.4 of the slowing, the last plant and 10 frames after it. Numbers and lists as in start; absolute.',
    length: 'walk stop 27 frames, run stop 22 after its last plant, brake 24',
    values: JOIN_VALUES, columns: Object.keys(STOP), builtIn: clipCell(STOP),
  },
  favour: {
    description: 'A shorter stance on one leg, so a limp reads as timing and not only shape. Blends mid-walk like the stride; amount 0 changes nothing.',
    length: 'the whole gait',
    values: FAVOUR_VALUES, columns: ['built in'], builtIn: (path) => (path === 'amount' ? '0 (none)' : 'no leg favoured'),
  },
};
const GAIT: MoveBeats = {calls: ['walk', 'run'], options: ['speed', 'to', 'steps', 'travel', 'facing', 'mood', 'dur', 'ease', 'anticipation', 'settle'], beats: GAIT_INFO};

// ---- Pick up and put down ----

const pickBeat = (kind: 'pickUp' | 'putDown', beat: string, description: string, length: string): BeatInfo => ({
  description, length, values: PICK_VALUES[kind][beat], columns: [beat],
  builtIn: (path) => (path === 'dur' ? String(PICK_DEFAULTS[beat as keyof typeof PICK_DEFAULTS]) : path === 'follow' ? '1' : '[0.62, -0.95, 0.26] (one hand: low in front, toward its side); both hands: in front of the belly, as hold(\'both\')'),
});
const PICK: MoveBeats = {
  calls: ['pickUp'], options: ['from', 'by', 'follow', 'lock', 'look'],
  beats: {
    reach: pickBeat('pickUp', 'reach', 'The hand (or both) goes to the thing\'s grip on the surface at `from`; the body helps as for reach (it squats for the floor, leans for a table). The hand is open, or in a pinch for a thing held in the fingertips. He looks at the thing.', '16 frames'),
    grip: pickBeat('pickUp', 'grip', 'The hand closes on the thing: what is held changes on the first frame of this beat, and stays.', '14 frames'),
    lift: pickBeat('pickUp', 'lift', 'The thing comes in to the carry spot, kept upright; the body comes back up.', '16 frames'),
  },
};
const PUT: MoveBeats = {
  calls: ['putDown'], options: ['to', 'by', 'follow', 'lock', 'look'],
  beats: {
    lower: pickBeat('putDown', 'lower', 'What is held is lowered to the surface point `to`; the body helps as for reach. He looks at the spot.', '16 frames'),
    release: pickBeat('putDown', 'release', 'The hand lets go: what is held changes on the first frame of this beat, and the frame\'s `things` says where it lies.', '14 frames'),
    back: pickBeat('putDown', 'back', 'The arm comes back to the body.', '16 frames'),
  },
};
void PICK_BEATS;

// ---- Press, write and unlock ----

const touchBeat = (kind: 'press' | 'write' | 'unlock', beat: string, description: string, length: string): BeatInfo => ({
  description, length, values: TOUCH_VALUES[kind][beat], columns: [beat], builtIn: (path) => touchBuiltIn(kind, beat, path),
});
const PRESS: MoveBeats = {
  calls: ['press'], options: ['at', 'by', 'follow', 'lock', 'look'],
  beats: {
    reach: touchBeat('press', 'reach', 'The index fingertip goes to the button at `at`; the hand points the finger; the body helps as for reach. He looks at the button.', '16 frames'),
    push: touchBeat('press', 'push', 'The fingertip goes in along the line from his shoulder to the button, and out again, staying on the button.', '8 frames'),
    back: touchBeat('press', 'back', 'The arm comes back to the body.', '16 frames'),
  },
};
const WRITE: MoveBeats = {
  calls: ['write'], options: ['on', 'by', 'point', 'angle', 'follow', 'lock', 'look'],
  beats: {
    reach: touchBeat('write', 'reach', 'The pen tip (its `tip` point) goes to the surface at `on.at`, the pen tilted by `angle` (60 degrees: its tip forward, its top end back over the knuckles toward his shoulder), the wrist resting near the surface (`heel`). He looks at the spot.', '16 frames'),
    write: touchBeat('write', 'write', 'The tip traces a line of small loops along `on.along`, in the plane of the surface, the width of a few words; the heel of the hand stays near the surface and the other hand lies on the paper.', '48 frames'),
    back: touchBeat('write', 'back', 'The hand lifts the pen away and comes back to low in front, still holding it.', '16 frames'),
  },
};
const UNLOCK: MoveBeats = {
  calls: ['unlock'], options: ['at', 'by', 'point', 'angle', 'follow', 'lock', 'look'],
  beats: {
    reach: touchBeat('unlock', 'reach', 'The key tip goes to a point just in front of the lock at `at`, the key pointing at it. He looks at the lock.', '16 frames'),
    insert: touchBeat('unlock', 'insert', 'The key goes in along its axis, the tip landing on the lock.', '10 frames'),
    turn: touchBeat('unlock', 'turn', 'The key turns about its own axis, holds a moment, and turns back.', '18 frames'),
    pull: touchBeat('unlock', 'pull', 'The key comes out along its axis.', '10 frames'),
    back: touchBeat('unlock', 'back', 'The hand comes back to low in front, still holding the key.', '16 frames'),
  },
};
void TOUCH_BEATS;

const MOVES: MoveBeats[] = [JUMP, GAIT, STEP, PICK, PUT, PRESS, WRITE, UNLOCK];
/** The list, readable at run time (for the agent reference and the checks). */
export const listBeats = () => MOVES;

// ---- Checks ----

/** Throw if a call names a beat or value it does not have, or gives a number outside its range. `frame`: the scene frame of the call. */
export const checkBeats = (call: 'jump' | 'step' | 'walk' | 'run', o: object, frame: number) => {
  const move = MOVES.find((m) => m.calls.includes(call))!;
  const allowed = [...move.options, ...Object.keys(move.beats)];
  for (const k of Object.keys(o)) if (!allowed.includes(k)) unknownName(`${call} option`, k, allowed, call, frame);
  for (const [beat, info] of Object.entries(move.beats)) {
    const v = (o as Record<string, unknown>)[beat];
    if (v && typeof v === 'object') level(call, frame, beat, info.values, v, '');
  }
};

/** The names one level down from a path prefix. */
const childrenOf = (vals: Values, prefix: string) => [...new Set(Object.keys(vals).filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length).split('.')[0]))];

const level = (call: string, frame: number, beat: string, vals: Values, v: object, prefix: string) => {
  for (const [k, x] of Object.entries(v)) {
    if (!prefix && k === 'pose') continue;
    const path = prefix + k;
    if (vals[path]) leaf(call, frame, `${beat}.${path}`, vals[path], x);
    else if (Object.keys(vals).some((q) => q.startsWith(path + '.'))) { if (x && typeof x === 'object') level(call, frame, beat, vals, x, path + '.'); }
    else unknownName(`${beat} value`, k, [...childrenOf(vals, prefix), ...(prefix ? [] : ['pose'])], call, frame);
  }
};

const leaf = (call: string, frame: number, what: string, info: ValueInfo, x: unknown) => {
  if (x === undefined || typeof x === 'function') return;
  if (typeof info.range[0] === 'string') { checkName(what, x, info.range as readonly string[], call, frame); return; }
  const [lo, hi] = info.range as readonly [number, number];
  const one = (n: unknown, w: string) => { if (typeof n === 'number' && !(n >= lo && n <= hi)) outOfRange(w, n, lo, hi, call, frame); };
  if (Array.isArray(x)) x.forEach((n) => one(n, what));
  else if (x && typeof x === 'object') for (const [s, n] of Object.entries(x)) { checkName(`${what} side`, s, ['L', 'R'], call, frame); one(n, `${what}.${s}`); }
  else one(x, what);
};
