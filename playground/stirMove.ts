// The stir example named move, written in playground/simpleMoves.ts. A project keeps moves like this in its own files
// and imports them where needed.

import type {SideName} from '../src/motion/timeline';
export {stir} from './simpleMoves';

// To call it as `kai.stir('R')`, a project adds this declaration once (the method itself is installed by defineMove):
declare module '../src/motion/timeline' {
  interface Character { stir(side?: SideName, turns?: number): this }
}
