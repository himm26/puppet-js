// Moonwalk: the body glides backward while the legs run a forward-walk cycle. The glide is the library's own walk
// (it carries the hips along the ground); the body is turned round over it and the legs are drawn in hip space, so the
// same move works on any ground and in a flat or a camera scene. Only public calls: walk, stand, pose.

import {defineMove, kf} from '../../src/index';

const TAU = Math.PI * 2;

/**
 * Moonwalk for `frames` frames at the walk's `speed` (0.3..2, default 0.55): he turns his back to where he is going,
 * glides that way, and the stand at the end brings him to rest. One leg cycle (two steps) takes `cycle` frames.
 * Called as `kai.moonwalk(90)` once declared (see types.d.ts).
 */
export const moonwalk = defineMove('moonwalk', (c, frames: number = 90, speed: number = 0.55, cycle: number = 26) => {
  const {ankle, shin, thigh} = c.body, standH = ankle + shin + thigh;
  const R = 14; // frames to turn in and out
  c.walk({steps: 99, speed});
  c.look({yaw: 0, pitch: -4}, {head: 1}); // the head stays with the body, not with where the glide goes
  c.pose((u, t, _f) => {
    const e = kf(t, [[0, 0], [R, 1], [frames - R, 1], [frames + 6, 0]]);
    const ph = (side: 0 | 1) => (((t - R) / cycle + side * 0.5) % 1 + 1) % 1;
    const leg = (side: 0 | 1, z: number) => {
      const p = ph(side), stance = p < 0.5;
      const q = stance ? p / 0.5 : (p - 0.5) / 0.5;
      const x = stance ? 0.5 * (1 - 2 * q) : 0.5 * (2 * q - 1); // flat foot slides back; the other foot comes forward on its toes
      const lift = stance ? 0 : 0.1 + 0.16 * Math.sin(Math.PI * q);
      const toe = stance ? 0 : 38 * Math.sin(Math.PI * Math.min(1, q * 1.6));
      return {to: [e * x, -standH + e * (lift + 0.07 * toe / 38), z] as [number, number, number], space: 'hip' as const, toe: e * toe};
    };
    const L = leg(0, 0.27), R2 = leg(1, -0.27);
    const bob = -0.035 * e * (0.5 + 0.5 * Math.cos(2 * TAU * (t - R) / cycle));
    const sw = Math.sin(TAU * (t - R) / cycle);
    return {
      facing: u.facing - 180 * e,
      root: [u.root[0], u.root[1] + bob, u.root[2]],
      legL: {to: L.to, space: L.space}, legR: {to: R2.to, space: R2.space},
      footL: L.toe, footR: R2.toe,
      spine: 3 * e, chest: -5 * e, twist: 7 * sw * e, chestRoll: 2.5 * sw * e,
      armL: {up: 10 + 16 * sw, bend: 75, out: 14}, armR: {up: 10 - 16 * sw, bend: 75, out: 14},
      handL: {pose: 'open', wrist: 0}, handR: {pose: 'open', wrist: 0},
    };
  });
  c.at(frames).stand();
  c.at(frames + 8).look(null);
}, {length: (frames?: number) => (frames ?? 90) + 24, args: 'frames = 90, speed = 0.55, cycle = 26', about: 'Glide backward with a forward-walk leg cycle: flat foot slides, the other rises on its toes.'});
