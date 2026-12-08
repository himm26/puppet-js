// Postures, by name: how a character habitually stands. `makeBody`'s spec takes `posture: 'slouch'`, or several,
// `posture: ['tired', 'shy']`, or numbers. A named posture adds to what the age and build already give, so a slouching
// teen and a slouching elder still differ. A new posture is a new entry here (angles in degrees, see Posture).

import {Posture} from '../types';

export type PostureName = 'upright' | 'relaxed' | 'slouch' | 'confident' | 'shy' | 'tired' | 'stooped';

export const POSTURES: Record<PostureName, Posture> = {
  upright: {pelvis: -2, spine: -3, chest: -4, neck: -3},
  relaxed: {spine: 2, chest: 3, knee: 4, armOut: 2, stance: 0.03},
  slouch: {pelvis: 6, spine: 6, chest: 12, neck: 10, headPitch: -6, armFwd: 6},
  confident: {chest: -6, neck: -2, headPitch: -3, stance: 0.08, armOut: 6},
  shy: {chest: 6, neck: 8, headPitch: 10, armFwd: 8, armOut: -3},
  tired: {spine: 5, chest: 10, neck: 12, headPitch: 6, knee: 6, armOut: 2},
  stooped: {spine: 8, chest: 18, neck: 14, headPitch: -14, knee: 10, armFwd: 10},
};
