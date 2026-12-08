// Shipped named move: wave (promoted from the ticket 07 proof; see docs/for-moves.md).

import {defineMove} from '../motion/moves';
import {kf, ease} from '../motion/kit';
import {clamp} from '../math';
import type {SideName} from '../motion/timeline';
import {sideOf} from '../motion/spellings';

const PER = 12, RISE = 11, BACK = 16;

/** Wave: the hand goes up beside the head (overshoots, settles), swings side to side, then the arm drops back. */
export const wave = defineMove('wave', (c, side: SideName = 'R', times = 3) => {
  const g = sideOf(side, 'wave') === 'L' ? 1 : -1;
  const end = RISE + times * PER;
  c.arm(side, (under, t, f, underAt) => {
    const amp = kf(t, [[RISE - 2, 0], [RISE + 3, 1], [end - 3, 1], [end + 2, 0]]);
    const wv = Math.sin((2 * Math.PI * (t - RISE)) / PER) * amp;
    const trail = Math.sin((2 * Math.PI * (t - RISE - 2.5)) / PER) * amp;
    const pop = kf(t, [[RISE - 4, 0], [RISE, 1], [RISE + 7, 0]]);
    const up = {
      to: [0.32 + 0.08 * wv * g, 0.92 + 0.1 * pop - 0.06 * Math.abs(wv), g * (1.02 + 0.26 * wv)] as [number, number, number],
      space: 'chest' as const, scaled: true, pole: [-0.2, -1, g * 0.9] as [number, number, number],
      head: [0, 0, -g * 5 * kf(t, [[0, 0], [RISE, 1], [end, 1], [end + 10, 0]])] as [number, number, number],
      hand: {pose: 'open' as const, wrist: -22 * trail},
    };
    // Coming up from the arm as it was at the call, the hand following two frames behind.
    if (t < RISE) return {...up, blendFrom: {set: underAt(f - t), w: kf(t, [[0, 0], [RISE, 1]]), hand: kf(t - 2, [[0, 0], [RISE, 1]])}};
    // The arm drops back to what is underneath over 16 frames, the hand 3 behind.
    return t < end ? up : {...under, blendFrom: {set: up, w: ease.inOut(clamp((t - end) / BACK)), hand: ease.inOut(clamp((t - end - 3) / BACK))}};
  }, {dur: 2});
}, {
  length: (_side?: SideName, times?: number) => RISE + (times ?? 3) * PER + BACK, keep: true, method: false,
  args: "side: 'L' | 'R' = 'R', times = 3", about: 'Raise the hand beside the head, swing it side to side `times`, then the arm drops back (holds that pose; rest() hands it to the body).',
});
