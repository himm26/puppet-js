import {character, camera, block} from '../../../src/index';
import {kai} from '../../../characters/kai';

const curb = block({x: 1.5, w: 4.5, h: 0.25});
const stage = camera({horizon: 300, ground: [curb]});
export const build = () =>
  character(kai, {facing: 90, place: stage.at(kai, [0, 3])})
    .at(0).walk({to: [1.25, 3]}).atBeat('end').step({to: curb}).atBeat('end').walk({to: [4, 3]});
