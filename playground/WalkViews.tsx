// Walk demo: the same five steps in the three supported views, side by side, with a fixed camera so the travel
// shows. The front pane uses a steeper camera tilt, or a walk toward the camera would barely move on screen.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character} from '../src/motion/timeline';
import {Placement} from '../src/body/skeleton';
import {daylight} from '../src/scene/light';

export const WALK_VIEWS_FRAMES = 150;

const W = 640, FLOOR = 860, S = 58;
const panes = [
  {name: 'side', facing: 90, from: [50, FLOOR], tilt: 10},
  {name: 'three-quarter', facing: 45, from: [W + 70, FLOOR - 60], tilt: 10},
  {name: 'front', facing: 0, from: [2 * W + 320, FLOOR - 230], tilt: 22},
].map((p) => {
  const place: Placement = {x: p.from[0], y: p.from[1], scale: S, tilt: p.tilt};
  return {...p, place, ch: character(kai, {facing: p.facing, seed: p.from[0]}).at(15).walk({speed: 1, steps: 5})};
});

export const WalkViews: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox="0 0 1920 1080">
        <rect x={0} y={FLOOR - 140} width={1920} height={360} fill="#e2d8c7" />
        {panes.map((p, i) => {
          const fr = p.ch.frame(f, p.place);
          return (
            <g key={p.name}>
              <svg x={i * W} y={0} width={W} height={1080} viewBox={`${i * W} 0 ${W} 1080`}>
                {fr.contacts.map((c) => <ellipse key={c.name} cx={c.at[0]} cy={c.at[1]} rx={24} ry={5} fill="#5b4a3a" opacity={0.08 + 0.2 * c.press} />)}
                <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
              </svg>
              {i > 0 ? <line x1={i * W} y1={0} x2={i * W} y2={1080} stroke="#c9bda8" strokeWidth={3} /> : null}
              <text x={i * W + 28} y={60} fontSize={34} fontFamily="sans-serif" fill="#6b5e4c">{p.name}</text>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
