import {character, camera, moves} from '../../../src/index';
import {kai} from '../../../characters/kai';

const stage = camera({horizon: 300});
export const build = () =>
  character(kai, {facing: 90, place: stage.at(kai, [0, 3])})
    .at(0).walk({to: [4, 3]})
    .at(15).do(moves.wave, 'R', 6);
