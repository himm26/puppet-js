// Mira's body and clothes: a slim young woman of about 22. A fitted coral t-shirt tucked into a high-waisted indigo
// A-line midi skirt, bare legs, white canvas sneakers.

import {Outfit, Posture, craniumR} from '../../src/types';
import {miraHead} from './head';
import {BodySpec, makeBody, makePosture} from '../../src/body/build';

export const miraSpec: BodySpec = {height: 164, age: 22, heads: 5.75, crown: craniumR(miraHead), build: 'slim', fem: 1, posture: {chest: -2, armOut: 2}};
export const miraBody = makeBody(miraSpec);
export const miraPosture: Posture = makePosture(miraSpec);

export const miraOutfit: Outfit = {
  top: 'tee', bottom: 'skirt', shoe: 'sneaker',
  hoodieLoose: 0.018, hem: 0.08, hood: 0, sleeveLoose: 0.025, cuff: 0.05, sleeve: 0.45,
  trouserLoose: 0, flare: 0, skirtLen: 1.75, skirtFlare: 0.22,
  shoeW: 0.12, shoeH: 0.22, sole: 0.065,
};

export const miraBodyPalette: Record<string, string> = {
  top: '#e07f6f', topShade: '#c4675c', topIn: '#9c4a42',
  bottom: '#3f4c82', bottomShade: '#313b69',
  shoe: '#f3efe6', shoeShade: '#d7d0c3', sole: '#e2dccf', soleShade: '#c3bba9', shoeAccent: '#e07f6f',
};
