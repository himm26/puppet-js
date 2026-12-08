// Kai's head: shape numbers, hair locks and colours. Young man, soft-tired, dark messy hair with a heavy fringe.

import {HeadShape, Palette} from '../../src/types';

export const kaiHead: HeadShape = {
  cheek: 0.87, jaw: 0.6, chin: 0.24, chinY: 1.18, depth: 1.06,
  eyeX: 0.41, eyeY: 0.24, eyeW: 0.25, eyeH: 0.195, iris: 0.84, eyeTilt: 0.14,
  browY: -0.07, browThick: 0.075,
  noseY: 0.6, noseLen: 0.08,
  mouthY: 0.84, mouthW: 0.145,
  earY: 0.36, earSize: 0.36,
  hairFront: -0.45, hairSide: 0.38, hairBack: 0.9,
  puff: 1.08,
  // Messy, just-off-the-pillow: an asymmetric fringe parted on his left, locks of mixed width and length.
  clumps: [
    // Back and nape, lying close.
    {az: 180, el: 25, len: 0.85, w: 0.6, lift: 0.12},
    {az: 148, el: 18, len: 0.75, w: 0.55, lift: 0.12, sweep: -10},
    {az: -148, el: 18, len: 0.75, w: 0.55, lift: 0.12, sweep: 10},
    {az: 120, el: 22, len: 0.6, w: 0.45, lift: 0.18, sweep: -22, curl: -0.3},
    {az: -118, el: 24, len: 0.55, w: 0.42, lift: 0.2, sweep: 24, curl: 0.3},
    // Crown tufts that break the top outline (slept on).
    {az: 170, el: 74, len: 0.42, w: 0.34, lift: 0.55, sweep: 8, curl: 0.4},
    {az: -140, el: 60, len: 0.4, w: 0.34, lift: 0.5, sweep: 28, curl: -0.3},
    {az: 128, el: 56, len: 0.38, w: 0.3, lift: 0.45, sweep: -30, curl: 0.3},
    {az: -60, el: 80, len: 0.3, w: 0.2, lift: 0.7, sweep: 165, curl: 0.6},
    // Over the ears, then a lock in front of each ear.
    {az: 100, el: 38, len: 0.6, w: 0.42, lift: 0.2, sweep: -16, curl: -0.2},
    {az: -100, el: 38, len: 0.62, w: 0.42, lift: 0.2, sweep: 16, curl: 0.2},
    {az: 80, el: 30, len: 0.88, w: 0.3, lift: 0.08, sweep: -4, curl: -0.3},
    {az: -80, el: 30, len: 0.8, w: 0.32, lift: 0.08, sweep: 6, curl: 0.25},
    // Fringe, right temple to left temple (character's), swept toward his right.
    {az: -64, el: 38, len: 0.75, w: 0.32, lift: 0.1, sweep: 4, curl: 0.2},
    {az: -42, el: 50, len: 1.17, w: 0.5, lift: 0.06, sweep: -6, curl: 0.35},
    {az: -20, el: 57, len: 0.98, w: 0.3, lift: 0.05, sweep: -14, curl: 0.15},
    {az: 0, el: 58, len: 1.36, w: 0.4, lift: 0.05, sweep: -18, curl: 0.45},
    {az: 22, el: 56, len: 0.9, w: 0.52, lift: 0.07, sweep: -30, curl: 0.3},
    {az: 40, el: 50, len: 1.05, w: 0.34, lift: 0.07, sweep: -16, curl: 0.3},
    {az: 60, el: 42, len: 0.68, w: 0.3, lift: 0.1, sweep: -8, curl: 0.1},
  ],
};

export const kaiPalette: Palette = {
  line: '#2b2130',
  skin: '#f7d6bf',
  skinShade: '#e4a891',
  blush: '#ef8a86',
  hair: '#383349',
  hairShade: '#262233',
  hairShine: '#6a6690',
  irisTop: '#3a2622',
  irisBottom: '#c0843f',
  pupil: '#1b1216',
  white: '#fffaf5',
  mouth: '#6e2a38',
  tongue: '#d8737b',
  brow: '#2e2938',
  bag: '#8b6c9c',
};
