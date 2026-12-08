// Points on a hand and on the thing it holds, found in a solved rig without drawing anything: the index fingertip, the
// pinch, or a named point on the held thing (through its grip, tilt and roll). `reach` aims these at its target.

import {V3, mix3} from '../math';
import {Solved} from '../body/skeleton';
import {Side, Hand} from '../body/pose';
import {HANDS, tweak, handFrame} from './hand';
import {Holding, gripOf, gripHand, placeHolding} from './grips';

/** What `with` can name besides a point on the held thing. */
export const HAND_POINTS = ['palm', 'index', 'pinch'] as const;

/**
 * A scene px point [x, y, depth] as a point of the character space the joints are in. fromScene is about the anchor; with a
 * camera the root's ground offset is part of the character space (toScene takes it out), so it is put back: a hand that
 * has walked is not where it was at the start.
 */
export const charAt = (rig: Solved, p: V3): V3 => {
  const q = rig.fromScene(p);
  return rig.place.cam ? [q[0] + rig.pose.root[0], q[1], q[2] + rig.pose.root[2]] : q;
};

/** The hand's shape as it is drawn: the grip's when it holds something, else its pose, with the hand's own changes on top. */
export const shapeOf = (hand: Hand, h: Holding | null, size: number) => {
  const gp = h ? gripOf(h, size) : null, gh = gp ? gripHand(gp.g, gp.d) : null;
  return {shape: tweak(gh ? gh.shape : HANDS[hand.pose], hand.shape), gp, gh};
};

/**
 * Where a point of the hand is in character space: 'palm' (the middle of the palm), 'index' (the fingertip), 'pinch'
 * (between the index and thumb tips), or the name of a point on the held thing (needs `h`).
 */
export const pointIn = (rig: Solved, side: Side, hand: Hand, h: Holding | null, what: string): V3 => {
  const size = rig.body.hand, {shape, gp, gh} = shapeOf(hand, h, size);
  const hf = handFrame(rig, side, shape, size);
  if (what === 'palm') return hf.at(0.5, 0, 0);
  // 'seat': the centre of the held part, where a two-handed hold puts a grip on the thing.
  if (what === 'seat' && gh) return gh.seat(hf);
  if (what === 'index') return hf.tips.f0;
  if (what === 'pinch') return mix3(hf.tips.f0, hf.tips.thumb, 0.5);
  const p = h?.thing.points?.[what];
  if (!p || !gp || !gh) throw new Error(`with '${what}': the hand holds no thing with that point`);
  const pl = placeHolding(rig, side, h!, gp.g, gh.seat(hf), shape), m = pl.m;
  return charAt(rig, [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5], pl.z]);
};

/**
 * Where the held thing's drawing origin is, in the scene's px [x, y, depth] (how the drawing is placed in the hand), and
 * whether the hand draws it mirrored (the handle of a mug on the other side of the cup than the drawing has it).
 */
export const placedIn = (rig: Solved, side: Side, hand: Hand, h: Holding): {at: V3; mirror: boolean} => {
  const size = rig.body.hand, {shape, gp, gh} = shapeOf(hand, h, size);
  const hf = handFrame(rig, side, shape, size), pl = placeHolding(rig, side, h, gp!.g, gh!.seat(hf), shape), m = pl.m;
  return {at: [m[4], m[5], pl.z], mirror: m[0] * m[3] - m[1] * m[2] < 0};
};
/** Where the held thing's drawing origin is, in the scene's px [x, y, depth]. */
export const originScene = (rig: Solved, side: Side, hand: Hand, h: Holding): V3 => placedIn(rig, side, hand, h).at;
