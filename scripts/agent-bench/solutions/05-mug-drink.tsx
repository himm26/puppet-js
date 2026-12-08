import {character, camera, moves} from '../../../src/index';
import {kai} from '../../../characters/kai';
import {cup} from '../../../playground/Reel';

const stage = camera({horizon: 300});
export const build = () =>
  character(kai, {facing: 90, place: stage.at(kai, [0.6, 3])}).things({mug: cup})
    .at(0).do(moves.pickUp, 'R', 'mug', {from: [1.2, 0.85, 3.0]})
    .atBeat('end').do(moves.drink, 'R', 'mug');
