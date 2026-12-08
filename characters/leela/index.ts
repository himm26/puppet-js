// Leela: Mira and Kai's mother figure, about 50. Body in body.ts, head and palette in
// head.ts.

import {Skin} from '../../src/types';
import {leelaBody, leelaOutfit, leelaPosture, leelaBodyPalette} from './body';
import {leelaHead, leelaPalette} from './head';

export const leela: Skin = {
  name: 'Leela', head: leelaHead, body: leelaBody, outfit: leelaOutfit, posture: leelaPosture, height: 158,
  palette: {...leelaPalette, ...leelaBodyPalette}, line: 5,
};
