// Him's head: late 20s, calm and easy-going. A longer face with a high forehead and ears that stand out a little,
// a neat dark beard along the jaw and chin, big warm brown eyes under thick, fairly level brows, a small resting
// smile. Short dark curly hair, fuller on top, closer at the sides.

import {HeadShape, Palette} from '../../src/types';
import {makeHead} from '../../src/head/makeHead';

export const himHead: HeadShape = makeHead({
  age: 28, shape: -0.8, face: 'long', eyes: ['almond', 'round'], hair: 'curly',
  set: {
    chinY: 1.27, jaw: 0.66, chin: 0.3, cheek: 0.86, eyeW: 0.25, eyeH: 0.19, eyeX: 0.4, iris: 0.86, eyeTilt: 0.04,
    browY: -0.07, browThick: 0.1, browArch: 0.4, browLen: 1.05, noseLen: 0.1, noseSize: 1.1, mouthW: 0.145,
    earSize: 0.42, lash: 0.85, lowerLash: 0.55, lips: 0.6, beard: 0.8, rest: {smile: 0.15, browRaise: 0.05},
  },
});

export const himPalette: Palette = {
  line: '#1e1514',
  skin: '#c99272',
  skinShade: '#a46c50',
  blush: '#c99272', // same as the skin: no blush
  lip: '#a45e56',
  hair: '#1b1615',
  hairShade: '#0b0809',
  hairShine: '#4a4044',
  beard: '#171211',
  irisTop: '#1c0f0a',
  irisBottom: '#5a321c',
  pupil: '#0e0807',
  white: '#fbf4ea',
  mouth: '#5a2228',
  tongue: '#c2676a',
  brow: '#141011',
  bag: '#7d5446',
};
