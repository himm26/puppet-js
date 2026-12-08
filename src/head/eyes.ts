// Eye shapes, by name: `makeHead({eyes: 'round'})` or several at once, `eyes: ['almond', 'narrow']`. Each is a change
// to the eye numbers (roundness, tilt, height, hooded lid), added on top of what the age and shape give.
// A new eye shape is a new entry here.

import type {Change} from './makeHead';

export type EyeType = 'almond' | 'round' | 'narrow' | 'upturned' | 'downturned' | 'hooded';

export const EYES: Record<EyeType, Change> = {
  almond: {d: {}, m: {}},
  round: {d: {eyeRound: 0.55, eyeTilt: -0.04}, m: {eyeH: 1.07}},
  narrow: {d: {eyeRound: -0.45}, m: {eyeH: 0.86, eyeW: 1.05}},
  upturned: {d: {eyeTilt: 0.12}, m: {}},
  downturned: {d: {eyeTilt: -0.16}, m: {}},
  hooded: {d: {hood: 0.55}, m: {}},
};
