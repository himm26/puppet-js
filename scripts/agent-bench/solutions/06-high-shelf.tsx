import {character, camera} from '../../../src/index';
import {kai} from '../../../characters/kai';

const stage = camera({horizon: 300});
export const build = () =>
  character(kai, {facing: 90, place: stage.at(kai, [1.0, 3])})
    .at(0).reach('R', [1.55, 1.6, 3.0])
    .at(60).rest('R');
