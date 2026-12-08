// Kai's body proportions, in head heights, and his clothes: oversized hoodie, relaxed trousers, sneakers.

import {BodyShape, Outfit} from '../../src/types';
import {BodySpec} from '../../src/body/build';

/** Kai as a generator spec: makeBody(kaiSpec) matches kaiBody to within 0.01 (kaiBody stays literal, the motion
 * layer reads it). */
export const kaiSpec: BodySpec = {height: 172, age: 'adult', build: 'slim', fem: 0};

export const kaiBody: BodyShape = {
  ankle: 0.12, shin: 1.2, thigh: 1.3,
  lowerSpine: 0.78, upperSpine: 0.8, neck: 0.34,
  headUp: 0.42, headFwd: 0.06,
  upperArm: 0.86, forearm: 0.74, hand: 0.42, foot: 0.74,
  shoulderW: 0.54, hipW: 0.24, shoulderDrop: 0.17,
  chest: {w: 0.48, d: 0.27}, waist: {w: 0.37, d: 0.23}, hips: {w: 0.37, d: 0.25},
  neckR: 0.15,
  upperArmR: [0.11, 0.09], forearmR: [0.09, 0.065],
  thighR: [0.17, 0.115], shinR: [0.11, 0.07],
};

export const kaiOutfit: Outfit = {
  hoodieLoose: 0.065, hem: 0.24, hood: 0.92,
  sleeveLoose: 0.042, cuff: 0.09,
  trouserLoose: 0.05, flare: 0.02,
  shoeW: 0.14, shoeH: 0.27, sole: 0.08,
};

/** Colours for the body and clothes; merged into Kai's palette. Night-indoor friendly, clear value steps. */
export const kaiBodyPalette: Record<string, string> = {
  hoodie: '#4e8f83',
  hoodieIn: '#2f5f58',
  hoodieShade: '#3c7369',
  string: '#e9e2d0',
  trousers: '#2d3047',
  trousersShade: '#1f2133',
  shoe: '#efe9dd',
  shoeShade: '#cfc5b6',
  sole: '#a89b8a',
  soleShade: '#887c6d',
  shoeAccent: '#d9634a',
};
