// Hair styles, by name. Each style is plain data: a hairline (front, sides, back), volume, and its locks (see
// hair/locks.ts for how a lock is drawn). Add a style here and every character can use it.

import {HeadShape, Clump} from '../../types';
import {hash} from '../../math';

export type HairFields = Pick<HeadShape, 'hairFront' | 'hairBack' | 'puff' | 'clumps'> &
  Partial<Pick<HeadShape, 'hairSide' | 'hairArch' | 'bun' | 'tie' | 'combed' | 'temple' | 'sideburn'>>;
export type HairStyle = 'short' | 'wisps' | 'bob' | 'long' | 'ponytail' | 'bun' | 'side-part' | 'waves' | 'buzz' | 'crew' | 'curly';

/** A hair lock: where it grows (az, el in degrees), length, width, lift off the head, sweep and curl. */
export const lock = (az: number, el: number, len: number, w: number, lift = 0.1, sweep = 0, curl = 0, more: Partial<Clump> = {}): Clump =>
  ({az, el, len, w, lift, sweep, curl, ...more});
const C = (az: number, el: number, len: number, w: number, lift = 0.12, sweep = 0, curl = 0, more: Partial<Clump> = {}) =>
  lock(az, el, len, w, lift, sweep, curl, more);
/** Both sides of a symmetric lock. */
const pair = (az: number, el: number, len: number, w: number, lift = 0.12, sweep = 0, curl = 0, more: Partial<Clump> = {}) =>
  [C(az, el, len, w, lift, -sweep, -curl, more), C(-az, el, len, w, lift, sweep, curl, more)];

const crown = [C(175, 70, 0.4, 0.34, 0.45, 8, 0.3), C(-140, 62, 0.38, 0.32, 0.4, 25, -0.2), C(130, 58, 0.36, 0.3, 0.4, -28, 0.2)];
const backShort = [C(180, 25, 0.8, 0.6, 0.1), ...pair(148, 20, 0.72, 0.55, 0.1, 10), ...pair(118, 24, 0.58, 0.44, 0.15, 20, 0.2)];

/** Him's waves: loose locks lifted off the head and swept back, each turned a little differently, so the top is messy. */
const waves = (): Clump[] => {
  const out: Clump[] = [];
  let i = 0;
  for (const [el, step, from, to, len, lift] of [[52, 30, -90, -60, 0.3, 0.4], [52, 30, 60, 90, 0.3, 0.4], [62, 22, -60, 60, 0.26, 0.75], [74, 26, -66, 66, 0.36, 0.85],
    [84, 50, -150, 150, 0.4, 0.8], [62, 30, 100, 260, 0.4, 0.45]] as const) {
    for (let az = from; az <= to; az += step) {
      i++;
      out.push(lock(az > 180 ? az - 360 : az, el + (hash(i, 1) - 0.5) * 8, len * 1.25 + hash(i, 2) * 0.12, 0.4 + hash(i, 3) * 0.08, lift * 0.8 + hash(i, 4) * 0.12,
        (hash(i, 5) - 0.5) * 70, (hash(i, 6) > 0.5 ? 1 : -1) * (0.35 + hash(i, 7) * 0.3)));
    }
  }
  return out;
};

/** Tight curls: small locks all over the top and sides, each coiled one way or the other. */
const curls = (): Clump[] => {
  const out: Clump[] = [];
  let i = 0;
  for (const [el, step, len] of [[30, 22, 0.16], [44, 20, 0.17], [58, 22, 0.18], [72, 30, 0.18], [86, 90, 0.17]] as const) {
    for (let az = -180 + (el % 20); az < 180; az += step) {
      i++;
      out.push(lock(az, el + (hash(i, 1) - 0.5) * 8, len + hash(i, 2) * 0.05, 0.36 + hash(i, 3) * 0.06, 0.35 + hash(i, 4) * 0.2,
        (hash(i, 5) - 0.5) * 140, (hash(i, 6) > 0.5 ? 1 : -1) * (1.3 + hash(i, 7) * 0.4)));
    }
  }
  return out;
};

/**
 * The hair styles, by name: `makeHead({hair: 'waves'})`. Each is the hairline plus its locks; a character can take a
 * style and still change any field in `set`. A new style is a new entry here.
 */
export const HAIR: Record<HairStyle, HairFields> = {
  short: {
    hairFront: -0.5, hairSide: 0.36, hairBack: 0.7, puff: 1.07,
    clumps: [...backShort, ...crown, ...pair(98, 38, 0.58, 0.42, 0.18, 14, 0.2),
      C(-55, 46, 0.7, 0.36, 0.08, 4, 0.2), C(-30, 54, 0.85, 0.42, 0.06, -6, 0.25), C(-5, 57, 0.95, 0.42, 0.05, -14, 0.3),
      C(20, 55, 0.85, 0.44, 0.06, -24, 0.25), C(45, 48, 0.7, 0.36, 0.08, -12, 0.2)],
  },
  wisps: {
    hairFront: -0.7, hairSide: 0.1, hairBack: 0.45, puff: 1.02,
    clumps: [C(0, 72, 0.35, 0.22, 0.5, -20, 0.6), C(160, 75, 0.3, 0.2, 0.55, 30, -0.5), C(-60, 66, 0.3, 0.2, 0.4, 10, 0.4)],
  },
  bob: {
    hairFront: -0.5, hairSide: 0.4, hairBack: 0.75, puff: 1.1,
    clumps: [...crown, C(180, 30, 0.95, 0.7, 0.12), ...pair(145, 26, 0.95, 0.62, 0.14, 4), ...pair(110, 32, 0.98, 0.55, 0.16, 6, 0.15),
      ...pair(78, 38, 0.95, 0.4, 0.1, 2, -0.1),
      C(-40, 52, 0.9, 0.45, 0.06, -4, 0.2), C(-14, 57, 0.92, 0.42, 0.05, -2, 0.1), C(12, 57, 0.92, 0.42, 0.05, 2, -0.1),
      C(38, 52, 0.9, 0.45, 0.06, 4, -0.2)],
  },
  long: {
    hairFront: -0.5, hairSide: 0.4, hairBack: 0.8, puff: 1.09,
    clumps: [...crown,
      C(180, 40, 0.7, 0.75, 0.08, 0, 0, {fall: 1.6, flare: 0.05}), ...pair(150, 40, 0.75, 0.66, 0.08, 4, 0, {fall: 1.5}),
      ...pair(118, 42, 0.8, 0.6, 0.1, 6, 0, {fall: 1.35, flare: 0.2}),
      ...pair(80, 44, 0.78, 0.4, 0.08, 4, -0.1, {fall: 1.15, drape: 'front', flare: 0.1}),
      C(-30, 54, 0.85, 0.46, 0.05, -10, 0.25), C(-5, 57, 0.9, 0.42, 0.05, -4, 0.15), C(22, 55, 0.82, 0.46, 0.06, 10, -0.2)],
  },
  ponytail: {
    hairFront: -0.62, hairSide: 0.3, hairBack: 0.6, puff: 1.04, combed: 0.8, tie: {az: 180, el: 22},
    clumps: [C(180, 22, 0.2, 0.4, 0.3, 0, 0, {fall: 1.3, flare: 0, drape: 'back'}), ...pair(70, 30, 0.45, 0.16, 0.06, 8, -0.2)],
  },
  bun: {
    hairFront: -0.62, hairSide: 0.32, hairBack: 0.55, puff: 1.04, combed: 0.8, tie: {az: 180, el: 12},
    bun: {az: 180, el: 10, r: 0.36}, clumps: [...pair(72, 30, 0.42, 0.14, 0.05, 8, -0.2)],
  },
  // Dev's: neat and short, the top combed over from a part on the left to the right, a soft lift at the front edge.
  // The whole forehead shows.
  'side-part': {
    hairFront: -0.58, hairSide: 0.3, hairBack: 0.62, puff: 1.08, combed: 0.5, temple: 1,
    clumps: [
      lock(180, 22, 0.62, 0.6, 0.06), lock(148, 18, 0.55, 0.55, 0.06, -8), lock(-148, 18, 0.55, 0.55, 0.06, 8),
      lock(118, 24, 0.42, 0.42, 0.06, -16), lock(-118, 24, 0.42, 0.42, 0.06, 16),
      lock(100, 36, 0.3, 0.34, 0.06, 25), lock(-100, 36, 0.3, 0.34, 0.06, -25),
      lock(160, 66, 0.55, 0.5, 0.1, 10), lock(-160, 66, 0.55, 0.5, 0.1, -10),
      lock(48, 62, 0.75, 0.42, 0.12, -70, 0.15), lock(24, 66, 0.8, 0.46, 0.16, -64, 0.2),
      lock(0, 66, 0.8, 0.46, 0.18, -58, 0.2), lock(-26, 62, 0.75, 0.44, 0.16, -50, 0.2), lock(-52, 54, 0.6, 0.38, 0.12, -30, 0.15),
    ],
  },
  // Clipped close all over: just the cap, a little off the skull, with the hairline of a man's cut.
  buzz: {hairFront: -0.55, hairSide: 0.22, hairBack: 0.6, puff: 1.025, temple: 1, clumps: []},
  // Short at the sides and back, a little longer and pushed up on top, the tips loose.
  crew: {
    hairFront: -0.56, hairSide: 0.24, hairBack: 0.62, puff: 1.05, temple: 1,
    clumps: [
      lock(180, 30, 0.4, 0.5, 0.05), ...pair(140, 28, 0.36, 0.45, 0.05, 8), ...pair(104, 36, 0.26, 0.32, 0.05, 20),
      // The front pushed up and back off the forehead: locks rooted at the hairline that grow toward the crown.
      ...[-40, -20, 0, 20, 40].map((az, i) => lock(az, 50, 0.32, 0.38, 0.4, 180 + (i - 2) * 12, (i % 2 ? 1 : -1) * 0.35)),
      ...[-30, 0, 30, 160, -160].map((az, i) => lock(az, 74, 0.3, 0.32, 0.6, 10 * (i - 2), 0.2)),
    ],
  },
  // Short tight curls with volume on top, the sides a little closer; no sideburns.
  curly: {hairFront: -0.6, hairSide: 0.26, hairBack: 0.66, puff: 1.14, temple: 1, sideburn: 0, clumps: curls()},
  // Him's: dark and wavy with volume on top swept up and back, shorter at the sides; the hairline sits high.
  waves: {
    hairFront: -0.78, hairArch: 0.5, hairSide: 0.32, hairBack: 0.66, puff: 1.18, temple: 1,
    clumps: [
      lock(180, 24, 0.6, 0.6, 0.12, 0, 0.3), lock(148, 20, 0.55, 0.55, 0.12, -10, -0.3), lock(-148, 20, 0.55, 0.55, 0.12, 10, 0.3),
      lock(118, 26, 0.45, 0.42, 0.14, -16, 0.4), lock(-118, 26, 0.45, 0.42, 0.14, 16, -0.4),
      lock(100, 36, 0.3, 0.34, 0.12, 25, 0.4), lock(-100, 36, 0.3, 0.34, 0.12, -25, -0.4),
      ...waves(),
    ],
  },
};
