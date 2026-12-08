import {character, camera, defineMove, kf} from '../../../src/index';
import type {SideName} from '../../../src/index';
import {kai} from '../../../characters/kai';

/** Scratch the head: the hand goes to the top of the head, rubs `rubs` times, comes down. */
const scratch = defineMove('scratch', (c, side: SideName = 'R', rubs = 3) => {
  const g = side === 'L' ? 1 : -1, per = 14;
  c.arm(side, (_u, t, _f) => {
    const up = kf(t, [[0, 0], [16, 1], [16 + rubs * per, 1], [16 + rubs * per + 14, 0]]);
    const rub = Math.sin((2 * Math.PI * (t - 16)) / per) * (up > 0.99 ? 1 : 0);
    return {to: [0.05 + 0.18 * rub, 0.6 * up - 2.2 * (1 - up), g * (0.35 * up + 0.8 * (1 - up))], space: 'head', hand: 'open', exact: true};
  }, {dur: 10});
}, {length: (_side?: SideName, rubs?: number) => 16 + (rubs ?? 3) * 14 + 20});

const stage = camera({horizon: 300});
export const build = () =>
  character(kai, {facing: 90, place: stage.at(kai, [1.0, 3])}).at(10).do(scratch, 'R', 3);
