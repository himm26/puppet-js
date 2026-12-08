// Follow: past easy reach the body helps the arm. Stages, in order: shoulder (lifts, pushes forward) -> chest (turns,
// leans toward the target) -> hips (lean, or squat and hinge for a low target) -> up on the toes (high). Never a step.
//
// The plan is a few numbers (Follow) added to the body's pose (applyFollow). It is worked out where the arm is solved
// (followFor), travels with the arm's output, and is blended with the arm's progress (mixFollow): the body leads, the
// hand lands last, and on the way home the hips come back last. The smoothing springs then treat it like any pose.

import {Pose, Side, isTarget} from '../../body/pose';
import {BodyShape} from '../../types';
import {solve, standHeight} from '../../body/skeleton';
import {V3, clamp, sub3} from '../../math';
import {Env, pivot, sgn} from '../env';

/** What Follow adds to the pose. Degrees, except shrug, squat and back (head heights). */
export type Follow = {
  shrug: number; push: number; // shoulder: lifts, pushes the chest forward a little
  twist: number; lean: number; // chest: turns (+ = to his left), leans (+ = forward)
  hinge: number; squat: number; back: number; // hips: pelvis lean, drop, and the hips sent back to balance
  rise: number; // toes: foot pitch, toes down (the heels come up)
};
const FIELDS = ['shrug', 'push', 'twist', 'lean', 'hinge', 'squat', 'back', 'rise'] as const;
/** Which stage each number belongs to: 0 shoulder, 1 chest, 2 hips, 3 toes. */
const STAGE: Record<keyof Follow, number> = {shrug: 0, push: 0, twist: 1, lean: 1, hinge: 2, squat: 2, back: 2, rise: 3};

/** Easy reach: past this share of the arm (the wrist to the point, less half a hand) the body starts to help. */
export const EASY = 0.75;

const armLen = (b: BodyShape) => b.upperArm + b.forearm;

/** The pose with Follow added; with none, the same object. */
export const applyFollow = (b: BodyShape, p: Pose, f: Follow | undefined): Pose => {
  if (!f) return p;
  const lift = f.rise !== 0 ? pivot(b, [0, 0, 0], f.rise)[1] : 0;
  const q: Pose = {
    ...p,
    root: [p.root[0] - f.back, p.root[1] - f.squat + lift, p.root[2]],
    pelvis: p.pelvis + f.hinge,
    chest: p.chest + f.push + f.lean,
    twist: p.twist + f.twist,
    shrug: (p.shrug ?? 0) + f.shrug,
    // The head stays up: the neck takes back about half of what the body leans.
    neck: p.neck - 0.5 * (f.push + f.lean + f.hinge),
  };
  if (f.rise === 0) return q;
  const leg = (s: Side) => {
    const l = s === 'L' ? p.legL : p.legR;
    if (!isTarget(l) || (l.space && l.space !== 'anchor')) return l;
    const o = pivot(b, [0, 0, 0], f.rise, s);
    return {...l, to: [l.to[0] + o[0], l.to[1] + o[1], l.to[2] + o[2]] as V3};
  };
  return {...q, legL: leg('L'), legR: leg('R'), footL: p.footL + f.rise, footR: p.footR + f.rise};
};

/** Several Follows added (both arms reaching), no number past what one arm may ask (maxOf): the body is one body, so two arms never double a squat or a lean. */
export const sumFollow = (b: BodyShape, ...fs: (Follow | undefined)[]): Follow | undefined => {
  const on = fs.filter((x): x is Follow => !!x);
  if (!on.length) return undefined;
  if (on.length === 1) return on[0];
  const o = {} as Follow;
  const M = maxOf(b);
  for (const k of FIELDS) o[k] = clamp(on.reduce((a, x) => a + x[k], 0), -M[k], M[k]);
  return o;
};

/** Frames the body takes to let go of its help when nothing asks for it any more (the next act, a rest): no pop, however short the arm's own blend. */
export const LET_GO = 36;
/** Frames, relative to now, in which an arm asking for the body's help keeps it (one behind, six ahead). */
export const LOOKAHEAD = [-1, 0, 1, 2, 3, 4, 5, 6];

const ZERO: Follow = {shrug: 0, push: 0, twist: 0, lean: 0, hinge: 0, squat: 0, back: 0, rise: 0};

/**
 * The body's help at a frame, never dropping faster than it lets go: each number is the largest, by size, of its value now
 * and of what it was `j` frames ago, less j/LET_GO of it. Coming in is untouched (now wins). `past[j - 1]` is the help j frames ago.
 */
export const letGo = (now: Follow | undefined, past: (Follow | undefined)[]): Follow | undefined => {
  let o: Follow | undefined = now;
  past.forEach((x, i) => {
    if (!x) return;
    const w = 1 - (i + 1) / LET_GO;
    for (const k of FIELDS) {
      const v = x[k] * w;
      if (Math.abs(v) > Math.abs(o ? o[k] : 0) + 1e-9) { if (o === now) o = now ? {...now} : {...ZERO}; o![k] = v; }
    }
  });
  return o;
};

/**
 * Blend Follow along the arm's progress w (0 = a, 1 = b). Coming in, the body leads (each stage a little later than
 * the one before, all in before the hand lands); going home it lets go in the same order, shoulder first and hips last.
 */
export const mixFollow = (a: Follow | undefined, b: Follow | undefined, w: number): Follow | undefined => {
  if (!a && !b) return undefined;
  const o = {} as Follow;
  for (const k of FIELDS) {
    const s = STAGE[k], x = a ? a[k] : 0, y = b ? b[k] : 0;
    // coming in: stage 0 is done at 0.55 of the blend, each next 0.05 later. Going home: toes first, hips last.
    const u = !a ? w / (0.55 + 0.05 * s) : !b ? (w - HOME[s][0]) / HOME[s][1] : w;
    const e = clamp(u);
    o[k] = x + (y - x) * (e * e * (3 - 2 * e));
  }
  return o;
};
/** Going home, per stage: where it starts to let go and how much of the blend it takes. */
const HOME: [number, number][] = [[0, 0.7], [0.1, 0.7], [0.25, 0.75], [0, 0.6]];

/** The largest of each number, for follow = 1. */
export const maxOf = (b: BodyShape): Follow => ({shrug: 0.06, push: 4, twist: 28, lean: 20, hinge: 45, squat: 0.6 * standHeight(b), back: 0.2, rise: 42});

/** A part Follow must not move: the hips (lean, squat), the chest (turn, lean), the feet or the heels (no rising on the toes). */
export type Lock = 'hips' | 'chest' | 'feet' | 'heels';
export const LOCKS: Lock[] = ['hips', 'chest', 'feet', 'heels'];
/** The most Follow may twist the chest while the other hand holds something steady, as a share of the full turn. */
export const STEADY_TWIST = 0.25;

/** What holds Follow back at a frame: the locks (asked for and automatic) with the reason for each, and whether the other hand holds something steady. */
export type Held = {locks: Set<Lock>; why: Partial<Record<Lock, string>>; steady: boolean};
/**
 * Locks at frame f: those asked for, plus seated (hips), walking or running (hips and feet), and the other hand holding
 * something steady, which limits the chest's turn.
 */
export const heldAt = (env: Env, f: number, side: Side, asked: Lock[] = [], auto = true): Held => {
  const locks = new Set<Lock>(asked), why: Held['why'] = {};
  for (const l of asked) why[l] = 'by the call';
  if (!auto) return {locks, why, steady: false};
  const b = env.bodyAt(f), seat = b.contacts.find((c) => c.name === 'seat');
  if (seat && seat.press > 0.5) { for (const l of ['hips', 'feet'] as Lock[]) { locks.add(l); why[l] = why[l] ?? 'he is seated'; } }
  if ((b.gait ?? 0) > 0.5) for (const l of ['hips', 'feet'] as Lock[]) { locks.add(l); why[l] = why[l] ?? 'he is walking'; }
  return {locks, why, steady: !!env.steadyAt?.(f, side)};
};

/** What Follow made of a target: the body's help (none when not needed), how far the wrist still is from the shoulder (head heights), and what held Follow back. */
export type Plan = {body: Follow | undefined; gap: number; held: Held};

/**
 * What the body does to bring `at` (character space, anchor) within easy reach of `side`'s shoulder: no body when it is
 * there already (or follow is 0). Each stage is taken just far enough, in order; what it cannot, the next does. A locked
 * part is left out (hips: hinge, squat; chest: turn, lean; feet or heels: rising); the others make up what they can.
 * `auto: false` leaves out the automatic locks (seated, walking, a steady hand), to ask what they cost.
 */
export const followPlan = (env: Env, f: number, side: Side, at: V3, follow = 1, lock: Lock[] = [], auto = true): Plan => {
  const k = clamp(follow);
  const b = env.body, easy = armLen(b) * EASY, base = env.bodyAt(f).pose;
  const shoulder = side === 'L' ? 'shoulderL' : 'shoulderR';
  // One solve per distinct Follow within this call: the bisection and the final gap revisit points the scan already solved.
  const seen = new Map<string, number>();
  const gapOf = (r: ReturnType<typeof solve>) => { const d = sub3(at, r.j[shoulder]); return Math.hypot(d[0], d[1], d[2]) - b.hand * 0.5; };
  const gap = (fo: Follow) => {
    const key = FIELDS.map((q) => fo[q]).join();
    let v = seen.get(key);
    if (v === undefined) { v = gapOf(solve(b, applyFollow(b, base, fo), env.place)); seen.set(key, v); }
    return v;
  };
  // The arm alone: the base solve also gives the shoulder the stages are judged from.
  const rest = solve(b, base, env.place), g0 = gapOf(rest);
  if (k <= 0 || g0 <= easy) return {body: undefined, gap: g0, held: {locks: new Set(lock), why: {}, steady: false}};
  const held = heldAt(env, f, side, lock, auto);
  const M = maxOf(b);
  if (held.steady) M.twist *= STEADY_TWIST;
  const none = {} as Follow;
  for (const q of FIELDS) none[q] = 0;
  let cur: Follow = none;
  const at01 = (dir: Partial<Follow>, u: number): Follow => {
    const o = {...cur};
    for (const q of FIELDS) o[q] = cur[q] + (dir[q] ?? 0) * M[q] * k * u;
    return o;
  };
  const g = sgn(side);
  // A point well above the shoulder is reached by standing tall and rising: no bending forward for it.
  const sh0 = rest.j[shoulder], high = at[1] - sh0[1] > 0.8 * Math.hypot(at[0] - sh0[0], at[2] - sh0[2]);
  const low = sh0[1] - at[1] > 0.6 * Math.hypot(at[0] - sh0[0], at[2] - sh0[2]);
  // Each stage tries its directions (a turn either way, a lean forward or back, a squat or a plain lean) at full, keeps
  // the one that closes the gap most, then takes only as much of it as the point needs. A locked part has no stage.
  const L = held.locks, knee = b.ankle + b.shin, cheap = low && !high && at[1] > knee;
  // A turn of the chest is for a point to one side; one in front (a mug, a key at hip height) is leaned to, not twisted at.
  const aside = Math.abs(at[2] - sh0[2]) > 0.35 * Math.hypot(at[0] - sh0[0], at[2] - sh0[2]);
  const chest: Partial<Follow>[] = L.has('chest') ? [] : cheap && !aside ? [{lean: 1}] : [-1, 1].flatMap((t) => (high ? [0] : [1, -1]).map((l) => ({twist: t * g * -1, lean: l})));
  const toes: Partial<Follow>[] = at[1] > sh0[1] - 0.3 && !L.has('feet') && !L.has('heels') ? [{rise: 1}] : [];
  // Between the knee and the shoulder a hinge comes first (and alone, if it brings the point within a stretch short of the arm's
  // full length: a person bends at the hips and reaches), and the squat only if the hinge cannot do it; below the knee, a squat.
  const hips: Partial<Follow>[] = high || L.has('hips') ? [] : low ? (cheap ? [{hinge: 1, back: 1}, {hinge: 1, squat: 1, back: 0.7}] : [{hinge: 1, squat: 1, back: 0.7}]) : [{hinge: 1, back: 1}, {hinge: 0.8, squat: 1, back: 0.7}];
  const stages: Partial<Follow>[][] = [[{shrug: 1, push: 1}], chest, hips, toes];
  const cheapHips = cheap && hips.length === 2;
  // A stage can overshoot (too deep a lean drops the shoulder below a level point), so each direction is sampled along its
  // way: the first share that brings the point within easy reach, or else the share that gets closest.
  const STEPS = 8;
  const scan = (dir: Partial<Follow>, thr = easy) => {
    let low = Infinity, at = 1;
    for (let i = 1; i <= STEPS; i++) {
      const d = gap(at01(dir, i / STEPS));
      if (d <= thr) return {done: i, gap: d, at: i / STEPS};
      if (d < low) { low = d; at = i / STEPS; }
    }
    return {done: 0, gap: low, at};
  };
  for (const opts of stages) {
    if (!opts.length) continue;
    let best = opts[0], thr = easy, bs = scan(best);
    if (cheapHips && opts === hips) {
      thr = 0.85 * armLen(b);
      bs = scan(best, thr);
      if (!bs.done) { thr = easy; best = opts[1]; bs = scan(best); }
    } else for (const o of opts.slice(1)) { const r = scan(o); if (r.gap < bs.gap) { bs = r; best = o; } }
    if (!bs.done) { cur = at01(best, bs.at); continue; }
    let lo = (bs.done - 1) / STEPS, hi = bs.done / STEPS;
    for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (gap(at01(best, m)) > thr) lo = m; else hi = m; }
    cur = at01(best, hi);
    break;
  }
  return {body: cur, gap: gap(cur), held};
};

/** What the body does to bring `at` within easy reach, or undefined (see followPlan). */
export const followFor = (env: Env, f: number, side: Side, at: V3, follow = 1, lock: Lock[] = []): Follow | undefined => followPlan(env, f, side, at, follow, lock).body;

/**
 * The error for a target out of reach after every stage Follow may use: what was asked and where, how far short (in the
 * scene's units: metres in a staged scene, px otherwise), and the fix. `limit` is the farthest the wrist goes from the
 * shoulder, head heights.
 */
export const outOfReach = (env: Env, f: number, side: Side, at: V3, plan: Plan, limit: number, o: {call: string; frame: number; follow?: number; lock?: Lock[]; spot: string}): Error => {
  const unit = env.place.cam ? env.place.cam.mph : env.place.scale, u = env.place.cam ? 'm' : 'px', n = (v: number) => Math.max(0.01, +(v * unit).toFixed(2));
  const short = plan.gap - limit, name = side === 'L' ? 'left' : 'right', fol = clamp(o.follow ?? 1), asked = o.lock ?? [];
  const fits = (follow: number, lock: Lock[], auto: boolean) => followPlan(env, f, side, at, follow, lock, auto).gap <= limit + 1e-6;
  const held = plan.held.locks;
  const used = ['shoulder', ...(held.has('chest') ? [] : ['chest']), ...(held.has('hips') ? [] : ['hips']), ...(held.has('feet') || held.has('heels') ? [] : ['toes'])];
  const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  // Locks grouped by their reason: "hips and feet are locked (he is walking)".
  const reasons = [...new Set([...held].map((l) => plan.held.why[l]!))];
  const locked = reasons.map((r) => { const ps = [...held].filter((l) => plan.held.why[l] === r); return `${list(ps)} ${ps.length > 1 || ps[0] !== 'chest' ? 'are' : 'is'} locked (${r})`; });
  const did = fol <= 0 ? 'Follow is off (follow: 0)' : `Follow used ${list(used)}${fol < 1 ? ` at ${fol} of its full help` : ''}${locked.length ? `; ${locked.join('; ')}` : ''}`;
  const auto = [...held].filter((l) => !asked.includes(l));
  let fix: string;
  if (asked.length && fits(fol, [], true)) fix = `unlock ${asked.join(' and ')} (take it out of lock), or move the point closer`;
  else if (auto.length && fits(fol, asked, false)) fix = `${plan.held.why[auto[0]]} and that locks ${auto.join(' and ')}: reach once he is standing and still, or move the point closer`;
  else if (fol < 1 && fits(1, asked, true)) fix = `raise follow (it is ${fol}; 1 lets the body help in full)`;
  else {
    const more = (Math.ceil(n(short) * 10 + 0.5) / 10).toFixed(1);
    fix = auto.length ? `move the point ${more} ${u} closer (${plan.held.why[auto[0]]}, so he cannot walk to it)` : `walk ${more} ${u} closer, or move the point`;
  }
  return new Error(
    `${o.call} at frame ${o.frame}: ${o.spot} is ${n(short)} ${u} out of reach of his ${name} hand${f !== o.frame ? ` (seen at frame ${f})` : ''}. ${did}. ` +
    `The wrist goes at most ${n(limit)} ${u} from the shoulder. Fix: ${fix}.`);
};
