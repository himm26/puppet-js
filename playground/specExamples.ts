// The three tiny examples in docs/spec.md (read by scripts/reference.ts, so they are type checked and run).
import type {Timeline} from '../src/index';

export const walkAndWave = (c: Timeline) => c.walk({to: [4, 3]}).at(40).wave('R').look('camera');
export const jumpAcross = (c: Timeline) => c.jump({to: [1.5, 3]}).after(20).face('happy');
export const holdAndLook = (c: Timeline) => c.mood('tired').arm('R', {to: [0.7, -0.2, 0.2], space: 'chest', hand: 'grip'}).at(30).look({yaw: 25, pitch: 10});
