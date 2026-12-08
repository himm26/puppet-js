// The stir example named move: a strip of frames. Frame 0 = the strip; the rest = the scene playing.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character} from '../src/motion/timeline';
import {daylight} from '../src/scene/light';
import './stirMove';

export const STIR_FRAMES = 120;
const place = {x: 960, y: 900, scale: 160, tilt: 8};
// The method form: kai.stir(...), after the type declaration in stirMove.ts.
const ch = character(kai, {facing: 30, place}).at(10).stir('R', 2);
const STRIP = [0, 20, 35, 50, 65, 80, 100];

export const Stir: React.FC = () => {
  const f = useCurrentFrame();
  const shown = f > 0 ? [f] : STRIP;
  const w = 1920 / shown.length;
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox="0 0 1920 1080">
        {shown.map((g, i) => {
          const fr = ch.frame(g, place);
          return (
            <svg key={g} x={i * w} y={0} width={w} height={1080} viewBox={`${place.x - 170} 20 340 1060`} preserveAspectRatio="xMidYMin meet">
              <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
              {f === 0 && <text x={place.x} y={1050} textAnchor="middle" fontSize={26} fontFamily="sans-serif" fill="#6b5e4c">{`frame ${g}`}</text>}
            </svg>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
