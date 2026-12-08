// Checking a move without watching it: a report of numbers over the per-frame function (docs/adr/0002). How far each
// arm target was missed and at which frames, which channels each named move held, and when it handed them back.
// The contact sheet of stills is the other half (scripts/sheet.sh).

import {Character, Frame} from '../src/motion/timeline';
import {watchMoves, MoveRun} from '../src/motion/moves';
import {Limb, Side, isTarget} from '../src/body/pose';
import {V3, add3, mul3, norm3, sub3, len3} from '../src/math';
import {local, personHeight} from '../src/body/skeleton';
import {pointIn} from '../src/draw/points';
import {Pose, isAngles} from '../src/body/pose';
import {JumpOpts, JUMP_BEATS, builtIn, Y_AIR} from '../src/motion/actions/jump';
import {listBeats} from '../src/motion/beats';
import {GaitOpts, JOIN_FIELDS, startKeyTimes} from '../src/motion/gait';

/** A stretch of frames where a hand was more than `tol` head heights from where its arm target asked. */
export type Miss = {side: Side; first: number; last: number; worst: number; worstFrame: number};
/** A stretch of frames where a foot was through the scene's ground or floating over it (see `footError`). */
export type FootMiss = {side: Side; kind: 'through' | 'floating'; part: 'ankle' | 'heel' | 'toe'; first: number; last: number; worst: number; worstFrame: number; units: string; unit: number};
/**
 * A stretch of frames where a point of the hand (the palm, the index fingertip, a pinch, a point on the held thing, or a grip's
 * seat in a two-handed hold) was more than AIM_TOL from where its call put it, while the hand was meant to be there. Distances in cm.
 */
export type AimMiss = {side: Side; call: string; callFrame: number; what: string; first: number; last: number; worst: number; worstFrame: number};
/** `feet` is there only for a scene with ground; without ground the report is as it always was. */
export type MoveReport = {from: number; to: number; tol: number; misses: Miss[]; moves: MoveRun[]; feet?: FootMiss[]; /** Reach points and grips off their target, and how many frames were checked. */ aims: AimMiss[]; aimed: number};

/**
 * How far a foot may be off the ground before the report says so, head heights (about half a centimetre on a
 * 1.75 m person). The skeleton puts the sole under each ankle on the ground within a few thousandths, so this is a
 * margin for rounding, not for slack.
 */
export const FOOT_TOL = 0.02;
/**
 * The heel and the toe may dip this far below the ground under them before it is "through": a flat foot on a slope
 * has one end in the slope (a 1:5 ramp, 0.11 here), because the skeleton does not tilt the foot to the ground. A
 * toe in a riser or a block's face is far past it.
 */
export const SOLE_TOL = 0.15;
/** How far a reach point may be off its target, cm: about a centimetre (a fingertip on a button, a pen tip on paper). */
export const AIM_TOL = 1;
/** Head heights to cm for a person 1.7 m tall (the whole person, not the hip height). */
export const cm = (r: Frame['rig'], hh: number) => (hh * 170) / personHeight(r.body);

/** A foot the move says is down (the contact's press) is "planted"; one it lifts (press below this) may be anywhere above the ground. */
const PLANTED = 0.5;

/**
 * Where a foot is against the scene ground in a frame: its lowest sole point's height above the ground under it, head
 * heights, for the ankle's sole, the heel and the toe. Null without a scene ground.
 */
export const footClearance = (fr: Frame, side: Side): Record<'ankle' | 'heel' | 'toe', number> | null => {
  const r = fr.rig, g = r.ground, G = r.place.ground;
  if (!g || !G) return null;
  const cam = !!r.place.cam;
  const h = (p: V3) => {
    const w = r.toWorld(p), up = cam ? w[1] : p[1] * g.unit + g.level, at = cam ? G.heightAt(w[0], w[2]) : G.heightAt(r.toScene(p)[0]);
    return (up - at) / g.unit;
  };
  const a = r.j[`ankle${side}`];
  return {ankle: h([a[0], a[1] - r.body.ankle, a[2]]), heel: h(r.j[`heel${side}`]), toe: h(r.j[`toe${side}`])};
};

/**
 * What is wrong with a foot in a frame, or null: 'through' when the ankle's sole is more than FOOT_TOL below the
 * ground under it or the heel or toe more than SOLE_TOL (the size is how far, head heights); 'floating' when the
 * move says the foot is down (its contact press at least 0.5) and the whole foot is more than FOOT_TOL above the ground.
 */
export const footError = (fr: Frame, side: Side): {kind: 'through' | 'floating'; part: 'ankle' | 'heel' | 'toe'; size: number} | null => {
  const c = footClearance(fr, side);
  if (!c) return null;
  let through: {part: 'ankle' | 'heel' | 'toe'; size: number} | undefined;
  for (const [part, tol] of [['ankle', FOOT_TOL], ['heel', SOLE_TOL], ['toe', SOLE_TOL]] as const) {
    const size = -c[part];
    if (size > tol && (!through || size > through.size)) through = {part, size};
  }
  if (through) return {kind: 'through', ...through};
  const down = fr.contacts.find((k) => k.name === `foot${side}`);
  const low = Math.min(c.ankle, c.heel, c.toe);
  if (down && down.press >= PLANTED && low > FOOT_TOL) return {kind: 'floating', part: 'ankle', size: low};
  return null;
};

/** How far a hand's palm is from the arm target of the frame, head heights, or null when the arm has no plain target. */
export const handMiss = (fr: Frame, side: Side): number | null => {
  // An arm that is part of a two-handed hold, pick-up or put-down is aimed at its grip (checked by aimMiss), not at a palm target.
  if (fr.pair || fr.aims[side]?.what === 'seat' || fr.aims[side]?.wait) return null;
  const l: Limb = fr.pose[`arm${side}` as const];
  // A point the library made (the blend's path, the smoothed arm) is not the move's own aim; a pole the scene set is.
  if (!isTarget(l) || l.blended) return null;
  const r = fr.rig, sp = l.space ?? 'anchor';
  const origin = {anchor: [0, 0, 0] as V3, hip: r.j.hip, chest: r.j.chest, head: r.j.head};
  const basis = {anchor: {f: [1, 0, 0] as V3, u: [0, 1, 0] as V3, l: [0, 0, 1] as V3}, hip: r.frames.pelvis, chest: r.frames.chest, head: r.frames.head};
  const goal = sp === 'scene' ? r.fromWorld(l.to) : local(origin[sp], basis[sp], l.to);
  // The solver aims the palm centre: half a hand along the forearm from the wrist.
  const wrist = r.j[`wrist${side}`], elbow = r.j[`elbow${side}`];
  const palm = add3(wrist, mul3(norm3(sub3(wrist, elbow)), r.body.hand * 0.5));
  return len3(sub3(palm, goal));
};

/** How far (cm) the point of this side's hand that its call aimed is from its target in a frame, or null when no aim is in force. */
export const aimMiss = (fr: Frame, side: Side): {cm: number; call: string; callFrame: number; what: string} | null => {
  const a = fr.aims[side];
  if (!a || !a.exact || a.wait) return null;
  const h = a.holding ? {thing: a.holding.thing, by: a.holding.by, level: 1, angle: a.holding.angle, turn: a.holding.turn, src: {call: a.call, frame: a.frame}} : null;
  const p = pointIn(fr.rig, side, fr.rig.pose[`hand${side}`], h, a.what);
  return {cm: cm(fr.rig, len3(sub3(p, a.target))), call: a.call, callFrame: a.frame, what: a.what};
};

/**
 * Report a scene's frames `from..to`. `build` makes the character (the move runs inside it, so the report can see
 * which channels it held and when it handed back); it works for named and built-in moves alike.
 */
export const checkMove = (build: () => Character, o: {from: number; to: number; tol?: number}): MoveReport => {
  const tol = o.tol ?? 0.05, moves: MoveRun[] = [];
  let ch!: Character;
  watchMoves((r) => moves.push(r), () => { ch = build(); });
  const misses: Miss[] = [], open: Partial<Record<Side, Miss>> = {};
  const aims: AimMiss[] = [], openAim: Partial<Record<Side, AimMiss>> = {};
  const seen: Record<Side, ReturnType<typeof aimMiss>[]> = {L: [], R: []};
  let feet: FootMiss[] | undefined;
  const openFoot: Record<string, FootMiss | undefined> = {};
  for (let f = o.from; f <= o.to; f++) {
    const fr = ch.frame(f);
    if (fr.rig.ground) {
      feet ??= [];
      for (const side of ['L', 'R'] as Side[]) for (const kind of ['through', 'floating'] as const) {
        const e = footError(fr, side), key = side + kind, m = openFoot[key];
        if (e && e.kind === kind) {
          const size = e.size;
          if (!m) feet.push(openFoot[key] = {side, kind, part: e.part, first: f, last: f, worst: size, worstFrame: f, units: fr.rig.place.cam ? 'm' : 'px', unit: fr.rig.ground.unit});
          else { m.last = f; if (size > m.worst) { m.worst = size; m.worstFrame = f; m.part = e.part; } }
        } else openFoot[key] = undefined;
      }
    }
    for (const side of ['L', 'R'] as Side[]) {
      seen[side].push(aimMiss(fr, side));
    }
    for (const side of ['L', 'R'] as Side[]) {
      const d = handMiss(fr, side), m = open[side];
      if (d !== null && d > tol) {
        if (!m) misses.push(open[side] = {side, first: f, last: f, worst: d, worstFrame: f});
        else { m.last = f; if (d > m.worst) { m.worst = d; m.worstFrame = f; } }
      } else open[side] = undefined;
    }
  }
  // The hand is meant to be there only while the call still holds it: the frame it is let go at (the next frame's aim is another call's, or none) is the hand-back, not a miss.
  let aimed = 0;
  for (const side of ['L', 'R'] as Side[]) {
    const list = seen[side];
    list.forEach((am, i) => {
      const next = list[i + 1], f = o.from + i, ma = openAim[side];
      const holds = am && (i === list.length - 1 || (next && next.callFrame === am.callFrame && next.call === am.call));
      if (!am || !holds) { openAim[side] = undefined; return; }
      aimed++;
      if (am.cm > AIM_TOL) {
        if (!ma || ma.callFrame !== am.callFrame || ma.call !== am.call) aims.push(openAim[side] = {side, call: am.call, callFrame: am.callFrame, what: am.what, first: f, last: f, worst: am.cm, worstFrame: f});
        else { ma.last = f; if (am.cm > ma.worst) { ma.worst = am.cm; ma.worstFrame = f; } }
      } else openAim[side] = undefined;
    });
  }
  return {from: o.from, to: o.to, tol, misses, moves: moves.sort((a, b) => a.start - b.start), aims, aimed, ...(feet ? {feet} : {})};
};

/** The report as text, for an agent to read. */
export const formatReport = (r: MoveReport): string => {
  const out = [`frames ${r.from}..${r.to}, misses above ${r.tol} head heights`];
  if (!r.misses.length) out.push('  no target missed');
  for (const m of r.misses) out.push(`  hand ${m.side} missed frames ${m.first}-${m.last}, worst ${m.worst.toFixed(2)} at frame ${m.worstFrame}`);
  if (!r.aims.length && r.aimed) out.push(`  reach points and grips on their targets (within ${AIM_TOL} cm, ${r.aimed} hand-frames checked)`);
  for (const m of r.aims) out.push(`  hand ${m.side}: ${m.call} (frame ${m.callFrame}) ${m.what === 'seat' ? 'grip' : `with '${m.what}'`} missed its target frames ${m.first}-${m.last}, worst ${m.worst.toFixed(1)} cm at frame ${m.worstFrame}`);
  if (r.feet) {
    if (!r.feet.length) out.push(`  feet on the ground: none through it or floating over it (tolerance ${FOOT_TOL} head heights, ${SOLE_TOL} for a heel or toe)`);
    for (const m of r.feet) {
      const size = `${m.worst.toFixed(2)} head heights (${+(m.worst * m.unit).toFixed(m.units === 'px' ? 0 : 3)} ${m.units})`;
      out.push(m.kind === 'through'
        ? `  foot ${m.side} through the ground frames ${m.first}-${m.last}, worst ${size} at frame ${m.worstFrame} (${m.part})`
        : `  foot ${m.side} floating over the ground frames ${m.first}-${m.last} (the move has it planted), worst ${size} at frame ${m.worstFrame}`);
    }
  }
  if (!r.moves.length) out.push('  no named move ran (built-in calls such as wave() are checked for misses but not listed)');
  for (const m of r.moves) out.push(`  ${m.name}: frame ${m.start}${m.end === null ? ', holds until replaced' : `-${m.end}`}, held ${m.channels.join(', ') || 'nothing'}, ${m.handedBack === null ? m.end === null ? 'not handed back' : 'kept (not handed back)' : `handed back at frame ${m.handedBack}`}`);
  return out.join('\n');
};

// ---- By beat: how far a built-in move landed from the values the agent set on its beats ----

/** One value the agent set on a beat: what was asked, what the body did, at which frame (the beat's key frame). */
export type BeatValue = {beat: string; part: string; frame: number; wanted: number; got: number; miss: number; unit: string; missed: boolean; /** How far off counts as a miss, in `unit`. */ limit: number};
export type BeatReport = {call: string; beats: [string, number][]; held: string[]; values: BeatValue[]; unchecked: string[]};

type Part = {read: (p: Pose) => number | undefined; unit: string};
const HH = 'head heights', DEG = 'degrees';
/** How far off is a miss: a couple of degrees, a few hundredths of a head. */
const TOL: Record<string, number> = {[HH]: 0.05, [DEG]: 2, ratio: 0.03};
const armPart = (s: 'armL' | 'armR', k: 'up' | 'bend' | 'out'): Part => ({read: (p) => { const a = p[s]; return isAngles(a) ? a[k] : undefined; }, unit: DEG});
const JUMP_PARTS: Record<string, Part> = {
  root: {read: (p) => p.root[1], unit: HH}, shift: {read: (p) => p.root[0], unit: HH},
  pelvis: {read: (p) => p.pelvis, unit: DEG}, spine: {read: (p) => p.spine, unit: DEG}, chest: {read: (p) => p.chest, unit: DEG},
  neck: {read: (p) => p.neck, unit: DEG}, head: {read: (p) => p.head.pitch, unit: DEG}, foot: {read: (p) => p.footL, unit: DEG},
  stretch: {read: (p) => p.stretch ?? 1, unit: 'ratio'},
};

/** The same jump with only the lengths the agent gave: the plain move to measure a tuned one against. */
const lengthsOnly = (o: JumpOpts): JumpOpts => {
  const out: Record<string, unknown> = {height: o.height, forward: o.forward};
  for (const b of JUMP_BEATS) { const v = o[b]; if (v && typeof v !== 'function' && v.dur !== undefined) out[b] = {dur: v.dur}; }
  return out as JumpOpts;
};

/** A value as the docs name it (the beat list: `air.peak.chest`), with its units in the docs' words. */
const value = (call: string, beat: string, part: string, frame: number, wanted: number, got: number, unit: string): BeatValue => {
  const miss = Math.abs(got - wanted), peak = beat === 'air peak';
  const info = listBeats().find((m) => m.calls.includes(call as 'jump'))?.beats[peak ? 'air' : beat]?.values[peak ? `peak.${part}` : part.replace(/\[\d+\]$/, '')];
  return {beat, part, frame, wanted, got, miss, unit: info?.units ?? unit, missed: miss > TOL[unit], limit: TOL[unit]};
};

/**
 * Check a tuned jump: for each beat where values were set, how far each part landed from its value at the beat's key
 * frame (the beat's end; the air's `peak` values at the middle of the air). `build(o)` makes the character with the
 * jump `o` (give `anticipation: 0, settle: 0` in the call, or the automatic ones add on top). Each part is measured as
 * its change from the plain jump with the same lengths, added to the built-in key: a small constant (the posture's) is
 * the same in both and drops out. Squash and the air's tuck are not read.
 */
export const checkJump = (build: (o: JumpOpts) => Character, o: JumpOpts): BeatReport => {
  const tuned = build(o), plain = build(lengthsOnly(o)), beats = tuned.beatFrames(), at = Object.fromEntries(beats);
  const K = builtIn(plain.frame(at.end + 80).pose, Y_AIR) as unknown as Record<string, Record<string, unknown>>;
  const values: BeatValue[] = [], unchecked: string[] = [];
  const read = (beat: string, f: number, set: Record<string, unknown>, key: Record<string, unknown>) => {
    const a = tuned.frame(f).pose, b = plain.frame(f).pose;
    for (const [n, x] of Object.entries(set)) {
      if (n === 'armL' || n === 'armR') {
        for (const [q, y] of Object.entries(x as object) as ['up' | 'bend' | 'out', number][]) {
          const part = armPart(n, q), base = (key[n] as Record<string, number>)[q];
          // An arm held on a target (or blended) at that frame has no angles to read.
          if (part.read(a) === undefined || part.read(b) === undefined) { unchecked.push(`${beat}.${n}.${q} (arm not in angles at frame ${f})`); continue; }
          values.push(value('jump', beat, `${n}.${q}`, f, y, part.read(a)! - part.read(b)! + base, part.unit));
        }
      } else if (JUMP_PARTS[n]) {
        const part = JUMP_PARTS[n];
        values.push(value('jump', beat, n, f, x as number, part.read(a)! - part.read(b)! + (key[n] as number), part.unit));
      } else if (!['dur', 'pose', 'peak'].includes(n)) unchecked.push(`${beat}.${n}`);
    }
  };
  JUMP_BEATS.forEach((b, i) => {
    const v = o[b];
    if (!v || typeof v === 'function') return;
    read(b, at[JUMP_BEATS[i + 1] ?? 'end'], v as Record<string, unknown>, K[b]);
    const peak = (v as {peak?: Record<string, unknown>}).peak;
    if (b === 'air' && peak) read('air peak', Math.round((at.air + at.land) / 2), peak, K.peak);
  });
  return {call: 'jump', beats, held: ['body'], values, unchecked};
};

/**
 * Check a tuned walk or run start: each value set on `start` against the body at that clip key's frame. The start clip
 * adds its value on top of the gait, so the same walk with the clip zeroed is the plain move to measure against. The
 * stop's values and the arm, neck and head values are not read (the stop's clips mix in the settle; arms and neck take
 * the lean along): they are listed as not read.
 */
export const checkGait = (kind: 'walk' | 'run', build: (o: GaitOpts) => Character, o: GaitOpts): BeatReport => {
  const sv = o.start && typeof o.start !== 'function' ? o.start : undefined, tuned = build(o), beats = tuned.beatFrames();
  const zero: Record<string, unknown> = {dur: sv?.dur};
  for (const n of Object.keys(JOIN_FIELDS)) zero[n] = [0, 0];
  const plain = build({...o, start: zero as GaitOpts['start']}), values: BeatValue[] = [], unchecked: string[] = [];
  const t0 = Object.fromEntries(beats).start, times = startKeyTimes(kind === 'run', sv?.dur);
  const parts: Record<string, {unit: string; from: (a: Pose, b: Pose) => number}> = {
    hipDrop: {unit: HH, from: (a, b) => a.root[1] - b.root[1]},
    hipForward: {unit: HH, from: (a, b) => a.root[0] - b.root[0]},
    lean: {unit: DEG, from: (a, b) => (a.pelvis - b.pelvis) / 0.6},
    stretch: {unit: 'ratio', from: (a, b) => (a.stretch ?? 1) - (b.stretch ?? 1)},
    squash: {unit: 'ratio', from: (a, b) => 1 - (a.squash ?? [1, 1])[1] / (b.squash ?? [1, 1])[1]},
  };
  for (const [n, x] of Object.entries(sv ?? {})) {
    if (n === 'dur' || n === 'pose') continue;
    const p = parts[n];
    if (!p) { unchecked.push(`start.${n}`); continue; }
    (typeof x === 'number' ? [x] : x as (number | undefined)[]).forEach((y, i) => {
      if (y === undefined || i >= times.length) return;
      const f = Math.round(t0 + times[i]);
      values.push(value(kind, 'start', `${n}[${i}]`, f, y, p.from(tuned.frame(f).pose, plain.frame(f).pose), p.unit));
    });
  }
  if (o.stop && typeof o.stop !== 'function') unchecked.push('stop (values)');
  return {call: kind, beats, held: ['body'], values, unchecked};
};

/** The beat report as text, for an agent to read. */
export const formatBeats = (r: BeatReport): string => {
  const out = [`${r.call}: beats ${r.beats.map(([n, f]) => `${n} ${f}`).join(', ')}; held ${r.held.join(', ')}`];
  if (!r.values.length) out.push('  no beat values set');
  for (const v of r.values) out.push(`  ${v.beat} ${v.part} (frame ${v.frame}): wanted ${+v.wanted.toFixed(3)}, got ${+v.got.toFixed(3)} ${v.unit}${v.missed ? `, MISSED by ${v.miss.toFixed(3)}` : ''}`);
  if (r.unchecked.length) out.push(`  not read: ${r.unchecked.join(', ')}`);
  return out.join('\n');
};

// ---- Quiet: one line when clean, short facts worst first when not (agent-interface ticket 04) ----

/** How many facts the quiet report shows unless asked for all. */
export const QUIET_CAP = 10;
const f2 = (n: number) => +n.toFixed(2);

/** One thing the checks found: `key` names it (call, frame, kind) so two runs can be compared; `value` is its number. */
export type Fact = {key: string; over: number; value: number; limit: number; line: string};

/** Every fact in a run, worst first (furthest past its limit). */
export const quietFacts = (r: MoveReport, beats?: BeatReport): Fact[] => {
  const facts: Fact[] = [];
  const add = (key: string, worst: number, limit: number, line: string) => facts.push({key, over: worst / limit, value: worst, limit, line});
  for (const m of r.misses) add(`hand ${m.side} target@${m.worstFrame}`, m.worst, r.tol, `hand ${m.side} target at frame ${m.worstFrame}: ${f2(m.worst)} head heights off, limit ${r.tol}`);
  for (const m of r.aims) add(`${m.call} ${m.what}@${m.worstFrame}`, m.worst, AIM_TOL, `${m.call} at frame ${m.worstFrame}: ${m.what === 'seat' ? 'grip' : m.what} ${+m.worst.toFixed(1)} cm from its target, limit ${AIM_TOL} cm`);
  for (const m of r.feet ?? []) {
    const limit = m.kind === 'through' && m.part !== 'ankle' ? SOLE_TOL : FOOT_TOL;
    add(`foot ${m.side} ${m.kind} ${m.part}@${m.worstFrame}`, m.worst, limit, `foot ${m.side} ${m.kind === 'through' ? 'through the ground' : 'floating over the ground'} at frame ${m.worstFrame}: ${m.part} ${f2(m.worst)} head heights, limit ${limit}`);
  }
  for (const v of beats?.values ?? []) if (v.missed) add(`${beats!.call} ${v.beat}.${v.part}@${v.frame}`, v.miss, v.limit, `${beats!.call} ${v.beat.replace(' ', '.')}.${v.part} at frame ${v.frame}: got ${+v.got.toFixed(3)}, wanted ${+v.wanted.toFixed(3)}, off by ${+v.miss.toFixed(3)} ${v.unit}, limit ${v.limit}`);
  return facts.sort((a, b) => b.over - a.over);
};

const cleanLine = (r: MoveReport) => `clean: ${r.moves.length} moves, ${r.to - r.from + 1} frames, 0 misses`;
const capped = (lines: string[], all: boolean) => {
  const shown = all ? lines : lines.slice(0, QUIET_CAP);
  return shown.length < lines.length ? [...shown, `and ${lines.length - shown.length} more (use --all to show every fact)`] : shown;
};

/**
 * The checks as an agent reads them. Clean: one line. Not clean: one fact per line (the call, the frame, the number and
 * the limit), the one furthest past its limit first, at most QUIET_CAP unless `all`. `formatReport` is the full text.
 */
export const quietReport = (r: MoveReport, beats?: BeatReport, all = false): {clean: boolean; text: string} => {
  const facts = quietFacts(r, beats);
  if (!facts.length) return {clean: true, text: cleanLine(r)};
  return {clean: false, text: capped(facts.map((f) => f.line), all).join('\n')};
};

/**
 * What changed since the last run of the same scene (`last`), not the whole thing: fixed lines, new lines, changed
 * numbers (both values), the unchanged count, then the one-line summary. No `last` prints the plain quiet report.
 * Printing only: the pass or fail is `quietReport(...).clean`.
 */
export const deltaReport = (r: MoveReport, beats: BeatReport | undefined, last: Fact[] | undefined, all = false): string => {
  const now = quietFacts(r, beats), q = quietReport(r, beats, all);
  if (!last) return q.text;
  const before = new Map(last.map((f) => [f.key, f])), after = new Map(now.map((f) => [f.key, f]));
  const fixed = last.filter((f) => !after.has(f.key)), added = now.filter((f) => !before.has(f.key));
  const changed = now.filter((f) => before.has(f.key) && f2(before.get(f.key)!.value) !== f2(f.value));
  const same = now.length - added.length - changed.length;
  const summary = q.clean ? q.text : `${now.length} fact${now.length === 1 ? '' : 's'} not clean, worst: ${now[0].line}`;
  if (!fixed.length && !added.length && !changed.length) return `no change\n${summary}`;
  const out = [
    ...capped(fixed.map((f) => `fixed: ${f.line}`), all),
    ...capped(added.map((f) => `new: ${f.line}`), all),
    ...capped(changed.map((f) => `changed: ${f.line} (was ${f2(before.get(f.key)!.value)}, now ${f2(f.value)})`), all),
    `fixed: ${fixed.length}, new: ${added.length}, changed: ${changed.length}, unchanged: ${same}`,
    summary,
  ];
  return out.join('\n');
};

/** The frames the facts name ("at frame N" in each line), ascending and without repeats: where the still sheet looks. */
export const factFrames = (facts: Fact[]): number[] =>
  [...new Set(facts.flatMap((f) => { const m = /\bframe (\d+)/.exec(f.line); return m ? [+m[1]] : []; }))].sort((a, b) => a - b);
