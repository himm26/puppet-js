// Him: late 20s, wavy hair, neat beard, maroon tee. Body in body.ts, head and palette in head.ts.

import {Skin} from '../../src/types';
import {himBody, himOutfit, himPosture, himBodyPalette} from './body';
import {himHead, himPalette} from './head';

export const him: Skin = {
  name: 'Him', head: himHead, body: himBody, outfit: himOutfit, posture: himPosture, height: 175,
  palette: {...himPalette, ...himBodyPalette}, line: 5,
};
