// Leela's head: about 50, a mother; steady, warm, a little worried for everyone. A longer face with a fuller,
// squarer jaw, hooded almond eyes that turn down slightly at the corners, straight full brows, a longer nose, a wide
// mouth that rests in a small smile, warm age lines. Black hair with grey, centre-parted, combed back into a low bun,
// a grey streak at her right temple. Shift her age with `leelaAt(years)`.

import {HeadShape, Palette} from '../../src/types';
import {makeHead} from '../../src/head/makeHead';
import {lock as C} from '../../src/head/hair/styles';

/** Leela at any age from about 35 to 80: marks, grey and lids follow the years; the face stays hers. */
export const leelaAt = (years: number): HeadShape => makeHead({
  age: years, shape: 0.45, marks: 0.75, face: 'long', eyes: ['almond', 'downturned'],
  set: {
    chinY: 1.25, jaw: 0.72, chin: 0.4, cheek: 0.88, eyeW: 0.235, eyeH: 0.165, eyeX: 0.42, iris: 0.8,
    browY: -0.08, browThick: 0.058, browArch: 0.8, browLen: 1.05, noseLen: 0.1, noseSize: 1.15, mouthW: 0.158, lips: 0.6,
    lash: 1.35, rest: {smile: 0.16, browWorry: 0.08},
    hairFront: -0.58, hairArch: 1, hairSide: 0.42, part: 0, hairBack: 0.58, puff: 1.07, combed: 0.9,
    tie: {az: 180, el: 8}, bun: {az: 180, el: 4, r: 0.4},
    clumps: [
      // Centre part: each side sweeps back from the part over the top of the ear to the bun (the cap's combed
      // lines carry most of it; these give the sides volume).
      C(14, 66, 1.0, 0.4, 0.03, 112, -0.1), C(-14, 66, 1.0, 0.4, 0.03, -112, 0.1),
      C(40, 48, 0.9, 0.36, 0.03, 108, -0.1), C(-40, 48, 0.9, 0.36, 0.03, -108, 0.1),
      // The grey streak at her right temple.
      C(-26, 56, 0.95, 0.15, 0.04, -110, 0.05, {grey: 0.85}),
      // Loose strands at the temples.
      C(76, 30, 0.42, 0.13, 0.06, 10, -0.3), C(-76, 30, 0.45, 0.14, 0.06, -10, 0.3, {grey: 0.6}),
    ],
  },
});

export const leelaHead: HeadShape = leelaAt(50);

export const leelaPalette: Palette = {
  line: '#2a1c1c',
  skin: '#c98c68',
  skinShade: '#a0644a',
  blush: '#c8635a',
  lip: '#a4524c',
  hair: '#2b2326',
  hairShade: '#181215',
  hairShine: '#5d5058',
  hairGrey: '#c2bcbf',
  tie: '#8a3b4a',
  irisTop: '#2a1a14',
  irisBottom: '#7a4a2a',
  pupil: '#140d0b',
  white: '#fbf4ea',
  mouth: '#5e2430',
  tongue: '#c86a6c',
  brow: '#2a2022',
  bag: '#7a5a5e',
};
