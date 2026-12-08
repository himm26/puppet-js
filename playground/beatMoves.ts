// Two tuned built-ins saved as named moves, made only with beat values (docs/for-agents.md, Beats): a calm jump and a
// limping walk. Leela is the one they were judged on, but they are the same for every character.

import {defineMove} from '../src/index';
import type {SideName} from '../src/index';

/**
 * A casual standing jump, not an athlete's: the arms swing back a little, come up to about shoulder height with the
 * elbows bent, the knees tuck only a little and the landing is soft and deep.
 */
export const calmJump = defineMove('calmJump', (c, height: number = 0.7) => {
  c.jump({
    height,
    crouch: {dur: 12, root: -0.5, shift: -0.05, pelvis: 32, spine: 14, neck: -14, armL: {up: -25, bend: 25}, armR: {up: -30, bend: 25}},
    push: {dur: 5, foot: 40, stretch: 1.04, armL: {up: 100, bend: 50, out: 12}, armR: {up: 94, bend: 50, out: 12}},
    air: {dur: 15, armL: {up: 35, bend: 45, out: 18}, armR: {up: 29, bend: 45, out: 18}, peak: {armL: {up: 90, bend: 50, out: 16}, armR: {up: 84, bend: 50, out: 16}, tuck: 0.2, pelvis: 8, spine: 4}},
    land: {dur: 5, root: -0.55, pelvis: 30, spine: 14, armL: {up: 22, bend: 50}, armR: {up: 16, bend: 50}},
    recover: {dur: 20},
  });
}, {length: 57, beats: {crouch: 0, push: 12, air: 17, land: 32, recover: 37}, about: 'A calm, small jump on the spot or forward: arms to shoulder height, a small tuck, a soft landing. Argument: height in head heights (default 0.7).'});

/**
 * A limp: the sore leg (default right) is down for less time, steps short, is lifted little and pushes off less; the walk
 * slows down and leans a little forward. Open-ended like a walk: call `stand()` to stop.
 */
export const limp = defineMove('limp', (c, sore: SideName = 'R') => {
  const R = sore === 'R' || sore === 'right', two = (sound: number, hurt: number) => (R ? {L: sound, R: hurt} : {L: hurt, R: sound});
  c.walk({
    speed: 0.75,
    favour: {side: R ? 'R' : 'L', amount: 1},
    stride: {
      contact: two(1.9, 1.15), reach: two(0.07, 0.02), kneeLift: two(0.11, 0.03), heelKick: two(0.2, 0.06),
      footLand: two(-25, -8), toeOff: two(32, 12), armSwing: two(18, 8), lean: 9,
    },
  });
}, {about: 'A limp on one leg (default right): a shorter stance, a shorter and lower step and less push-off on the sore side. Call stand() to stop.'});
