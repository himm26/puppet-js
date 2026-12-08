// Mouth shapes for talking, by letter (see motion/talk.ts): the face values each shape sets. Tune a shape here and
// every character's talking changes with it. Cartoon talking reads at a distance, so the open shapes open wide.

import {Face} from './expressions';
import {MouthShape} from '../motion/talk';

export const MOUTHS: Record<MouthShape, Partial<Face>> = {
  X: {},
  A: {open: 0, mouthW: 0.95},
  B: {open: 0.2, teeth: 1, mouthW: 1.15},
  C: {open: 0.55, teeth: 0.8, mouthW: 1.2},
  D: {open: 0.95, teeth: 0.6, mouthW: 1.3},
  E: {open: 0.5, round: 0.5, teeth: 0.3},
  F: {open: 0.28, round: 1},
};
