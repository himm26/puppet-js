// Reactions laid over any pose.

import {Pose, Limb, isAngles} from '../../body/pose';
import {kf} from '../kit';

/**
 * A startle on top of whatever the body is doing: one continuous move. A flinch up and back that peaks in about 4
 * frames, overshoots and recoils a little like a spring, then eases into a held tension that lets go after `hold`
 * frames. The hips go first and each part above follows a fraction of a frame to two frames later, so the body never
 * stops all at once.
 */
export const startle = (p: Pose, t: number, hold = 30): Pose => {
  if (t < -1 || t > hold + 20) return p;
  // An underdamped step (peak about 13% over at 4 frames), sunk to the held level and let go at the end.
  const lvl = (x: number) => kf(x, [[0, 1], [5, 1], [16, 0.62], [hold, 0.55], [hold + 16, 0]]);
  const w = Math.PI / 4, tau = 2;
  const K = (d: number) => {
    const x = t - d;
    if (x <= 0) return 0;
    return (1 - Math.exp(-x / tau) * (Math.cos(w * x) + Math.sin(w * x) / (tau * w))) * lvl(x);
  };
  // The jolt: a quick smooth pulse (peak 1 at 2.5 frames), gone by about 10.
  const J = (d: number) => {
    const x = Math.max(0, t - d) / 2.5;
    return x * x * Math.exp(2 * (1 - x));
  };
  const kh = K(0), ks = K(0.5), kc = K(1), kn = K(1.5), kd = K(2), ka = K(1.5), j = J(0), jh = J(1);
  const arm = (l: Limb, k: number): Limb => (isAngles(l) ? {...l, up: l.up + 12 * k, bend: l.bend + 25 * k} : l);
  return {
    ...p,
    root: [p.root[0] - 0.05 * kh, p.root[1] + 0.05 * j + 0.015 * kh, p.root[2]],
    pelvis: p.pelvis - 5 * kh,
    spine: p.spine - 3 * ks,
    chest: p.chest - 7 * kc,
    neck: p.neck - 6 * kn,
    head: {...p.head, pitch: p.head.pitch - 6 * jh - 3 * kd},
    shrug: (p.shrug ?? 0) + 0.08 * ka,
    armL: arm(p.armL, ka),
    armR: arm(p.armR, K(2)),
    // The jolt draws the body up thin for a moment.
    stretch: (p.stretch ?? 1) + 0.04 * j,
    squash: [(p.squash?.[0] ?? 1) / (1 + 0.03 * j), (p.squash?.[1] ?? 1) * (1 + 0.03 * j)],
  };
};
