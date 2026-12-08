// Shipped named move: drink (promoted from the ticket 07 proof; see docs/for-moves.md).

import {defineMove} from '../motion/moves';
import {kf, ease} from '../motion/kit';
import {clamp, V3} from '../math';
import type {SideName} from '../motion/timeline';
import {sideOf} from '../motion/spellings';


/**
 * Drink: raise a held cup to the mouth, tip the head back to sip, lower it again. Ends holding it low, like the
 * built-in one (so it keeps its last pose; give the arm back with rest). `by`: which grip holds the cup; `at`: where
 * the cup meets the head [forward, up, toward the arm side] in head-space.
 */
export const drink = defineMove('drink', (c, side: SideName = 'R', thing: string = 'cup', o: {by?: string; at?: V3} = {}) => {
  const g = sideOf(side, 'drink') === 'L' ? 1 : -1;
  if (o.at !== undefined && !(Array.isArray(o.at) && o.at.length === 3 && o.at.every((x) => Number.isFinite(x)))) throw new Error(`drink() at frame ${c.cursor}: at is where the cup meets the head, [forward, up, toward the arm side] in head-space, three numbers; got ${JSON.stringify(o.at)?.slice(0, 40)}.`);
  const T = {low: 12, up: 30, down: 62, end: 80};
  c.arm(side, (under, t, f, underAt) => {
    const tip = kf(t, [[T.up - 6, 0], [T.up + 6, 1], [T.down - 4, 1], [T.down + 8, 0]]);
    const low = {to: [0.62, -0.95, g * 0.26] as V3, space: 'chest' as const, scaled: [true, true, false] as [boolean, boolean, boolean], pole: [-0.4, -1, g] as V3, hand: {pose: 'grip' as const, wrist: 0}, held: thing, by: o.by, level: 1};
    const mouth = {
      to: (o.at ? [o.at[0], o.at[1], g * o.at[2]] : [0.56, -0.46, g * 0.06]) as V3, space: 'head' as const, pole: [-0.3, -1, g * 1.2] as V3,
      hand: {pose: 'grip' as const, wrist: -10 - 22 * tip}, held: thing, by: o.by,
      head: [-18 * tip, 0, 0] as V3, lids: 0.45 * tip,
      level: 1 - tip, // level up to the lips, then it tips with the hand
      exact: tip, // at the lips the cup goes exactly where the move puts it
    };
    // One curve of progress through the waypoints (0 where the arm was, 1 low in front, 2 at the lips, 3 low again), so
    // the cup passes the low point on its way up without stopping there. The hand follows 3 frames behind.
    const prog = (x: number) => kf(x, [[0, 0], [T.low, 1], [T.up, 2], [T.down, 2], [T.end, 3]]);
    const p = prog(t), ph = prog(t - 3), i = Math.min(2, Math.floor(p));
    const [a, b] = i === 0 ? [underAt(f - t), low] : i === 1 ? [low, mouth] : [mouth, low];
    return {...b, blendFrom: {set: a, w: p - i, hand: clamp(ph - i)}};
  }, {dur: 2});
}, {
  length: 80, keep: true, method: false,
  args: "side: 'L' | 'R' = 'R', thing = 'cup', {by?, at?}", about: 'Raise the held cup to the mouth, tip the head back to sip, lower it again (ends holding it low).',
});
