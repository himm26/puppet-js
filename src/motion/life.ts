// Mood and automatic life: breathing, idle sway, eye darts and blinks, so a character is never frozen.

import {Pose, isAngles} from '../body/pose';
import {V2, lerp} from '../math';
import {blink} from '../head/expressions';
import {kf, noise, rand} from './kit';

/** How a mood carries the body. Names: see MOODS; mix two with mixMood. */
export type Mood = {
  /** Chest and shoulders curl forward (+) or lift (-). */
  slump: number;
  /** Head pushed forward. */
  head: number;
  /** Arm swing, x. */
  swing: number;
  /** Foot lift and heel-toe roll in a gait, x (low = feet barely lift and land flat). */
  lift: number;
  /** Gait pace, x (applied to the speed asked for). */
  pace: number;
  /** How often idle fidgets come, x. */
  idle: number;
  /** Weight shifts and breathing size, x. */
  life: number;
};
export type MoodName = 'neutral' | 'tired' | 'alert' | 'heavy';
export const MOODS: Record<MoodName, Mood> = {
  neutral: {slump: 0, head: 0, swing: 1, lift: 1, pace: 1, idle: 1, life: 1},
  tired: {slump: 0.8, head: 0.6, swing: 0.55, lift: 0.55, pace: 0.82, idle: 0.8, life: 1.3},
  alert: {slump: -0.5, head: -0.3, swing: 1.15, lift: 1.1, pace: 1.12, idle: 1.6, life: 0.7},
  heavy: {slump: 0.6, head: 0.4, swing: 0.7, lift: 0.7, pace: 0.85, idle: 0.5, life: 1.5},
};
export const mixMood = (a: Mood, b: Mood, t: number): Mood =>
  Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k as keyof Mood], b[k as keyof Mood], t)])) as unknown as Mood;

/** The mood's carriage on any pose: slumped chest, head forward, shoulders down (or lifted for alert). */
export const moodPose = (p: Pose, m: Mood): Pose => {
  if (m.slump === 0 && m.head === 0) return p;
  return {
    ...p,
    spine: p.spine + 3 * m.slump,
    chest: p.chest + 7 * m.slump,
    neck: p.neck + 5 * m.head + 2 * m.slump,
    head: {...p.head, pitch: p.head.pitch - 7 * m.head - 4 * m.slump},
    shrug: (p.shrug ?? 0) - 0.03 * Math.max(0, m.slump) + 0.02 * Math.max(0, -m.slump),
  };
};

/**
 * How a key is passed. 'flat': arrive and leave at zero speed (a hit pose, a hold). A function: that segment (into
 * this key) is shaped by it instead of the curve, for a move that must end at speed (a fall into a seat, a takeoff).
 */
// ---- Automatic life ----

/** Breathing, weight shift and small head drift, added on top of the body. Pure in the frame number. */
export const life = (p: Pose, f: number, seed: number, breath: number, sway: number, m: Mood = MOODS.neutral): Pose => {
  // Breathing never quite stops, even mid-action.
  breath = Math.max(0.3, breath);
  const ph = f / 105 + 0.5 * noise(f / 170, seed + 7);
  const b = Math.sin(2 * Math.PI * ph) * breath * m.life; // + = breathing in
  // A slow drift of the carriage (settling a little deeper, sitting up again), so a held posture is never still.
  const dr = noise(f / 150, seed + 8) * breath;
  // Weight on one leg (contrapposto), changing now and then: mostly resting on a side, crossing over in a second or so.
  const side = rand(1, seed) < 0.5 ? 1 : -1;
  const w = Math.tanh(3.5 * (noise(f / 260, seed + 1) + 0.35 * side)) * sway * Math.min(1.3, m.life);
  const s2 = noise(f / 75, seed + 2) * sway;
  const drift = Math.max(breath, sway);
  return {
    ...p,
    root: [p.root[0] + 0.02 * s2, p.root[1] + 0.012 * b - 0.025 * Math.abs(w), p.root[2] + 0.1 * w],
    hipRoll: (p.hipRoll ?? 0) + 5 * w,
    chestRoll: (p.chestRoll ?? 0) - 3.5 * w,
    hipYaw: (p.hipYaw ?? 0) + 4 * w,
    spine: p.spine - 0.8 * b + 1.2 * dr,
    chest: p.chest - 2.6 * b + 1.5 * dr,
    neck: p.neck + 2 * b - 1.2 * dr,
    shrug: (p.shrug ?? 0) + 0.012 * Math.max(0, b),
    twist: p.twist + 2.5 * s2 - 3 * w,
    armL: isAngles(p.armL) ? {...p.armL, bend: p.armL.bend + 6 * Math.max(0, w) * sway, out: (p.armL.out ?? 0) - 3 * sway} : p.armL,
    armR: isAngles(p.armR) ? {...p.armR, bend: p.armR.bend + 6 * Math.max(0, -w) * sway + 4 * sway, out: (p.armR.out ?? 0) - 4 * sway} : p.armR,
    head: {
      yaw: p.head.yaw + 3 * noise(f / 60, seed + 3) * drift,
      pitch: p.head.pitch + 2 * noise(f / 70, seed + 4) * drift,
      roll: p.head.roll + 4 * w + 1.5 * noise(f / 90, seed + 5) * drift,
    },
  };
};

/**
 * Idle fidgets under whatever is held: seeded events at gaps that suit the mood (a nod, a head tilt, a sigh, a shift
 * of the hips, a shoulder roll). Pure in the frame. live: how much the body is free to fidget (0..1).
 */
export const idle = (p: Pose, f: number, seed: number, live: number, m: Mood = MOODS.neutral): Pose => {
  if (live <= 0) return p;
  let q = p;
  const gap = (i: number) => (30 + 60 * rand(i, seed + 31)) / Math.max(0.2, m.idle);
  let t = 12 + 30 * rand(0, seed + 30);
  for (let i = 1; t < f + 1; i++) {
    const u = f - t, kind = Math.floor(rand(i, seed + 32) * 5), sg = rand(i, seed + 33) < 0.5 ? -1 : 1;
    if (u < 90) {
      if (kind === 0) {
        const k = kf(u, [[0, 0], [6, 1], [16, 0.3], [26, 0]]) * live;
        q = {...q, head: {...q.head, pitch: q.head.pitch + 7 * k}};
      } else if (kind === 1) {
        const k = kf(u, [[0, 0], [12, 1], [50, 1], [66, 0]]) * live;
        q = {...q, head: {...q.head, roll: q.head.roll + 7 * sg * k, yaw: q.head.yaw + 4 * sg * k}};
      } else if (kind === 2) {
        const inh = kf(u, [[0, 0], [16, 1], [24, 0]]) * live, out = kf(u, [[16, 0], [30, 1], [70, 0.4], [88, 0]]) * live;
        q = {...q, chest: q.chest - 6 * inh + 6 * out, spine: q.spine + 2 * out, shrug: (q.shrug ?? 0) + 0.05 * inh - 0.02 * out,
          head: {...q.head, pitch: q.head.pitch - 4 * inh + 4 * out}, root: [q.root[0], q.root[1] + 0.02 * inh - 0.015 * out, q.root[2]]};
      } else if (kind === 3) {
        const k = kf(u, [[0, 0], [11, 1.08], [18, 1], [70, 1], [88, 0]]) * live;
        q = {...q, root: [q.root[0], q.root[1], q.root[2] + 0.035 * sg * k], hipRoll: (q.hipRoll ?? 0) + 3 * sg * k, chestRoll: (q.chestRoll ?? 0) - 2 * sg * k};
      } else {
        const k = kf(u, [[0, 0], [8, 1], [18, 0]]) * live;
        q = {...q, shrug: (q.shrug ?? 0) + 0.04 * k, chestRoll: (q.chestRoll ?? 0) + 2 * sg * k};
      }
    }
    t += gap(i);
  }
  return q;
};

/** Eye darts (reading, glancing): small steps of the gaze, held 6 to 20 frames. [x, y] to add to lookX / lookY. */
export const darts = (f: number, seed: number, size = 1): V2 => {
  let t = 0, i = 0;
  for (; ; i++) {
    const d = 6 + 14 * rand(i, seed + 41);
    if (t + d > f) break;
    t += d;
  }
  return [0.12 * size * (rand(i, seed + 42) * 2 - 1), 0.06 * size * (rand(i, seed + 43) * 2 - 1)];
};

/** Lid closing (0..1) from blinks at seeded irregular gaps (2 to 5.5 s, sometimes double), plus extra blinks. */
export const blinks = (f: number, seed: number, extra: number[] = []): number => {
  let v = 0;
  for (const a of extra) v = Math.max(v, blink(f, a));
  let t = 10 + rand(0, seed) * 50;
  for (let i = 1; t <= f + 1; i++) {
    v = Math.max(v, blink(f, t));
    if (rand(i, seed + 9) < 0.18) v = Math.max(v, blink(f, t + 7));
    t += 60 + rand(i, seed + 3) * 105;
  }
  return v;
};
