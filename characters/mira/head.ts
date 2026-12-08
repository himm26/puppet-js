// Mira's head: early 20s, quick and warm, the one who starts the conversation. A round soft face, big round
// upturned eyes, high thin arched brows, a small nose, full lips, freckles. Long chestnut hair, loose, parted on
// her left and swept across; the right side falls over the shoulder, the left is tucked behind the ear.

import {HeadShape, Palette} from '../../src/types';
import {makeHead} from '../../src/head/makeHead';
import {lock as C} from '../../src/head/hair/styles';

export const miraHead: HeadShape = makeHead({
  age: 22, shape: 0.85, face: 'round', eyes: ['round', 'upturned'],
  set: {
    chinY: 1.1, jaw: 0.7, chin: 0.36, cheek: 0.9, eyeW: 0.27, eyeH: 0.235, eyeX: 0.4, iris: 0.86, browY: -0.13, browThick: 0.04, browArch: 1.9, browLen: 0.92,
    noseLen: 0.055, noseSize: 0.8, mouthW: 0.13, lips: 0.75, lash: 1.6, lowerLash: 1.2, freckles: 0.7,
    rest: {smile: 0.22, browRaise: 0.12},
    hairFront: -0.5, hairSide: 0.42, hairBack: 0.8, puff: 1.1,
    clumps: [
      // Long back: past the shoulder blades, the middle longest, so the ends make a soft U, not a comb.
      C(180, 38, 0.72, 0.62, 0.08, 0, 0, {fall: 2.75, flare: 0.05}),
      C(158, 38, 0.74, 0.5, 0.08, -2, 0, {fall: 2.6, flare: 0.12}), C(-158, 38, 0.74, 0.5, 0.08, 2, 0, {fall: 2.65, flare: 0.12}),
      C(136, 39, 0.72, 0.5, 0.08, -4, 0, {fall: 2.45, flare: 0.2}), C(-136, 39, 0.72, 0.5, 0.08, 4, 0, {fall: 2.5, flare: 0.2}),
      C(114, 41, 0.7, 0.46, 0.1, -6, 0, {fall: 2.25, flare: 0.22}),
      C(-112, 41, 0.7, 0.46, 0.1, 6, 0, {fall: 2.3, flare: 0.22}),
      // Her left side tucked behind the ear: the lock sweeps back over it.
      C(86, 52, 0.8, 0.36, 0.06, -40, 0.1, {fall: 2.0, flare: 0.15}),
      // Her right side: one lock over the front of the shoulder, and a shorter face-framing strand.
      C(-80, 26, 0.3, 0.5, 0.04, 4, 0, {fall: 2.6, drape: 'front', flare: 0.1}),
      C(-64, 30, 0.28, 0.2, 0.04, 2, 0.1, {fall: 0.8, drape: 'front', flare: 0.03}),
      // Crown.
      C(170, 72, 0.42, 0.36, 0.4, 6, 0.3), C(-135, 62, 0.4, 0.34, 0.35, 20, -0.2), C(125, 60, 0.38, 0.32, 0.35, -22, 0.2),
      // Fringe: parted on her left (az ~ 35), swept across to her right.
      C(48, 52, 0.72, 0.36, 0.08, -22, -0.2),
      C(30, 58, 0.95, 0.5, 0.06, 32, -0.35), C(8, 59, 1.02, 0.52, 0.05, 28, -0.35),
      C(-16, 56, 0.98, 0.48, 0.06, 22, -0.3), C(-40, 50, 0.92, 0.42, 0.07, 14, -0.25),
    ],
  },
});

export const miraPalette: Palette = {
  line: '#33221f',
  skin: '#eebd96',
  skinShade: '#cf8f6c',
  blush: '#ec7c6e',
  lip: '#d0645e',
  freckle: '#b7714f',
  hair: '#7a3f2c',
  hairShade: '#4f2619',
  hairShine: '#b9714f',
  irisTop: '#2f3a20',
  irisBottom: '#8fa64a',
  pupil: '#1a1510',
  white: '#fffaf3',
  mouth: '#6e2832',
  tongue: '#e07b7e',
  brow: '#5a3022',
  bag: '#9c6c7c',
};
