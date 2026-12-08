// Shipped named moves: press, write, unlock. See actions/touch.ts for how the beats are built.

import {defineMove} from '../motion/moves';
import type {SideName} from '../motion/timeline';
import {TouchOpts, touchTimes} from '../motion/actions/touch';

declare module '../motion/timeline' {
  interface Character {
    /** Press a button at `at` with the index fingertip: reach, push, back. See moves.press. */
    press(side: SideName, o: TouchOpts): this;
    /** Write with the held pen on the surface `on`: reach, write, back. See moves.write. */
    write(side: SideName, thing: string, o: TouchOpts): this;
    /** Unlock with the held key at the lock `at`: reach, insert, turn, pull, back. See moves.unlock. */
    unlock(side: SideName, thing: string, o: TouchOpts): this;
  }
}

/**
 * Press a button: the index fingertip goes to `at` (the finger points), pushes in about a centimetre along the line from his
 * shoulder and out again, and the arm comes back. Beats `reach`, `push`, `back`. He looks at the button.
 */
export const press = defineMove('press', (c, side: SideName, o: TouchOpts = {}) => { c.armsPress(side, o); }, {
  length: (_s: SideName, o?: TouchOpts) => touchTimes('press', o ?? {}).length,
  beats: (_s: SideName, o?: TouchOpts) => touchTimes('press', o ?? {}).beats,
  args: "side: 'L' | 'R', {at, follow?, lock?, look?, reach?, push?, back?}",
  about: 'Press the button at `at` with the index fingertip: reach, push in about a centimetre and out, back.',
});

/**
 * Write with the held pen: the tip (its `tip` point) goes to the surface `on.at`, tilted 60 degrees, traces a line of small loops
 * along `on.along` in the surface's plane, and the hand lifts away. The wrist rests near the surface (`heel`, cm) and the other hand lies on the paper (`other`: 'paper' | 'rest' | false). `on`: {at, along?, normal?}. The character must know the pen
 * (`kai.things({pen})`, with `points: {tip}`) and hold it. Beats `reach`, `write`, `back`.
 */
export const write = defineMove('write', (c, side: SideName, thing: string, o: TouchOpts = {}) => { c.armsWrite(side, thing, o); }, {
  length: (_s: SideName, _t: string, o?: TouchOpts) => touchTimes('write', o ?? {}).length,
  beats: (_s: SideName, _t: string, o?: TouchOpts) => touchTimes('write', o ?? {}).beats,
  args: "side: 'L' | 'R', thing: string, {on: {at, along?, normal?}, by?, point?, angle?, follow?, lock?, look?, reach?, write?, back?}",
  about: 'Write with the held pen: the tip goes to the surface `on`, traces small loops along a line in its plane, the hand lifts away.',
});

/**
 * Unlock with the held key: the key tip goes to the lock `at`, pushes in along its axis, turns 90 degrees and back, and comes
 * out. The character must know the key (`points: {tip}`) and hold it. Beats `reach`, `insert`, `turn`, `pull`, `back`.
 */
export const unlock = defineMove('unlock', (c, side: SideName, thing: string, o: TouchOpts = {}) => { c.armsUnlock(side, thing, o); }, {
  length: (_s: SideName, _t: string, o?: TouchOpts) => touchTimes('unlock', o ?? {}).length,
  beats: (_s: SideName, _t: string, o?: TouchOpts) => touchTimes('unlock', o ?? {}).beats,
  args: "side: 'L' | 'R', thing: string, {at, by?, point?, angle?, follow?, lock?, look?, reach?, insert?, turn?, pull?, back?}",
  about: 'Unlock with the held key: tip to the lock, in along its axis, turn 90 degrees and back, out, back.',
});
