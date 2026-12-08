// Dev's body and clothes: a man of 27, broad build, upright and settled. An olive overshirt worn open over an
// off-white tee, khaki chinos, dark brown sneakers.

import {Outfit, Posture, craniumR} from '../../src/types';
import {devHead} from './head';
import {BodySpec, makeBody, makePosture} from '../../src/body/build';

export const devSpec: BodySpec = {height: 180, age: 27, heads: 5.9, crown: craniumR(devHead), build: 'broad', fem: 0, posture: {chest: -2}, over: {neck: 0.3, neckR: 0.19}};
export const devBody = makeBody(devSpec);
export const devPosture: Posture = makePosture(devSpec);

export const devOutfit: Outfit = {
  top: 'cardigan', bottom: 'trousers', shoe: 'sneaker',
  hoodieLoose: 0.045, hem: 0.34, hood: 0, sleeveLoose: 0.03, cuff: 0.08,
  trouserLoose: 0.04, flare: 0.01,
  shoeW: 0.14, shoeH: 0.26, sole: 0.07,
};

export const devBodyPalette: Record<string, string> = {
  top: '#5f6b45', topShade: '#4a5536', topIn: '#353d26',
  inner: '#ece6d8',
  bottom: '#bfa47c', bottomShade: '#9e865f',
  shoe: '#4a3428', shoeShade: '#36261d', sole: '#e8e1d3', soleShade: '#c9c0b0', shoeAccent: '#c9c0b0',
};
