// Scenes an agent can check with scripts/sheet.sh (contact sheet) and scripts/report.sh (numbers). Add a line to try
// a move: name -> a function that builds the character (the move runs inside it), and the frames worth a look.

import {kai} from '../characters/kai';
import {character} from '../src/motion/timeline';
import {defineMove} from '../src/motion/moves';
import {stir} from './stirMove';
import {checkJump, checkGait, BeatReport} from '../scripts/checkMove';
import type {JumpOpts, GaitOpts} from '../src/motion/timeline';
import {ground, block, stairs, camera} from '../src/index';

export const checkPlace = {x: 960, y: 900, scale: 160, tilt: 8};
const kaiAt = (f = 0) => character(kai, {facing: 30, place: checkPlace}).at(f);

// A move whose target is out of reach, to see what a miss looks like in the report.
const tooFar = defineMove('tooFar', (c) => { c.arm('R', {to: [3, 0.1, 0.4], space: 'chest', exact: true}); }, {length: 60});

// Scenes with ground (the sheet draws the outlines; the report adds the feet). A flat scene gives px along X, a camera metres.
// ledgeWalk is clean; toesInBlock stands with his toes in the face of a block (through); hoverOnBlock lifts the hips with the
// feet meant to be down (floating); stairsCam is a camera scene with a flight of stairs outlined in perspective (his front
// toe is in the next riser: through); blockCam is the same camera standing clean on the block.
const ledge = ground([block({x: 1100, w: 400, h: 90})]);
const longLedge = ground([block({x: 1100, w: 1600, h: 90})]);
const onLedge = (x: number, g = ledge) => character(kai, {facing: 90, place: {...checkPlace, x, ground: g}}).at(0);
const stage = camera({horizon: 300, ground: [block({x: -3, z: 2.8, w: 3, d: 1.4, h: 0.4}), stairs({x: 0.5, z: 2.8, w: 1.2, d: 1.4, steps: 4, rise: 0.17, run: 0.28})]});
const camKai = (x: number) => character(kai, {facing: 60, place: stage.at(kai, [x, 3.5])}).at(0);

// A drop off a ledge (flat scene, px: kai is 60 px a head, about 0.32 m a head, so 94, 187 and 281 px are 0.5, 1 and 1.5 m).
const dropOff = (px: number) => character(kai, {facing: 90, place: {x: 700, y: 900, scale: 60, ground: ground([block({x: 400, w: 600, h: px})])}}).at(0).jump({forward: 6});

// A tuned jump and a tuned walk: with `beats` the sheet takes its stills at the beat frames, and `beatCheck` is the per-beat report.
const noAuto = {anticipation: 0, settle: 0};
const tunedJump = (o: JumpOpts) => kaiAt(10).jump({...noAuto, ...o});
const jumpOpts: JumpOpts = {crouch: {dur: 14, pelvis: 55, spine: 25}, push: {dur: 5}, air: {dur: 18, peak: {chest: 20}}, land: {pelvis: 45, armL: {up: 60}}};
const tunedWalk = (o: GaitOpts) => kaiAt(10).walk({steps: 4, ...o});
const walkOpts: GaitOpts = {start: {dur: 24, hipDrop: [-0.08, 0.02], lean: 12}};

// Reaching: a high shelf with the body helping (the sheet marks the target and Follow's stages), a fingertip on a button, and the
// same fingertip knocked off its button by a hand change after it landed (the report flags it: with 'index' missed its target).
const reachAt = (fwd: number, up: number, o: Parameters<ReturnType<typeof kaiAt>['reach']>[2] = {}) => {
  const c = character(kai, {facing: 90, place: checkPlace}).at(10), sh = c.frame(10).rig.s.shoulderR;
  return c.reach('R', [sh[0] + fwd * checkPlace.scale, sh[1] - up * checkPlace.scale], {look: false, ...o});
};

// Seated, he cannot use his hips: a reach ahead of his chest shows the hips stage locked (grey x) on the sheet.
const seatedPlace = camera({horizon: 300}).at(kai, [1, 3]);
const seatedReach = () => {
  const c = character(kai, {facing: 90, place: seatedPlace}).at(0).sit({seat: [1.0, 0.45, 3.0], back: [0.7, 0.85, 3.0], facing: 90});
  const ahead = (f: number): [number, number, number] => { const p = c.point('chest')(f); return [p[0] + 0.5, p[1] - 0.1, p[2]]; };
  return c.at(60).reach('R', ahead, {look: false});
};

export const checkScenes: Record<string, {build: () => ReturnType<typeof kaiAt>; from: number; to: number; beats?: boolean; beatCheck?: () => BeatReport}> = {
  jumpTuned: {build: () => tunedJump(jumpOpts), from: 0, to: 90, beats: true, beatCheck: () => checkJump(tunedJump, jumpOpts)},
  walkTuned: {build: () => tunedWalk(walkOpts), from: 0, to: 140, beats: true, beatCheck: () => checkGait('walk', tunedWalk, walkOpts)},
  stir: {build: () => kaiAt(10).do(stir, 'R', 2), from: 0, to: 120},
  wave: {build: () => kaiAt(10).wave('R'), from: 0, to: 90},
  ledgeWalk: {build: () => onLedge(1130, longLedge).walk({steps: 3}), from: 0, to: 80},
  toesInBlock: {build: () => onLedge(1050), from: 0, to: 30},
  hoverOnBlock: {build: () => onLedge(1250).pose({root: [0, 0.35, 0]}), from: 0, to: 30},
  blockCam: {build: () => camKai(-1.5), from: 0, to: 30},
  stairsCam: {build: () => camKai(0.55), from: 0, to: 30},
  drop05: {build: () => dropOff(94), from: 0, to: 90, beats: true},
  drop10: {build: () => dropOff(187), from: 0, to: 90, beats: true},
  drop15: {build: () => dropOff(281), from: 0, to: 90, beats: true},
  reachShelf: {build: () => reachAt(0.9, 1.8).at(60).rest('R'), from: 0, to: 90},
  reachIndex: {build: () => reachAt(1.1, 0.2, {with: 'index'}).at(60).rest('R'), from: 0, to: 90},
  reachIndexKnocked: {build: () => reachAt(1.1, 0.2, {with: 'index'}).at(40).hand('R', {shape: {curl: {index: [70, 70, 70]}}}), from: 0, to: 90},
  reachSeated: {build: seatedReach, from: 40, to: 120},
  tooFar: {build: () => kaiAt(0).do(tooFar), from: 0, to: 90},
};
