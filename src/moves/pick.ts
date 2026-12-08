// Shipped named moves: pickUp and putDown, one hand or both. See actions/pick.ts for how the beats are built.

import {defineMove} from '../motion/moves';
import type {SideName} from '../motion/timeline';
import {PickOpts, pickTimes} from '../motion/actions/pick';

declare module '../motion/timeline' {
  interface Character {
    /** Pick a thing up off the surface at `from`: reach, grip (what is held changes on that frame), lift. See moves.pickUp. */
    pickUp(side: SideName | 'both', thing: string, o: PickOpts): this;
    /** Set what is held down at `to`: lower, release (what is held changes on that frame), back. See moves.putDown. */
    putDown(side: SideName | 'both', o: PickOpts): this;
  }
}

/**
 * Pick up: the hand (or both) reaches the thing's grip on the surface at `from` (the body helps: it squats for the floor,
 * leans for a table), closes on it, and lifts it in to the carry spot. Beats `reach`, `grip`, `lift`, each taking `dur`
 * and the values the reference lists. Holds the carry pose (give the arm back with rest). The character must know the
 * thing: `kai.things({box})`.
 */
export const pickUp = defineMove('pickUp', (c, side: SideName | 'both', thing: string, o: PickOpts = {}) => { c.armsPickUp(side, thing, o); }, {
  length: (_s: SideName | 'both', _t: string, o?: PickOpts) => pickTimes('pickUp', o ?? {}).length,
  beats: (_s: SideName | 'both', _t: string, o?: PickOpts) => pickTimes('pickUp', o ?? {}).beats,
  keep: true,
  args: "side: 'L' | 'R' | 'both', thing: string, {from, by?, follow?, lock?, look?, reach?, grip?, lift?}",
  about: 'Reach the thing lying at `from`, close the hand on it (what is held changes on the grip beat) and lift it in to the carry spot; both hands for a box.',
});

/**
 * Put down: what is held is lowered to `to`, let go (what is held changes on the `release` beat), and the arm comes
 * back to the body. Beats `lower`, `release`, `back`. The frame's `things` then says where it lies.
 */
export const putDown = defineMove('putDown', (c, side: SideName | 'both', o: PickOpts = {}) => { c.armsPutDown(side, o); }, {
  length: (_s: SideName | 'both', o?: PickOpts) => pickTimes('putDown', o ?? {}).length,
  beats: (_s: SideName | 'both', o?: PickOpts) => pickTimes('putDown', o ?? {}).beats,
  args: "side: 'L' | 'R' | 'both', {to, by?, follow?, lock?, look?, lower?, release?, back?}",
  about: 'Lower what is held to `to`, let go (the held thing changes on the release beat) and bring the arm back; Frame.things says where it lies.',
});
