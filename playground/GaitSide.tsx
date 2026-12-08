// Side view of the steady gaits for before/after comparisons: walk, brisk walk, jog and run, each started from standing
// and followed by the camera (the floor ticks show the ground going by). Half width so two renders sit side by side.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character} from '../src/motion/timeline';
import {Placement} from '../src/body/skeleton';
import {daylight} from '../src/scene/light';

export const GAIT_SIDE_FRAMES = 240;

const W = 960, SCALE = 52;
const lanes = [
  {name: 'walk 1', kind: 'walk' as const, speed: 1},
  {name: 'brisk walk 1.35', kind: 'walk' as const, speed: 1.35},
  {name: 'jog 0.55', kind: 'run' as const, speed: 0.55},
  {name: 'run 1', kind: 'run' as const, speed: 1},
].map((l, i) => {
  const place: Placement = {x: W / 2, y: 240 + 270 * i, scale: SCALE, tilt: 6};
  return {...l, place, ch: character(kai, {facing: 90, seed: 3})[l.kind]({speed: l.speed, steps: 60})};
});

export const GaitSide: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox={`0 0 ${W} 1080`}>
        {lanes.map((l) => {
          const fr = l.ch.frame(f, l.place), gx = fr.ground[0], y = l.place.y;
          return (
            <g key={l.name}>
              <rect x={0} y={y} width={W} height={30} fill="#e2d8c7" />
              {Array.from({length: 12}, (_, i) => {
                const x = (((i * 100 - gx) % 1200) + 1200) % 1200 - 100;
                return <line key={i} x1={x} y1={y} x2={x} y2={y + 16} stroke="#b9ad97" strokeWidth={3} />;
              })}
              <g transform={`translate(${W / 2 - gx} 0)`}>
                {fr.contacts.map((c) => <ellipse key={c.name} cx={c.at[0]} cy={c.at[1]} rx={24} ry={5} fill="#5b4a3a" opacity={0.08 + 0.2 * c.press} />)}
                <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
              </g>
              <text x={20} y={y - 200} fontSize={24} fontFamily="sans-serif" fill="#6b5e4c">{l.name}</text>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
