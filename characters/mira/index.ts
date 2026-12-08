// Mira: young woman, early 20s. Body in body.ts; head and palette in head.ts.

import {Skin} from '../../src/types';
import {miraBody, miraOutfit, miraPosture, miraBodyPalette} from './body';
import {miraHead, miraPalette} from './head';

export const mira: Skin = {
  name: 'Mira', head: miraHead, body: miraBody, outfit: miraOutfit, posture: miraPosture, height: 164,
  palette: {...miraPalette, ...miraBodyPalette}, line: 5,
};
