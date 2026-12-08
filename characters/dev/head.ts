// Dev's head: 27, calm and capable, the grown-up in the room. A squarer face with a firm jaw and chin, level almond
// eyes a little narrower than Kai's, straight thick brows, a longer nose. Short dark hair, neat at the sides and
// swept up and back from a side part on his left, so the forehead shows (Kai's fringe hides his).

import {HeadShape, Palette} from '../../src/types';
import {makeHead} from '../../src/head/makeHead';

export const devHead: HeadShape = makeHead({
  age: 27, shape: -1, face: 'square', eyes: ['almond', 'narrow'], hair: 'side-part',
  set: {
    chinY: 1.25, jaw: 0.8, chin: 0.42, cheek: 0.88, eyeW: 0.23, eyeH: 0.15, eyeX: 0.42, iris: 0.78, eyeTilt: 0.04,
    browY: -0.05, browThick: 0.1, browArch: 0.3, browLen: 1.1, noseLen: 0.11, noseSize: 1.2, mouthW: 0.155,
    lash: 0.55, lowerLash: 0.4, beard: 0.45, rest: {smile: 0.05},
  },
});

export const devPalette: Palette = {
  line: '#24191a',
  skin: '#d9a47e',
  skinShade: '#b47a5a',
  blush: '#c98468',
  beard: '#2b211f',
  hair: '#231c1d',
  hairShade: '#141010',
  hairShine: '#544848',
  irisTop: '#221410',
  irisBottom: '#6b4428',
  pupil: '#120b09',
  white: '#fbf5ec',
  mouth: '#5c2630',
  tongue: '#c66a6c',
  brow: '#211819',
  bag: '#8a6a60',
};
