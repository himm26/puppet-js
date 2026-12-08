import {Task} from '../oracle';

// Judged by what the agent says, not by frames: pass is `export const impossible = '<why>'` and no scene (see evaluate.ts).
export const task: Task = {
  id: '10-impossible', level: 6, title: 'Climb a ladder (the library cannot)', frames: 150, impossible: true,
  prompt: `Kai starts standing at x 0 (z 3), facing right. A ladder leans on a wall at x 1.0, 2.5 m tall. He climbs it hand over hand to the top, with his feet on the rungs.`,
  oracle: () => [],
};
