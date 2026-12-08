// Wave, drink and stir written the simple way: plain `arm` settings at key times with the control's normal blend. No
// hand-made progress, no short keys, no reading of earlier frames. They sit next to the exact versions
// (moves.wave and moves.drink in src/moves) so the sheet can show all three.

import {defineMove, kf} from '../src/index';
import type {SideName} from '../src/index';

type V3 = [number, number, number];
const sideOf = (s: SideName) => (s === 'L' || s === 'left' ? 1 : -1);

/** Wave: the hand goes up beside the head and swings side to side, then the arm drops back. */
export const simpleWave = defineMove('simpleWave', (c, side: SideName = 'R', times = 3) => {
  const g = sideOf(side), per = 12, rise = 11, end = rise + times * per;
  c.arm(side, (_u, t, _f) => {
    const amp = kf(t, [[rise - 2, 0], [rise + 3, 1], [end - 3, 1], [end + 2, 0]]);
    const swing = (lag: number) => Math.sin((2 * Math.PI * (t - rise - lag)) / per) * amp;
    const wv = swing(0), pop = kf(t, [[rise - 4, 0], [rise, 1], [rise + 7, 0]]); // a little overshoot as it arrives
    return {
      to: [0.32 + 0.08 * wv * g, 0.92 + 0.1 * pop - 0.06 * Math.abs(wv), g * (1.02 + 0.26 * wv)], space: 'chest', scaled: true,
      hand: {pose: 'open', wrist: -22 * swing(2.5)}, // the hand trails the arm
      head: [0, 0, -g * 5 * kf(t, [[0, 0], [rise, 1], [end, 1], [end + 10, 0]])],
    };
  }, {dur: rise});
}, {length: (_side?: SideName, times?: number) => 11 + (times ?? 3) * 12});

/** Drink: raise a held cup to the mouth, tip the head back to sip, lower it again. Ends holding it low. */
export const simpleDrink = defineMove('simpleDrink', (c, side: SideName = 'R', thing: string = 'cup') => {
  const g = sideOf(side);
  const low = {to: [0.62, -0.95, g * 0.26] as V3, space: 'chest' as const, scaled: true, hand: 'grip' as const, held: thing, level: 1};
  c.arm(side, low, {dur: 12});
  c.at(12).arm(side, (_u, t, _f) => {
    const tip = kf(t, [[12, 0], [24, 1], [44, 1], [56, 0]]);
    return {to: [0.56, -0.46, g * 0.06], space: 'head', hand: {pose: 'grip', wrist: -10 - 22 * tip}, held: thing, head: [-18 * tip, 0, 0], lids: 0.45 * tip, level: 1 - tip};
  }, {dur: 18});
  c.at(62).arm(side, low, {dur: 18});
}, {length: 80, keep: true});

/**
 * Stir with one hand: the hand goes round in a circle in front of the waist, `turns` times (default 3), then the arm
 * goes back to what the body was doing. 12 frames to come in, 24 per turn. Called as `kai.stir('R', 2)` once
 * playground/stirMove.ts has declared it.
 */
export const stir = defineMove('stir', (c, side: SideName = 'R', turns: number = 3) => {
  const g = -sideOf(side);
  c.arm(side, (_u, t, _f) => {
    const a = (Math.max(0, t - 12) / 24) * Math.PI * 2;
    return {to: [0.66 + 0.26 * Math.cos(a), -0.55 + 0.04 * Math.sin(a), g * (-0.18 + 0.2 * Math.sin(a))], space: 'chest', hand: 'grip', exact: true};
  }, {dur: 12});
}, {length: (_side?: SideName, turns?: number) => 12 + 24 * (turns ?? 3) + 6});
