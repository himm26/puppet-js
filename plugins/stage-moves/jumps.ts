// Five jump styles built on the library's jump(): its five beats keep their own lengths, and a layer over the air beat
// adds what the style needs (legs, arms, a spin). Only public calls: jump, every, arm.

import {defineMove, kf} from '../../src/index';
import type {Pose, Timeline, Limb} from '../../src/index';
import {hand, mixL, mixN, over} from './util';

type Over = (p: Pose, e: number, s: number, h: number) => Partial<Pose>;
type Style = {
  height: number; forward: number; crouch: number; push: number; air: number; land: number; recover: number;
  /** The change over the air beat: `e` 0..1 eased in and out, `s` the share of the air gone. */
  over: Over;
  /** Values for the jump's own beats (a deeper land, say). */
  beats?: Partial<Record<'crouch' | 'push' | 'air' | 'land' | 'recover', object>>;
};
const total = (st: Style) => st.crouch + st.push + st.air + st.land + st.recover;
const L = (up: number, bend: number, out = 0): Limb => ({up, bend, out});

const run = (c: Timeline, st: Style, height?: number, forward?: number) => {
  const start = c.cursor, {ankle, shin, thigh} = c.body, h = ankle + shin + thigh;
  c.jump({
    height: height ?? st.height, forward: forward ?? st.forward,
    crouch: {dur: st.crouch, ...st.beats?.crouch}, push: {dur: st.push, ...st.beats?.push},
    air: {dur: st.air, ...st.beats?.air}, land: {dur: st.land, ...st.beats?.land}, recover: {dur: st.recover, ...st.beats?.recover},
  });
  const a = st.crouch + st.push;
  over(c, start, a - 2, a + st.air + 2, (p, t) => {
    const T = st.air + 4, e = kf(t, [[0, 0], [T * 0.2, 1], [T * 0.8, 1], [T, 0]]);
    return e < 0.002 ? {} : st.over(p, e, Math.min(1, Math.max(0, (t - 2) / st.air)), h);
  });
};

const STAR: Style = {
  height: 1.15, forward: 0, crouch: 9, push: 4, air: 17, land: 5, recover: 14,
  over: (p, e, _s, h) => ({
    armL: mixL(p.armL, L(170, 8, 62), e), armR: mixL(p.armR, L(170, 8, 62), e),
    legL: mixL(p.legL, {to: [0, -h + 0.5, 0.85], space: 'hip'}, e), legR: mixL(p.legR, {to: [0, -h + 0.5, -0.85], space: 'hip'}, e),
    handL: hand('open'), handR: hand('open'), chest: p.chest - 6 * e, neck: p.neck - 6 * e,
  }),
};
/** Star jump: arms and legs thrown out wide at the top, back together on the landing. */
export const starJump = defineMove('starJump', (c, height?: number) => run(c, STAR, height), {length: () => total(STAR), args: 'height = 1.15', about: 'Jump with arms and legs thrown wide at the top.'});

const TUCK: Style = {
  height: 1.35, forward: 0, crouch: 11, push: 4, air: 20, land: 6, recover: 15,
  over: (p, e) => ({
    legL: mixL(p.legL, L(100, 125, 4), e), legR: mixL(p.legR, L(100, 125, 4), e), armL: mixL(p.armL, L(55, 100, 4), e), armR: mixL(p.armR, L(55, 100, 4), e),
    handL: hand('grip'), handR: hand('grip'), spine: p.spine + 14 * e, chest: p.chest + 14 * e, neck: p.neck + 10 * e,
  }),
};
/** Tuck jump: both knees pulled up to the chest at the top, hands on the shins. */
export const tuckJump = defineMove('tuckJump', (c, height?: number) => run(c, TUCK, height), {length: () => total(TUCK), args: 'height = 1.35', about: 'Jump with both knees pulled up to the chest.'});

const SPIN: Style = {
  height: 1.2, forward: 0, crouch: 9, push: 4, air: 22, land: 6, recover: 15,
  over: (p, e, s) => ({
    facing: p.facing - 360 * kf(s, [[0, 0], [0.1, 0.03], [0.9, 0.97], [1, 1]]),
    armL: mixL(p.armL, L(45, 100, 6), e), armR: mixL(p.armR, L(45, 100, 6), e),
    legL: mixL(p.legL, L(10, 28, 2), e), legR: mixL(p.legR, L(10, 38, 2), e), handL: hand('fist'), handR: hand('fist'), stretch: mixN(p.stretch ?? 1, 1.04, e),
  }),
};
/** Spin jump: a full turn in the air through the camera side, arms drawn in tight. */
export const spinJump = defineMove('spinJump', (c, height?: number) => run(c, SPIN, height), {length: () => total(SPIN), args: 'height = 1.2', about: 'Jump with a full 360-degree turn in the air.'});

const SPLIT: Style = {
  height: 1.0, forward: 1.1, crouch: 10, push: 4, air: 18, land: 7, recover: 16,
  over: (p, e) => ({
    legL: mixL(p.legL, L(82, 4, 6), e), legR: mixL(p.legR, L(-60, 18, 6), e), armL: mixL(p.armL, L(95, 6, 60), e), armR: mixL(p.armR, L(95, 6, 60), e),
    handL: hand('open'), handR: hand('open'), chest: p.chest - 4 * e, neck: p.neck - 4 * e,
  }),
};
/** Split leap: forward over a short distance, one leg stretched ahead and one behind, arms out. */
export const splitLeap = defineMove('splitLeap', (c, height?: number, forward?: number) => run(c, SPLIT, height, forward), {length: () => total(SPLIT), args: 'height = 1.0, forward = 1.1', about: 'Leap forward in a split, one leg ahead and one behind.'});

const HERO: Style = {
  height: 1.05, forward: 0.4, crouch: 9, push: 4, air: 15, land: 9, recover: 30,
  over: (p, e) => ({
    legL: mixL(p.legL, L(30, 50, 4), e), legR: mixL(p.legR, L(20, 70, 4), e), armL: mixL(p.armL, L(140, 20, 30), e), armR: mixL(p.armR, L(100, 30, 20), e),
    handL: hand('fist'), handR: hand('fist'), spine: p.spine + 12 * e, chest: p.chest + 8 * e,
  }),
  beats: {land: {root: -0.85, spine: 24, chest: 12, neck: -20, squash: 0.08}, recover: {root: -0.7}},
};
/** Hero landing: a short drop, arms wide on the way down, then deep onto one fist, held for a beat. */
export const heroLand = defineMove('heroLand', (c, height?: number) => {
  run(c, HERO, height);
  const a = HERO.crouch + HERO.push + HERO.air;
  c.at(a).arm('R', (_u, t, _f) => ({to: [0.55, -0.96 + 0.05 * Math.min(1, t / 4), -0.15], space: 'chest', hand: 'fist', exact: true}), {dur: 6});
  c.at(a + HERO.land + 18).arm('R', {up: 4, bend: 14, out: 7}, {dur: 12});
}, {length: () => total(HERO), args: 'height = 1.05', about: 'A drop with the arms wide, then deep onto one fist, held for a beat.'});
