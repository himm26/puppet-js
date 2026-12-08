// Dev: 27, broad and steady. Body in body.ts, head and palette in head.ts.

import {Skin} from '../../src/types';
import {devBody, devOutfit, devPosture, devBodyPalette} from './body';
import {devHead, devPalette} from './head';

export const dev: Skin = {
  name: 'Dev', head: devHead, body: devBody, outfit: devOutfit, posture: devPosture, height: 180,
  palette: {...devPalette, ...devBodyPalette}, line: 5,
};
