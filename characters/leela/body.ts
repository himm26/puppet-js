// Leela's body and clothes: a woman of about 50, a mother. Average build, a little softer at the middle, a slight
// forward set of the shoulders. A long oatmeal knit cardigan worn open over a plum blouse, wide brown trousers,
// low burgundy flats. Change `age` to shift her older or younger; everything else follows.

import {Outfit, Posture, craniumR} from '../../src/types';
import {leelaHead} from './head';
import {BodySpec, makeBody, makePosture} from '../../src/body/build';

export const leelaSpec: BodySpec = {height: 158, age: 50, heads: 5.6, crown: craniumR(leelaHead), build: 'average', fem: 1};
export const leelaBody = makeBody(leelaSpec);
export const leelaPosture: Posture = makePosture(leelaSpec);

export const leelaOutfit: Outfit = {
  top: 'cardigan', bottom: 'trousers', shoe: 'flat',
  hoodieLoose: 0.05, hem: 0.62, hood: 0, sleeveLoose: 0.035, cuff: 0.11,
  trouserLoose: 0.07, flare: 0.07,
  shoeW: 0.115, shoeH: 0.2, sole: 0.04,
};

export const leelaBodyPalette: Record<string, string> = {
  top: '#c9a27a', topShade: '#ab855f', topIn: '#7d5d40',
  inner: '#8a3b55',
  bottom: '#5a4639', bottomShade: '#45352b',
  shoe: '#7a2f3a', shoeShade: '#5e222c', sole: '#3e2a26', soleShade: '#2c1e1b',
};
