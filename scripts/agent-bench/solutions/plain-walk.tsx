// A plain walk to x 5: no limp, no run. Fails the limp and the run tasks.
import {character, camera} from '../../../src/index';
import {kai} from '../../../characters/kai';

const stage = camera({horizon: 300});
export const build = () =>
  character(kai, {facing: 90, place: stage.at(kai, [0, 3])}).at(0).walk({to: [5, 3]}).atBeat('end').stand();
