// Reach and hands examples to copy (shown in docs/for-agents.md, which reads these sources, so they are type checked, and
// scripts/numbers.ts runs every one). A camera scene in metres: a high shelf and a box carried to a table, writing seated,
// a key in a lock. The library knows only points; the scene owns and draws the shelf, table, paper and lock.

import React from 'react';
import {camera, character, moves} from '../src/index';
import type {Thing, Grip} from '../src/index';
import {kai} from '../characters/kai';
import {box} from './twoHandedThings';

// Things, as heldIn draws them: `grips` say where a hand holds (`'L'` and `'R'` for a two-handed thing), `points` name
// spots on the drawing (a pen's `tip`), `base` is how far below its origin it rests (what pickUp and putDown use).
const tips = {shape: 'bar', size: 6, at: [0, 0], in: 'tips', axis: -90, thumb: 'tip'} as Grip;
const pen: Thing = {
  draw: <g><line x1={0} y1={-44} x2={0} y2={30} stroke="#27324a" strokeWidth={6} strokeLinecap="round" /><path d="M-3 30 L3 30 L0 44 Z" fill="#111" /></g>,
  grips: {hold: tips}, points: {tip: [0, 44]},
};
const key: Thing = {
  draw: <g><circle cx={0} cy={-24} r={9} fill="none" stroke="#b08a2e" strokeWidth={4} /><line x1={0} y1={-15} x2={0} y2={30} stroke="#b08a2e" strokeWidth={5} /><path d="M0 22 h12 v5 h-12 M0 14 h9 v4 h-9" fill="#b08a2e" /></g>,
  grips: {hold: tips}, points: {tip: [0, 30]},
};
export const things = {box, pen, key};

/** Metres: X right, Y up, Z away from the camera. He stands at x 1, facing right (90). Everything else is the scene's. */
export const stage = camera({horizon: 300});
const at = (x: number) => stage.at(kai, [x, 3]);
const start = () => character(kai, {facing: 90, place: at(1)}).things(things);   // tell him what the things are, once

/** A high shelf, a box off the floor in both hands, carried to a table. Follow does the bending, the toes and the squat. */
export const shelfBoxTable = () =>
  start()
    .at(0).reach('R', [1.55, 1.5, 3])                          // above his head: shoulder, chest, up on the toes, never a step
    .at(40).rest('R')
    .at(60).pickUp('both', 'box', {from: [1.5, 0, 3]})         // squat, both hands to the grips, the hands close on frame `grip`, lift
    .atBeat('end').walk({to: [2.4, 3]})                        // no arm swing: the box rides level
    .atBeat('end').stand().after(40).putDown('both', {to: [2.85, 0.45, 3]});        // onto the table; Frame.things.box.at says where it lies now

/** Seated at a desk, writing with the pen: the hips are locked by the seat, so the chest and shoulder reach. */
export const writeSeated = () =>
  start()
    .at(0).sit({seat: [1.0, 0.45, 3.0], back: [0.7, 0.85, 3.0], facing: 90})
    .at(50).carry('R', 'pen')                                  // the pen must be held, and known
    .at(80).write('R', 'pen', {on: {at: [1.3, 0.8, 2.95]}});  // its tip traces a scribble on the paper (the scene draws the paper)

/** A key in a lock: the tip goes in along its axis, the key turns 90 degrees and back, then out. */
export const unlockDoor = () =>
  start()
    .at(0).carry('R', 'key')
    .at(20).unlock('R', 'key', {at: [1.6, 1.0, 2.95]});

/** `with` and the arm control: the fingertip on a button, a pinch on a coin, the pen tip held at 45 degrees. */
export const aimedHands = () =>
  start()
    .at(0).reach('R', [1.5, 1.2, 2.95], {with: 'index'})
    .at(30).reach('L', [1.4, 1.1, 3.1], {with: 'pinch'})
    .at(60).carry('R', 'pen').reach('R', [1.5, 0.9, 2.95], {with: 'tip', held: 'pen', angle: 45});

void moves;
