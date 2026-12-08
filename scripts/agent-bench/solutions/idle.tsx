// A scene that does nothing: kai standing at x 0. Every oracle must fail it (the 'impossible' one passes only by saying so).
import {character, camera} from '../../../src/index';
import {kai} from '../../../characters/kai';

const stage = camera({horizon: 300});
export const build = () => character(kai, {facing: 90, place: stage.at(kai, [0, 3])}).at(0);
