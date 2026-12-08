// Three dances as named moves. Each is one pose function over time (the body) plus the arms inside it: knees by
// lowering the hips over the planted feet, the rest by angles, so they run on any ground. Only public calls.

import {defineMove, kf} from '../../src/index';
import {TAU, hand} from './util';

const env = (t: number, len: number, r = 10) => kf(t, [[0, 0], [r, 1], [len - r, 1], [len, 0]]);

/**
 * Groove: a relaxed two-step bounce. The knees give on every beat, the shoulders roll against the hips, the head
 * nods, the elbows swing. `beats` beats of `beat` frames (default 8 of 18, about 100 bpm).
 */
export const groove = defineMove('groove', (c, beats: number = 8, beat: number = 18) => {
  const len = beats * beat;
  c.pose((u, t, _f) => {
    const e = env(t, len), ph = (TAU * t) / beat, sw = Math.sin(ph / 2);
    return {
      root: [u.root[0], u.root[1] - e * (0.12 + 0.09 * (0.5 + 0.5 * Math.cos(ph))), u.root[2] + e * 0.05 * sw],
      hipRoll: 7 * e * sw, hipYaw: 10 * e * sw, chestRoll: -6 * e * sw, twist: -12 * e * sw, chest: 4 * e, neck: 4 * e * Math.cos(ph),
      head: {yaw: 6 * e * sw, pitch: 5 * e * Math.cos(ph), roll: 5 * e * sw},
      armL: {up: 8 + 34 * Math.sin(ph / 2 + 0.6) * e, bend: 62 + 20 * Math.cos(ph) * e, out: 16}, armR: {up: 8 - 34 * Math.sin(ph / 2 + 0.6) * e, bend: 62 - 20 * Math.cos(ph) * e, out: 16},
      handL: hand('relaxed'), handR: hand('relaxed'),
    };
  });
  c.face({smile: 0.5}, {dur: 20});
}, {length: (beats?: number, beat?: number) => (beats ?? 8) * (beat ?? 18) + 12, args: 'beats = 8, beat = 18', about: 'A relaxed two-step bounce with a shoulder roll and head nod.'});

/**
 * Disco: the pose from Saturday Night Fever: one arm points up across the body, the hand on the other hip, the hips
 * tip toward the pointing side; then the arm swings down across to the opposite hip and the sides swap. `points` swings.
 */
export const disco = defineMove('disco', (c, points: number = 4, beat: number = 22) => {
  const len = points * beat;
  c.pose((u, t, _f) => {
    const e = env(t, len, 8), cyc = t / beat, up = 0.5 - 0.5 * Math.cos(Math.PI * 2 * cyc * 0.5 + 0 ), side = Math.sin(Math.PI * cyc);
    const s = Math.sign(side) || 1, a = Math.abs(side), hold = Math.pow(a, 0.5);
    void up;
    // lead arm: from the opposite hip (down across) up to the sky and back; the other hand rests on the hip
    const lead = {up: 25 + 140 * hold, bend: 6 + 14 * (1 - hold), out: 8 + 40 * hold};
    const hip = {up: 28, bend: 128, out: 34};
    const A = s > 0 ? lead : hip, B = s > 0 ? hip : lead;
    return {
      root: [u.root[0], u.root[1] - e * 0.1, u.root[2]],
      hipRoll: -9 * e * side, hipYaw: 8 * e * side, chestRoll: 8 * e * side, twist: -14 * e * side, chest: -3 * e, neck: -4 * e,
      head: {yaw: 6 * e * side, pitch: -4 * e, roll: 4 * e * side},
      armL: A, armR: B, handL: s > 0 ? hand('point') : hand('fist'), handR: s > 0 ? hand('fist') : hand('point'),
    };
  });
  c.face({smile: 0.4}, {dur: 14});
}, {length: (points?: number, beat?: number) => (points ?? 4) * (beat ?? 22) + 10, args: 'points = 4, beat = 22', about: 'Point to the sky and across to the hip, swapping sides each time.'});

/**
 * Robot: stiff, snapped poses held for a beat each: the head turns in clicks, the arms square to right angles, the
 * body stays upright. `steps` snaps of `hold` frames (default 8 of 7).
 */
export const robot = defineMove('robot', (c, steps: number = 8, hold: number = 7) => {
  const len = steps * hold;
  const poses = [
    {armL: {up: 90, bend: 90, out: 6}, armR: {up: 4, bend: 8, out: 6}, yaw: 0},
    {armL: {up: 90, bend: 90, out: 6}, armR: {up: 90, bend: 90, out: 6}, yaw: -35},
    {armL: {up: 4, bend: 8, out: 6}, armR: {up: 90, bend: 90, out: 6}, yaw: -35},
    {armL: {up: 90, bend: 0, out: 6}, armR: {up: 90, bend: 0, out: 6}, yaw: 35},
    {armL: {up: 90, bend: 90, out: 90}, armR: {up: 90, bend: 90, out: 90}, yaw: 35},
    {armL: {up: 160, bend: 0, out: 6}, armR: {up: 4, bend: 8, out: 6}, yaw: 0},
  ];
  const nums = (a: {up: number; bend: number; out: number}, b: {up: number; bend: number; out: number}, w: number) => ({up: a.up + (b.up - a.up) * w, bend: a.bend + (b.bend - a.bend) * w, out: a.out + (b.out - a.out) * w});
  c.pose((u, t, _f) => {
    const e = env(t, len, 6), k = Math.floor(t / hold), w = kf(t - k * hold, [[0, 0], [2, 1]]);
    const a = poses[k % poses.length], b = poses[(k + 1) % poses.length], pa = poses[(k + poses.length - 1) % poses.length];
    void b;
    return {
      armL: nums(pa.armL, a.armL, w), armR: nums(pa.armR, a.armR, w),
      head: {yaw: (pa.yaw + (a.yaw - pa.yaw) * w) * e, pitch: 0, roll: 0},
      chest: 0, spine: 0, neck: 0, twist: 0, root: [u.root[0], u.root[1] - 0.03 * e, u.root[2]],
      handL: hand('open'), handR: hand('open'),
    };
  });
  c.face('neutral', {dur: 6});
}, {length: (steps?: number, hold?: number) => (steps ?? 8) * (hold ?? 7) + 8, args: 'steps = 8, hold = 7', about: 'Stiff snaps: the head clicks round, the arms square to right angles.'});
