import {character, camera} from '../../../src/index';
import {kai} from '../../../characters/kai';

const stage = camera({horizon: 300});
export const build = () =>
  character(kai, {facing: 90, place: stage.at(kai, [0, 3])})
    .at(0).walk({to: [2.3, 3]})
    .atBeat('end').sit({seat: [3.0, 0.45, 3.0], back: [2.7, 0.85, 3.0], facing: 90});
