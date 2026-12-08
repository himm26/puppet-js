// Ground examples to copy (shown in docs/for-agents.md, which reads these sources, so they are type checked, and
// scripts/numbers.ts runs every one). A ledge drop, a box and a curb, in a camera scene (metres) and a flat one (px).

import {camera, character, ground, block, ramp, stairs} from '../src/index';
import {kai} from '../characters/kai';

// The ground is given once on the scene: `camera({ground: [...]})` (metres, X right and Z away from the camera), or
// `place.ground` in a flat scene (px along X; leave z and d out). Where shapes overlap the highest wins.
const ledge = block({x: 0, z: 2.5, w: 3, d: 2, h: 1});          // x, z: near-left corner; w, d: size; h: height (m)
const box = block({x: 3.4, z: 2.5, w: 0.6, d: 2, h: 0.4});
const curb = block({x: 5.7, z: 2.5, w: 0.4, d: 2, h: 0.15});
export const stage = camera({horizon: 300, ground: [ledge, box, curb]});

/** Walk along the ledge, jump down onto the box, step down off it, walk to the curb and step up. Each move starts as the last one ends. */
export const ledgeBoxCurb = () =>
  character(kai, {facing: 90, place: stage.at(kai, [0.6, 3])})   // placed on the ledge: he starts standing on it, 1 m up
    .at(10).walk({to: [2.0, 3]})                                 // a walk stays on one level
    .atBeat('end').jump({to: box})                               // a shape: he lands about a foot past its near edge
    .atBeat('end').step({to: [4.05, 3]})                          // one step down (up to knee height)
    .atBeat('end').walk({to: [5.4, 3]})
    .atBeat('end').step({to: curb});                             // one step up onto the curb

/** The other shapes: a ramp, and a flight of stairs, and a plain function for anything else (a bump). */
export const otherShapes = () =>
  camera({horizon: 300, ground: [
    ramp({x: 0, w: 4, from: 0, to: 0.4}),                        // a slope along X
    stairs({x: 5, w: 1.2, steps: 4, rise: 0.17, run: 0.28}),     // 4 treads, each 0.17 m up and 0.28 m deep
    (x, z) => 0.2 * Math.max(0, 1 - Math.hypot(x - 8, z - 3)),   // a plain (x, z) => height
  ]});

/** The same ledge drop in a flat scene: px along X; the placement carries the ground. A jump forward of 6 head heights lands off the ledge. */
export const flatLedgeDrop = () =>
  character(kai, {facing: 90, place: {x: 300, y: 900, scale: 60, ground: ground([block({x: 200, w: 700, h: 190})])}})
    .at(10).walk({to: [700, 900]})
    .atBeat('end').jump({forward: 6, height: 0.8});
