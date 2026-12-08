// Kai: the first character. The body numbers live in body.ts, the head and palette in head.ts.

import {Skin} from '../../src/types';
import {kaiBody, kaiOutfit, kaiBodyPalette} from './body';
import {kaiHead, kaiPalette} from './head';

export const kai: Skin = {
  name: 'Kai', head: kaiHead, body: kaiBody, outfit: kaiOutfit, palette: {...kaiPalette, ...kaiBodyPalette}, line: 5, height: 172,
};
export {kaiBody};
