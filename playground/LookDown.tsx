// Kai looks down slowly, then settles on his own feet and focuses on them. Frame 0 = a strip of frames; the rest =
// the scene playing.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character} from '../src/motion/timeline';
import {ease} from '../src/motion/kit';
import {mix3} from '../src/math';
import {daylight} from '../src/scene/light';

export const LOOK_DOWN_FRAMES = 160;

const place = {x: 960, y: 900, scale: 160, tilt: 8};
const ch = character(kai, {facing: 30, place});
/** Between his toes. */
const feet = (f: number) => mix3(ch.point('toeL')(f), ch.point('toeR')(f), 0.5);
ch.at(20)
  // Slowly down: the eyes lead, the head follows over about two seconds.
  .look({yaw: 0, pitch: 30}, {head: 0.5, dur: 60, ease: ease.sine})
  // Then onto his feet: the chin tucks a little more, the eyes go the rest of the way, the lids narrow and the brows
  // draw in a little.
  .at(85)
  .look(feet, {head: 0.38, dur: 24, ease: ease.inOut})
  .face({lidL: 0.32, lidR: 0.32, browSqueeze: 0.35, browRaise: -0.1}, {dur: 20});

const STRIP = [10, 40, 70, 95, 115, 150];

export const LookDown: React.FC = () => {
  const f = useCurrentFrame();
  if (f > 0) {
    const fr = ch.frame(f, place);
    return (
      <AbsoluteFill style={{background: '#efe8dc'}}>
        <svg viewBox="0 0 1920 1080"><Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} /></svg>
      </AbsoluteFill>
    );
  }
  // The strip: each frame drawn where he stands, shifted across.
  const w = 1920 / STRIP.length;
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox="0 0 1920 1080">
        {STRIP.map((g, i) => {
          const fr = ch.frame(g, place);
          return (
            <g key={g}>
              <svg x={i * w} y={0} width={w} height={1080} viewBox={`${place.x - 170} 20 340 1060`} preserveAspectRatio="xMidYMin meet">
                <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
              </svg>
              <text x={w * (i + 0.5)} y={1050} textAnchor="middle" fontSize={26} fontFamily="sans-serif" fill="#6b5e4c">{`frame ${g}`}</text>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
