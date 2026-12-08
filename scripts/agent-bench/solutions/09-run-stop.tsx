import {character, camera} from '../../../src/index';
import {kai} from '../../../characters/kai';

const stage = camera({horizon: 300});
export const build = () =>
  character(kai, {facing: 90, place: stage.at(kai, [0, 3])})
    .at(0).run({to: [5, 3]}).atBeat('end').stand();
