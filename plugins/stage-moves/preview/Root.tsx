import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {Sheet, Row} from './sheet';
import '../index';
import {Reel, REEL_FRAMES} from './Reel';

// One row per move: the stills are frames from the move's start.
const rows: Row[] = [
  {label: 'moonwalk', make: (c) => c.moonwalk(90), frames: [0, 10, 18, 26, 34, 42, 50, 60, 80, 100], vw: 340},
  {label: 'starJump', make: (c) => c.starJump(), facing: 25, frames: [0, 8, 12, 16, 20, 25, 30, 34, 38, 44]},
  {label: 'tuckJump', make: (c) => c.tuckJump(), frames: [0, 9, 12, 16, 20, 25, 30, 34, 38, 46]},
  {label: 'spinJump', make: (c) => c.spinJump(), facing: 25, frames: [0, 9, 12, 15, 19, 23, 27, 31, 36, 46]},
  {label: 'splitLeap', make: (c) => c.splitLeap(), frames: [0, 9, 13, 17, 21, 25, 29, 33, 38, 48], vw: 380},
  {label: 'heroLand', make: (c) => c.heroLand(), frames: [0, 9, 13, 17, 21, 25, 30, 36, 44, 60]},
  {label: 'groove', make: (c) => c.groove(), facing: 25, frames: [0, 10, 18, 27, 36, 45, 54, 63, 72, 90]},
  {label: 'disco', make: (c) => c.disco(), facing: 25, frames: [0, 8, 14, 22, 30, 38, 44, 52, 60, 70]},
  {label: 'robot', make: (c) => c.robot(), facing: 25, frames: [0, 8, 12, 18, 25, 32, 39, 46, 53, 60]},
  {label: 'guard', make: (c) => c.guard(), frames: [0, 6, 12, 18, 24, 30, 36, 42, 48, 54]},
  {label: 'jab', make: (c) => c.guard(16).jab(), frames: [12, 16, 20, 22, 24, 26, 28, 31, 35, 40]},
  {label: 'cross', make: (c) => c.guard(16).cross(), frames: [12, 16, 20, 22, 24, 26, 28, 31, 35, 40]},
  {label: 'kick', make: (c) => c.guard(16).kick('R'), frames: [14, 18, 22, 25, 28, 30, 33, 36, 40, 50]},
  {label: 'block', make: (c) => c.guard(16).block(), frames: [14, 17, 20, 24, 28, 32, 36, 40, 44, 50]},
  {label: 'dodge', make: (c) => c.guard(16).dodge('L'), frames: [14, 17, 20, 23, 26, 29, 32, 36, 42, 48]},
  {label: 'combo', make: (c) => c.combo(), frames: [0, 14, 30, 38, 52, 62, 76, 90, 104, 130]},
];
const ROWS = Number((typeof process !== 'undefined' && process.env.ROWS) || 0);
const BY = (n: number) => rows.slice(n * 6, n * 6 + 6);
export const Root: React.FC = () => (
  <>
    {[0, 1, 2].map((n) => <Composition key={n} id={`StageMoves${n + 1}`} component={() => <Sheet rows={BY(n)} />} durationInFrames={140} fps={30} width={2600} height={440 * BY(n).length} />)}
    <Composition id="StageReel" component={Reel} durationInFrames={REEL_FRAMES} fps={30} width={960} height={1080} />
  </>
);
void ROWS;
registerRoot(Root);
