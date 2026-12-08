import {character, camera, block} from '../../../src/index';
import {kai} from '../../../characters/kai';

const platform = block({x: 2.0, w: 1.2, h: 0.6});
const stage = camera({horizon: 300, ground: [platform]});
export const build = () =>
  character(kai, {facing: 90, place: stage.at(kai, [0.6, 3])})
    .at(10).jump({to: platform});
