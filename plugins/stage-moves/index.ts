// Stage moves: a plugin for puppet-js. Importing it defines the moves and installs them as methods of the character
// (`kai.at(10).moonwalk(90)`); it reads only the public package, nothing under src/ changes. Types for the methods: types.ts.

import './types';
export {moonwalk} from './moonwalk';
export {starJump, tuckJump, spinJump, splitLeap, heroLand} from './jumps';
export {groove, disco, robot} from './dance';
export {guard, relax, jab, cross, kick, block, dodge, combo} from './fight';
