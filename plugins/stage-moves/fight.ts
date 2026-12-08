// Fighting moves from a bladed guard: punches, a kick, a block, a dodge and a combo. `guard` steps into the stance and
// every other move starts and ends in it, so they chain without a stand-up between; `relax` eases back out. Each move is
// a layer over the pose (every), the punches also drive the arm to a point in front of the chest. Public calls only.

import {defineMove, kf} from '../../src/index';
import type {SideName, Pose, Limb, Timeline} from '../../src/index';
import {TAU, hand, mixL, mixN, over} from './util';

const GUARD: Record<'L' | 'R', Limb> = {L: {up: 98, bend: 112, out: 8}, R: {up: 84, bend: 122, out: 4}};
const side = (s: SideName) => (s === 'L' || s === 'left' ? 'L' : 'R') as 'L' | 'R';

/** The guard `e` of the way in (0 = as he was, 1 = in the stance): knees bent, hips bladed, fists up, a small bounce. */
const stance = (c: Timeline, p: Pose, e: number, t: number, bounce = 0.05): Pose => {
  const {ankle, shin, thigh} = c.body, standH = ankle + shin + thigh, bob = bounce * Math.sin((TAU * t) / 22);
  return {
    ...p,
    root: [mixN(p.root[0], 0, e), mixN(p.root[1], -(0.26 + bob), e), p.root[2]],
    legL: mixL(p.legL, {to: [0.5, -standH + 0.26, 0.3], space: 'hip'}, e), legR: mixL(p.legR, {to: [-0.42, -standH + 0.26, -0.3], space: 'hip'}, e),
    hipYaw: mixN(p.hipYaw ?? 0, 32, e), twist: mixN(p.twist, -22, e), chest: mixN(p.chest, 8, e), spine: mixN(p.spine, 4, e), neck: mixN(p.neck, -3, e), pelvis: mixN(p.pelvis, 4, e),
    head: {yaw: mixN(p.head.yaw, -14, e), pitch: mixN(p.head.pitch, 6, e), roll: mixN(p.head.roll, 0, e)},
    armL: mixL(p.armL, GUARD.L, e), armR: mixL(p.armR, GUARD.R, e), handL: e > 0.5 ? hand('fist') : p.handL, handR: e > 0.5 ? hand('fist') : p.handR,
  };
};
const root = (p: Pose, dx: number, dy: number, dz = 0): [number, number, number] => [p.root[0] + dx, p.root[1] + dy, p.root[2] + dz];

/** Guard: step into a fighting stance (12 frames) and bounce on the spot until `len`. It stays on after: end a fight with relax(). */
export const guard = defineMove('guard', (c, len: number = 40) => {
  const start = c.cursor;
  over(c, start, 0, len, (p, t) => stance(c, p, kf(t, [[0, 0], [12, 1]]), t));
  c.face('effort', {dur: 12});
}, {length: (len?: number) => len ?? 40, keep: true, args: 'len = 40', about: 'A bladed fighting stance with fists up and a small bounce (stays on until relax).'});

/** Relax: ease out of the guard into whatever the body was doing (14 frames). */
export const relax = defineMove('relax', (c) => {
  const start = c.cursor;
  over(c, start, 0, 14, (p, t) => stance(c, p, kf(t, [[0, 1], [14, 0]]), t));
  c.face('neutral', {dur: 14});
}, {length: 14, args: '', about: 'Ease out of the guard.'});

const PUNCH = {wind: 4, hit: 8, hold: 10, back: 18};
const punch = (name: 'jab' | 'cross', who: 'L' | 'R', power: number, about: string) =>
  defineMove(name, (c, o: {high?: number} = {}) => {
    const start = c.cursor, g = who === 'L' ? 1 : -1, high = o.high ?? 0.12;
    over(c, start, 0, PUNCH.back + 6, (p, t) => {
      const sw = kf(t, [[0, 0], [PUNCH.wind, -0.35], [PUNCH.hit, 1], [PUNCH.hold, 1], [PUNCH.back, 0]]), b = stance(c, p, 1, t, 0.02);
      const x = kf(t, [[0, 0.9], [PUNCH.wind, 0.75], [PUNCH.hit, 2.0], [PUNCH.hold, 2.0], [PUNCH.back, 0.9]]);
      const y = kf(t, [[0, 0.5], [PUNCH.hit, 0.5 + 2 * high], [PUNCH.back, 0.5]]), z = g * kf(t, [[0, 0.5], [PUNCH.hit, 0.12], [PUNCH.back, 0.5]]);
      const fist: Limb = {to: [x, y, z], space: 'chest'};
      return {...b, [who === 'L' ? 'armL' : 'armR']: fist, [who === 'L' ? 'handL' : 'handR']: hand('fist'),
        hipYaw: (b.hipYaw ?? 0) - g * power * 26 * sw, twist: b.twist - g * power * 20 * sw, chest: b.chest + 6 * power * sw, root: root(b, 0.1 * power * sw, 0),
        head: {...b.head, yaw: b.head.yaw + g * power * 6 * sw}};
    });
  }, {length: PUNCH.back + 6, args: '{high = 0.12}', about});

/** Jab: the lead hand, quick and straight, little body in it. */
export const jab = punch('jab', 'L', 0.5, 'A quick straight punch with the lead hand.');
/** Cross: the rear hand, thrown with the hips and shoulders. */
export const cross = punch('cross', 'R', 1, 'A straight punch with the rear hand, thrown with the hips.');

/** Kick: a front kick with `side` (default the rear leg): knee up, leg snapped out, back to the stance. */
export const kick = defineMove('kick', (c, s: SideName = 'R', high: number = 1) => {
  const start = c.cursor, w = side(s), g = w === 'L' ? 1 : -1;
  over(c, start, 0, 32, (p, t) => {
    const b = stance(c, p, 1, t, 0.015), k = kf(t, [[0, 0], [8, 1], [14, 1], [26, 0]]), ext = kf(t, [[0, 0], [8, 0], [13, 1], [16, 1], [26, 0]]);
    const leg: Limb = {up: 18 + (88 * high - 18) * k, bend: 20 + 105 * (k - ext) + 4 * ext, out: 16 * k};
    return {...b, [w === 'L' ? 'legL' : 'legR']: leg, chest: b.chest - 12 * k, spine: b.spine - 4 * k, neck: b.neck + 6 * k, hipYaw: (b.hipYaw ?? 0) - g * 14 * k,
      root: root(b, -0.1 * k, 0.12 * k), armL: mixL(GUARD.L, {up: 70, bend: 100, out: 40}, k), armR: mixL(GUARD.R, {up: 40, bend: 110, out: 40}, k)};
  });
}, {length: 32, args: "side = 'R', high = 1", about: 'A front kick: knee up, leg snapped out, back to the stance.'});

/** Block: arms up in front of the face, knees bent, head tucked, a small flinch back from the hit. */
export const block = defineMove('block', (c, len: number = 26) => {
  const start = c.cursor;
  over(c, start, 0, len + 6, (p, t) => {
    const e = kf(t, [[0, 0], [4, 1], [len - 4, 1], [len + 6, 0]]), b = stance(c, p, 1, t, 0.01), jolt = kf(t, [[0, 0], [2, 1], [8, 0.35], [len, 0.25]]);
    return {...b, chest: b.chest + 10 * e, neck: b.neck + 12 * e, head: {...b.head, pitch: b.head.pitch + 12 * e}, root: root(b, -0.12 * jolt, -0.06 * e),
      armL: mixL(GUARD.L, {up: 125, bend: 138, out: -6}, e), armR: mixL(GUARD.R, {up: 118, bend: 140, out: -6}, e)};
  });
}, {length: (len?: number) => (len ?? 26) + 6, args: 'len = 26', about: 'Arms up over the face, head tucked, a small flinch back from the hit.'});

/** Dodge: weave under a punch to `side`: the knees drop, the body bends away, the fists stay up. */
export const dodge = defineMove('dodge', (c, s: SideName = 'L') => {
  const start = c.cursor, g = side(s) === 'L' ? 1 : -1;
  over(c, start, 0, 26, (p, t) => {
    const e = kf(t, [[0, 0], [6, 1], [12, 1], [22, 0]]), b = stance(c, p, 1, t, 0.01);
    return {...b, root: root(b, -0.06 * e, -0.3 * e, g * 0.2 * e), chestRoll: -g * 22 * e, hipRoll: g * 8 * e, spine: b.spine + 10 * e, neck: b.neck + 6 * e,
      head: {...b.head, pitch: b.head.pitch + 8 * e, roll: -g * 8 * e}};
  });
}, {length: 26, args: "side = 'L'", about: 'Weave under a punch: knees drop, body bends away, fists stay up.'});

/** Combo: guard, jab, jab, cross, front kick, then relax. */
export const combo = defineMove('combo', (c) => {
  c.do(guard, 22);
  c.do(jab);
  c.do(jab);
  c.do(cross);
  c.do(kick, 'R');
  c.do(relax);
}, {length: () => 22 + 24 + 24 + 24 + 32 + 14, args: '', about: 'Guard, jab, jab, cross, front kick, then relax.'});
void hand;
