// Small helpers the moves share. Public package only.

import {kf} from '../../src/index';
import type {Pose, Limb, Timeline} from '../../src/index';

export const TAU = Math.PI * 2;
export const hand = (pose: 'relaxed' | 'open' | 'fist' | 'grip' | 'hold' | 'point', wrist = 0) => ({pose, wrist});

/** A limb `e` of the way (0..1) from what it is doing to `to`: the library blends the two end points, so it never pops. */
export const mixL = (under: Limb, to: Limb, e: number): Limb => (e <= 0 ? under : e >= 1 ? to : {mix: [under, to], t: e});
/** A number `e` of the way from `a` to `b`. */
export const mixN = (a: number, b: number, e: number) => a + (b - a) * e;

/**
 * Lay `fn` over the pose from frame `a` to `b` of the move (frames from its start; `start` is the cursor when the move
 * began). `fn` gets the pose underneath and the frames since `a`, and returns the fields it changes. It is the last word
 * on the pose (not smoothed), so `fn` shapes its own ease with e.g. `kf`.
 */
export const over = (c: Timeline, start: number, a: number, b: number, fn: (p: Pose, t: number) => Partial<Pose>) =>
  c.every((pose, f) => {
    const t = f - start - a;
    return t < 0 || t > b - a ? pose : {...pose, ...fn(pose, t)};
  });

/** 0 -> 1 -> hold -> 0 through four times (frames). */
export const bell = (t: number, a: number, b: number, c: number, d: number) => kf(t, [[a, 0], [b, 1], [c, 1], [d, 0]]);
