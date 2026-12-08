// Beat overrides to copy (shown in docs/for-agents.md, which reads these sources, so they are type checked).
// Each changes only the beats it names; everything else stays built in.

import type {Timeline} from '../src/index';

/** A calm jump: arms not flung up, a smaller tuck, a shallower crouch and a softer landing. */
export const calmJump = (c: Timeline) =>
  c.jump({
    height: 0.8,
    crouch: {root: -0.4, pelvis: 25, armL: {up: -30}, armR: {up: -30}},
    push: {armL: {up: 70}, armR: {up: 64}},
    air: {dur: 16, peak: {armL: {up: 90}, armR: {up: 84}, tuck: 0.2}},
    land: {root: -0.45, pelvis: 22},
  });

/** A heavy, tired walk: short slow steps, feet barely lifted, arms hanging, head down; the left leg favoured a little. */
export const heavyWalk = (c: Timeline) =>
  c.walk({
    mood: 'tired',
    stride: {cadence: 1.3, contact: 1.2, kneeLift: 0.06, heelKick: 0.1, armSwing: {L: 6, R: 3}, elbow: 14, lean: 7, hipDrop: -0.05},
    start: {lean: 4, head: -8},
    favour: {side: 'L', amount: 0.4},
  });

/** The same walk, set partway through: he starts to tire at frame 60 and the stride blends over 30 frames. */
export const tiresMidWalk = (c: Timeline) => c.walk().at(60).walk({stride: {cadence: 1.3, contact: 1.2, kneeLift: 0.06, armSwing: 4, lean: 7}, dur: 30});
