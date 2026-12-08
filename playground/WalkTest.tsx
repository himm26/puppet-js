// Speed test: stroll, walk and brisk walk side by side, each from standing to a stop at the same mark. One number (speed)
// drives the whole gait; the labels show the ground speed the library reports for it.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character, gaitSpeed, travelPx, Speed} from '../src/motion/timeline';
import {Placement} from '../src/body/skeleton';
import {daylight} from '../src/scene/light';

export const WALK_TEST_FRAMES = 300;

const START = 140, MARK = 1150;
const lanes = ([
  {name: 'stroll', speed: 'stroll', place: {x: START, y: 320, scale: 62, tilt: 8}},
  {name: 'walk', speed: 1, place: {x: START, y: 660, scale: 62, tilt: 8}},
  {name: 'brisk', speed: 'brisk', place: {x: START, y: 1000, scale: 62, tilt: 8}},
] as {name: string; speed: Speed; place: Placement}[]).map((l) => ({...l, ch: character(kai, {facing: 65, seed: l.place.y}).at(12).walk({speed: l.speed, to: [MARK, l.place.y]})}));

export const WalkTest: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox="0 0 1920 1080">
        {lanes.map((l) => {
          const fr = l.ch.frame(f, l.place), y = l.place.y;
          const hs = gaitSpeed('walk', l.speed, kai.body), px = travelPx(kai.body, 'walk', l.speed, l.place, 90)[0];
          return (
            <g key={l.name}>
              <rect x={0} y={y} width={1920} height={66} fill="#e2d8c7" />
              {Array.from({length: 20}, (_, i) => <line key={i} x1={i * 100} y1={y} x2={i * 100} y2={y + 16} stroke="#b9ad97" strokeWidth={3} />)}
              <line x1={MARK} y1={y - 300} x2={MARK} y2={y + 30} stroke="#d9634a" strokeWidth={4} strokeDasharray="10 8" />
              {fr.contacts.map((c) => <ellipse key={c.name} cx={c.at[0]} cy={c.at[1]} rx={26} ry={5} fill="#5b4a3a" opacity={0.08 + 0.2 * c.press} />)}
              <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
              <text x={30} y={y + 46} fontSize={26} fontFamily="sans-serif" fill="#6b5e4c">
                {`${l.name}  speed ${typeof l.speed === 'string' ? {stroll: 0.65, brisk: 1.35}[l.speed as 'stroll'] : l.speed}  ·  ${hs.toFixed(1)} heads/s  ·  ${Math.round(px)} px/s`}
              </text>
            </g>
          );
        })}
        <text x={1890} y={50} textAnchor="end" fontSize={30} fontFamily="sans-serif" fill="#6b5e4c">{`frame ${f}`}</text>
      </svg>
    </AbsoluteFill>
  );
};
