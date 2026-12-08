// The control list: every part of the body a scene (or a named move) can set over time is one entry here (GLOSSARY:
// Control, Channel, Underneath; docs/adr/0001). An entry says which part it drives, its channel, what it does when
// nothing sets it, how it blends, and describes itself, so a control missing its description, units, range or example
// does not type check. The scene methods arm / hand / pose / look build their keys from these entries and nothing else.
// Making a new part controllable is one more entry here, plus its channel in Character.chan() and where frame() reads
// it. The scene calls that set a control (`methods`) and how it is handed back (`release`) live in its entry alone:
// named moves (moves.ts) and the timeline read them from here.

import {Pose, Hand, Limb, HandPose, HandTweak, Side, HAND_POSES} from '../body/pose';
import {Act, ArmOut, Env, LookOut} from './env';
import {armBlend} from './actions/arms';
import {followPlan, outOfReach, Lock, LOCKS} from './actions/follow';
import {Aimed, aimHand, aimLimb, holdingOf} from './actions/aim';
import {V3} from '../math';
import type {Character} from './timeline';
import {warnOnce} from './spellings';
import {outOfRange, checkName, unknownName} from './names';
import {SideName, sideOf} from './spellings';
import {Face, faces, neutral} from '../head/expressions';
import {lookAct, Target, LookOpts} from './actions/look';

/** What every control tells an agent about itself. All six are required. */
export type ControlInfo = {
  /** What it does, in plain words. */
  description: string;
  /** Units of the values, in plain words. */
  units: string;
  /** The allowed values. */
  range: string;
  /** A call that works. */
  example: string;
  /** What 0 (or the empty setting) means. */
  zero: string;
  /** What the extremes of the range look like. */
  extremes: string;
};

/** One entry of the list. V is the value on its channel, S what a scene passes in, O the call's own options. */
export type Control<V, S, O = undefined> = {
  /** The body part it drives. */
  part: string;
  /** The channel it lives on: a new setting takes over from the last one there. Sided controls have one per arm. */
  channel: string;
  sided: boolean;
  /** What the part does when this control does not set it (Underneath). */
  underneath: string;
  /** Frames to blend in over (and out into the next move on the channel); a call's `dur` overrides it. */
  dur: number;
  /** How the blend reads, in words. */
  blend: string;
  info: ControlInfo;
  /** The scene calls that set this control, and how they name a side: 'side' (first argument), 'both' (first argument, or both sides when left out), 'none' (not sided). */
  methods: Record<string, 'side' | 'both' | 'none'>;
  /** Hand the channel back to Underneath at the cursor of `ch` (what a named move does when it ends); `start` is the frame the move began. */
  release: (ch: Character, side: Side, start: number) => void;
  /** Allowed numeric ranges by field path (list indexes dropped, finger names as `*`); `check` throws outside them. */
  limits: Record<string, [number, number]>;
  /** Throw if a value (or call option) is outside `limits`; `frame` is the scene frame it was set or produced at. */
  check: (set: unknown, opts: unknown, frame: number) => void;
  /** The action for one call; `at` is the scene frame of the call. */
  act: (set: S, side: Side, opts: O, at: number) => Act<V>;
};

/** One arm set directly: a limb (IK target `to` in `space`, or angles), its hand, what it holds, and `exact` to skip the smoothing lag. */
export type ArmSet = Limb & Aimed & {
  hand?: HandPose | Partial<Hand>; held?: string; level?: number; exact?: boolean | number;
  /** What the arm asks of the head, [pitch, yaw, roll] added in degrees (a head tipped back to sip, tilted to wave). */
  head?: V3;
  /** How far the lids close, 0..1 (a sip). */
  lids?: number;
  /** `to` in arm lengths, so one recipe fits every build: true scales all three, [true, true, false] leaves the sideways part. */
  scaled?: boolean | [boolean, boolean, boolean];
  /** 0..1: how much the body helps a target past easy reach (default 1; 0 = the arm alone). Targets in `anchor` space only. */
  follow?: number;
  /** Parts Follow must not move: 'hips' | 'chest' | 'feet' | 'heels' (see reach). */
  lock?: Lock[];
  /** This setting is `w` of the way from `set` (the hand `hand` of the way), on the arc a reach makes. */
  blendFrom?: {set: ArmSet; w: number; hand?: number};
};
/** A hand change for hand(): any of its fields, with `shape` as one tweak. */
export type HandSet = Partial<Omit<Hand, 'shape'>> & {shape?: HandTweak};

/** The old arm function form: time and frame only. Still works, with a warning. */
export type ArmFnOld = (t: number, f: number) => ArmSet;
/** The function form: what the arm does underneath (at this frame), frames since the call, the scene frame, and what it does underneath at any other frame (the call's own frame is f - t). */
export type ArmFn = (underneath: ArmSet, t: number, f: number, underneathAt: (frame: number) => ArmSet) => ArmSet;
/** What arm() takes as a function: (underneath, t, f) or the old (t, f), told apart by how many parameters it declares. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ArmFnBoth = (first: any, second: number, third: number, underneathAt: (frame: number) => ArmSet) => ArmSet;
export type HandFn = (underneath: Hand, t: number, f: number) => HandSet;
export type PoseFn = (underneath: Pose, t: number, f: number) => Partial<Pose>;
/** What a look function gives back: a target, or null to hand the head back. */
export type LookFn = (underneath: LookOut, t: number, f: number) => Target | null;

const warnOldArm = () =>
  warnOnce('arm(side, (t, f) => ...) is deprecated; use arm(side, (underneath, t, f) => ...), which also receives what the arm does underneath. A function is the new form only when it declares all three parameters, with no defaults or rest (JavaScript counts those out); one that declares fewer is read as the old (t, f) form.');

/** A `check` for a control: walks the value (and the call's options) and throws at the first number outside `limits`. */
const checker = (call: string, limits: Record<string, [number, number]>, names: Record<string, readonly string[]> = {}) => (set: unknown, opts: unknown, frame: number) => {
  const walk = (v: unknown, path: string) => {
    if (typeof v === 'number') {
      const r = limits[path];
      if (r && (v < r[0] || v > r[1] || v !== v)) outOfRange(path, v, r[0], r[1], call, frame);
    } else if (typeof v === 'string') { if (names[path]) checkName('hand pose', v, names[path], call, frame); }
    else if (Array.isArray(v)) v.forEach((x) => walk(x, path));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) k !== 'thing' && walk(x, (path ? path + '.' : '') + (/^(index|middle|ring|little)$/.test(k) ? '*' : k));
  };
  if (typeof set !== 'function') walk(set, '');
  walk(opts && {opt: opts}, '');
};

/** Range of each hand field; `p` is the path prefix (the arm's `hand` field, or none). */
const handLimits = (p: string): Record<string, [number, number]> => ({
  [p + 'wrist']: [-60, 60], [p + 'face']: [0, 1], [p + 'shape.curl.*']: [0, 110], [p + 'shape.spread.*']: [-30, 30],
  [p + 'shape.thumb.ab']: [0, 90], [p + 'shape.thumb.opp']: [0, 1], [p + 'shape.thumb.bend']: [0, 90], [p + 'shape.turn']: [-180, 180],
});
const armLimits: Record<string, [number, number]> = {angle: [-180, 180], up: [-30, 180], bend: [0, 150], out: [-30, 90], turn: [-90, 90], level: [0, 1], ...handLimits('hand.')};
const lookLimits: Record<string, [number, number]> = {yaw: [-90, 90], pitch: [-60, 60], 'opt.head': [0, 1], 'opt.tilt': [-45, 45]};
const ARM_KEYS = ['to', 'space', 'pole', 'blended', 'up', 'bend', 'out', 'turn', 'mix', 't', 'hand', 'held', 'by', 'level', 'exact', 'head', 'lids', 'scaled', 'follow', 'lock', 'blendFrom', 'with', 'angle'];
const armLimitsCheck = checker('arm', armLimits, {hand: HAND_POSES, 'hand.pose': HAND_POSES});
/** The arm check, and a field that no arm set has (a typo, or `dur` put among the values) throws with the nearest name. */
const checkArm = (set: unknown, opts: unknown, frame: number) => {
  if (set && typeof set === 'object' && !Array.isArray(set)) for (const k of Object.keys(set)) if (!ARM_KEYS.includes(k)) unknownName('field', k, ARM_KEYS, 'arm', frame);
  armLimitsCheck(set, opts, frame);
};
const checkHand = checker('hand', handLimits(''), {pose: HAND_POSES}), checkLook = checker('look', lookLimits);

/** An arm as a scene writes it (ArmSet), from what its channel holds (ArmOut). */
const armSetOf = (a: ArmOut): ArmSet => ({...a.limb, hand: a.hand, held: a.held, by: a.by, level: a.level, exact: a.pin ?? 0, head: a.head, lids: a.lids}) as ArmSet;

/** An ArmSet as the arm channel holds it. */
const armOutOf = (v: ArmSet, env: Env, side?: Side, f = 0, called = f): ArmOut => {
  for (const l of v.lock ?? []) checkName('lock', l, LOCKS, 'arm', called);
  if (v.follow !== undefined && !(v.follow >= 0 && v.follow <= 1)) outOfRange('follow', v.follow, 0, 1, 'arm', called);
  const {hand, held, by, level, exact, head, lids, scaled, follow: _f, lock: _l, blendFrom: _b, with: what, angle, ...rest} = v;
  // On a target (`to`), `turn` rolls the held thing; on angles it is the forearm turn and stays with the limb.
  const turn = 'to' in v ? v.turn : undefined;
  if ('to' in rest) delete (rest as {turn?: number}).turn;
  let limb = rest as Limb;
  if (scaled && 'to' in limb) { const k = (env.body.upperArm + env.body.forearm) / 1.35, on = scaled === true ? [1, 1, 1] : scaled; limb = {...limb, to: limb.to.map((x, i) => (on[i] ? x * k : x)) as V3}; }
  const h: Hand = typeof hand === 'string' ? {pose: hand, wrist: 0} : {pose: 'relaxed', wrist: 0, ...hand};
  const out: ArmOut = {limb, hand: h, held, by, level, pin: +(exact ?? 0), head, lids};
  // A target in character space past easy reach: the body helps (follow.ts). Targets that move with a body part do not.
  const body = side && 'to' in limb && (!limb.space || limb.space === 'anchor') ? (() => {
    const plan = followPlan(env, f, side, limb.to, v.follow, v.lock), full = env.body.upperArm + env.body.forearm;
    // The arm straightens to its full length and no more: a palm past that, after every stage, throws.
    if (plan.gap > full + 1e-6) throw outOfReach(env, f, side, limb.to, plan, full, {call: `arm('${side}')`, frame: called, follow: v.follow, lock: v.lock, spot: `the target ${JSON.stringify(limb.to.map((x) => +x.toFixed(2)))} (head heights from his anchor)`});
    return plan.body;
  })() : undefined;
  const res: ArmOut = {...out, ...(body ? {body} : {}), ...(angle !== undefined ? {angle} : {}), ...(turn !== undefined ? {turn} : {})};
  // `with`: a fingertip, a pinch or a point on the held thing lands on `to`, not the palm.
  if (side && what && what !== 'palm' && 'to' in limb) {
    const hd: Hand = hand === undefined ? aimHand(what) : h;
    res.hand = hd;
    const hold = holdingOf({with: what, held, by, angle, turn}, env.things, 'arm', f), aimed = aimLimb(env, f, side, limb, body, hd, hold, what);
    res.limb = aimed.limb;
    res.aim = {call: `arm('${side}')`, frame: called, what, target: aimed.target, exact: +(exact ?? 0) >= 1, ...(hold ? {holding: {thing: hold.thing, by: hold.by, angle, turn}} : {})};
  }
  return res;
};

const arm: Control<ArmOut, ArmSet | ArmFnOld | ArmFn | ArmFnBoth> = {
  part: 'arm (shoulder to hand, with its hand and what it holds)',
  channel: 'armL / armR',
  sided: true,
  methods: {arm: 'side', hold: 'side', drink: 'side', carry: 'side', reach: 'side', wave: 'side', rest: 'both'},
  underneath: "the built-in arm move on this side, else the body's own swing, else the rest pose",
  dur: 14,
  blend: 'eases in over 14 frames from what the arm was doing, and out into whatever comes next',
  info: {
    description: 'Drive one arm directly: where the palm goes (an IK target) or the joint angles, plus the hand and what it holds.',
    units: 'targets `to` in head heights [forward, up, toward the arm side] relative to `space` (default anchor); angles up, bend, out, turn in degrees',
    range: 'targets within about 1.2 head heights of the shoulder; up -30..180, bend 0..150, out -30..90, turn -90..90 degrees; level 0..1; head [pitch, yaw, roll] -30..30 degrees; lids 0..1; exact 0..1; hand one of relaxed, open, fist, grip, hold, point; with palm, index, pinch or a point name on the held thing (`held`); angle -180..180 degrees',
    example: ".arm('R', {to: [0.7, -0.2, 0.2], space: 'chest', hand: 'grip'})   or   .arm('R', (under, t, f) => ({...under, hand: 'open'}))",
    zero: 'up 0 = arm hanging straight down; out 0 = in the body plane; level 0 = a held thing turns with the hand',
    extremes: 'up 180 = straight overhead; bend 150 = hand to the shoulder; exact: true = the hand lands exactly where asked, with no smoothing lag; scaled: true = `to` in arm lengths, so the same numbers fit any build ([true, true, false] leaves the sideways part in head heights); head and lids let the arm tip the head or close the lids with it (a sip); with: \'index\' lands the fingertip on `to` (the finger points), \'pinch\' meets thumb and index there, a point name lands that point of the held thing (`held`, a thing the character knows through kai.things(), with `points`); angle tilts the held thing, + = its tip leans forward, the way he faces, whichever way that is on screen; turn rolls it about its own axis, but only on a `to` target (with up/bend angles `turn` stays the forearm turn)',
  },
  limits: armLimits,
  check: checkArm,
  release: (ch, side) => { ch.rest(side); },
  act: (set, side, _o, at) => (t, f, env, from, under) => {
    let v: ArmSet;
    if (typeof set !== 'function') v = set;
    // The new form declares all three parameters; the old one only time and frame.
    else if (set.length >= 3) v = (set as ArmFn)(armSetOf(under ? under(f) : from()), t, f, (g) => armSetOf(under ? under(g) : from()));
    else { warnOldArm(); v = (set as ArmFnOld)(t, f); }
    if (typeof set === 'function') checkArm(v, undefined, f);
    const out = armOutOf(v, env, side, f, at);
    // Part way from another setting: the hand travels on the arc a reach makes, as the built-in moves do.
    const r = v.blendFrom ? armBlend(env, f, side, armOutOf(v.blendFrom.set, env), out, v.blendFrom.w, v.blendFrom.hand ?? v.blendFrom.w) : out;
    return v.by ? {...r, src: {call: 'arm', frame: at}} : r;
  },
};

type HandOver = (h: Hand) => Hand;
const hand: Control<HandOver, HandSet | HandFn> = {
  part: 'hand (pose, wrist, palm-to-face, joint-by-joint shape), on top of whatever its arm is doing',
  channel: 'handL / handR',
  sided: true,
  methods: {hand: 'side'},
  underneath: 'the hand the arm move gives (a grip, a wave), else relaxed',
  dur: 8,
  blend: 'eases over 8 frames; shape changes ease in too',
  info: {
    description: 'Change a hand over whatever its arm is doing: a pose, the wrist, palm-to-face, or finger joints one by one.',
    units: 'pose: a name; wrist and finger joint bends in degrees; face and thumb opp 0..1',
    range: 'wrist -60..60; finger curl joints 0..110 (root first); spread -30..30; thumb ab 0..90, opp 0..1, bend 0..90; face 0..1',
    example: ".hand('R', {shape: {curl: {index: [0, 0, 0]}}})   or   .hand('R', (under, t) => ({wrist: 10 * Math.sin(t / 4)}))",
    zero: 'wrist 0 = straight with the forearm; curl 0 = finger straight; face 0 = palm as the arm gives it',
    extremes: 'curl 90..110 = a tight fist; wrist +-60 = bent as far as it goes; face 1 = palm toward the eyes; hand(side, {}) lets go',
  },
  limits: handLimits(''),
  check: checkHand,
  release: (ch, side) => { ch.hand(side, {}); },
  act: (h) => (t, f) => (x: Hand) => {
    const v = typeof h === 'function' ? h(x, t, f) : h;
    if (typeof h === 'function') checkHand(v, undefined, f);
    // The change goes on top of whatever shape the move gives the hand.
    return {...x, ...v, shape: v.shape ? (x.shape ? [x.shape, v.shape] : v.shape) : x.shape};
  },
};

type PoseOver = (p: Pose) => Pose;
const pose: Control<PoseOver, Partial<Pose> | PoseFn> = {
  part: 'pose (spine, chest, neck, head and the other joint angles of the body)',
  channel: 'pose',
  sided: false,
  methods: {pose: 'none'},
  underneath: 'the built-in body move (walk, sit, stand), then automatic life, then the rest pose',
  dur: 12,
  blend: 'eases over 12 frames, on top of whatever the body is doing',
  info: {
    description: 'Set any pose fields on top of whatever the body is doing: lean, nod, bob.',
    units: 'degrees for every angle field (see the Pose type)',
    range: 'each field within what a body can do, roughly -90..90 degrees for the spine, chest and neck',
    example: ".pose({spine: 12})   or   .pose((under, t) => ({neck: under.neck + 5 * Math.sin(t / 8)}))",
    zero: 'a field set to 0 = straight; a field left out keeps what is underneath',
    extremes: 'large angles fold the body; pose({}) lets go',
  },
  limits: {},
  check: () => {}, // pose fields have no hard limits: "what a body can do" is the only range
  release: (ch) => { ch.pose({}); },
  act: (p) => (t, f) => (q: Pose) => ({...q, ...(typeof p === 'function' ? p(q, t, f) : p)}),
};

const look: Control<LookOut, Target | null | LookFn, LookOpts> = {
  part: 'look (eyes, head, neck, and the chest and hips when the neck is out of reach)',
  channel: 'look',
  sided: false,
  methods: {look: 'none'},
  underneath: 'the head and eyes the body and automatic life give (idle darts, blinks)',
  dur: 12,
  blend: 'eyes lead and the head follows over 12 frames; the body comes round after the head',
  info: {
    description: 'Look at a scene point, a hand, a held thing by name, the camera, ahead, or at raw angles.',
    units: 'scene px [x, y], world [x, y, z], or {yaw, pitch} in degrees; options head 0..1, tilt in degrees',
    range: 'yaw -90..90, pitch -60..60 degrees against the neck; head 0..1; tilt -45..45',
    example: ".look('camera')   or   .look({yaw: 25, pitch: 10}, {head: 0.5})   or   .look((under, t, f) => ({yaw: 20 * Math.sin(t / 20), pitch: 0}))",
    zero: '{yaw: 0, pitch: 0} = straight ahead; head 0 = the eyes do all the turning',
    extremes: 'head 1 = the head does all the turning; limit: true caps the neck at 60 degrees and turns the chest and hips; null hands the head back',
  },
  limits: lookLimits,
  check: checkLook,
  release: (ch) => { ch.look(null); },
  // A function with three parameters is the new form; with one (a frame) it is the old moving point.
  act: (target, _side, o) => (t, f, env, from, under) => {
    const tg = typeof target === 'function' && target.length >= 3 ? (target as LookFn)(under ? under(f) : from(), t, f) : (target as Target | null);
    if (typeof target === 'function') checkLook(tg, undefined, f);
    return lookAct(tg, o)(t, f, env, from);
  },
};

const face: Control<Face, string | Partial<Face>> = {
  part: 'face (the expression: brows, lids, mouth)',
  channel: 'face',
  sided: false,
  methods: {face: 'none'},
  underneath: 'the neutral face, with blinks, eye darts and what the look and arms add on top',
  dur: 14,
  blend: 'eases over 14 frames from the face it was',
  info: {
    description: 'Set the expression: a preset by name, or a partial face over neutral.',
    units: 'a preset name, or face fields (brows, lids, mouth shape and so on, see head/expressions.ts)',
    range: `a preset name: ${Object.keys(faces).join(', ')}; or a partial face`,
    example: ".face('happy')   or   .face({smile: 0.5})",
    zero: 'neutral = a resting face',
    extremes: 'surprised, angry and the like are the strongest presets',
  },
  limits: {},
  check: (set, _o, frame) => { if (typeof set === 'string') checkName('face', set, Object.keys(faces), 'face', frame); },
  release: (ch, _side, start) => { ch.faceBefore(start); },
  act: (set) => { const v: Face = typeof set === 'string' ? faces[set] : {...neutral, ...set}; return () => v; },
};

/** Every control, by name. */
export const controls = {arm, hand, pose, look, face};
export type ControlName = keyof typeof controls;
/** A control as the timeline and moves handle any of them. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyControl = Control<any, any, any>;

/** One channel a call set: a control, and the side when the control is sided. */
export type ChannelKey = {control: ControlName; side?: Side};
/** The channel's name in reports and the move list: armL, handR, pose, look, face. */
export const channelName = (k: ChannelKey) => k.control + (k.side ?? '');

/** The channels a scene call sets, from the method name and its arguments (none for a call that sets no control). */
export const channelsOf = (method: string, args: unknown[]): ChannelKey[] => {
  for (const [control, c] of Object.entries(controls) as [ControlName, AnyControl][]) {
    const how = c.methods[method];
    if (!how) continue;
    if (!c.sided) return [{control}];
    if (args[0] === 'both') return (['L', 'R'] as Side[]).map((side) => ({control, side}));
    if (how === 'both' && (args[0] === undefined || args[0] === 'both')) return (['L', 'R'] as Side[]).map((side) => ({control, side}));
    return [{control, side: sideOf((args[0] ?? 'R') as SideName, method)}];
  }
  return [];
};

/** The list, readable at run time (for the agent reference and range checks). */
export const listControls = () => Object.entries(controls).map(([name, c]) => ({name, ...c}));
