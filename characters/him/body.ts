// Him's body and clothes: a man in his late 20s, average build, relaxed. A maroon crew-neck t-shirt, dark blue
// jeans, white sneakers.

import {Outfit, Posture, craniumR} from '../../src/types';
import {himHead} from './head';
import {BodySpec, makeBody, makePosture} from '../../src/body/build';

export const himSpec: BodySpec = {height: 175, age: 28, heads: 5.8, crown: craniumR(himHead), build: 'average', fem: 0, posture: {chest: -2},
  over: {neck: 0.3, neckR: 0.19}};
export const himBody = makeBody(himSpec);
export const himPosture: Posture = makePosture(himSpec);

export const himOutfit: Outfit = {
  top: 'tee', bottom: 'trousers', shoe: 'sneaker',
  hoodieLoose: 0.04, hem: 0.22, hood: 0, sleeveLoose: 0.035, cuff: 0.05, sleeve: 0.55,
  trouserLoose: 0.04, flare: 0.01,
  shoeW: 0.14, shoeH: 0.25, sole: 0.07,
};

export const himBodyPalette: Record<string, string> = {
  top: '#8a2a30', topShade: '#6f2026', topIn: '#4e161b',
  bottom: '#2f3a55', bottomShade: '#232c42',
  shoe: '#eeeae2', shoeShade: '#cfc8bc', sole: '#bdb4a6', soleShade: '#a39a8c', shoeAccent: '#8a2a30',
};
