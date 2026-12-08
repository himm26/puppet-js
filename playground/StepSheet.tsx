// Kai steps up onto a curb and down off it (plan 3, ticket 07). A flat scene: the ground is described once, in px, on the
// placement; the curb below is only drawn here, the library draws no ground. Frame 0 = two strips, the step up on top
// and the step down below (start, lead foot at the top of its lift, placed, weight over it, trail foot swinging, done).
// Any other frame plays the step up, then the step down.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character} from '../src/motion/timeline';
import {ground, block} from '../src/scene/ground';
import {daylight} from '../src/scene/light';

export const STEP_SHEET_FRAMES = 90;

const H = 45, SCALE = 85, Y = 900;
const upBlock = block({x: 150, w: 400, h: H}), downBlock = block({x: -200, w: 370, h: H});
const upPlace = {x: 100, y: Y, scale: SCALE, tilt: 8, ground: ground([upBlock])};
const downPlace = {x: 110, y: Y, scale: SCALE, tilt: 8, ground: ground([downBlock])};
// Up a curb he faces (to its edge at x 150), then off the far side of one.
const up = character(kai, {facing: 90, place: upPlace}).at(0).step({to: upBlock});
const down = character(kai, {facing: 90, place: downPlace}).at(0).step({to: [195, Y]});

const STRIP = [0, 7, 11, 15, 21, 34];
const W = 1920 / STRIP.length, ROW = 540;

const Panel: React.FC<{ch: typeof up; place: typeof upPlace; f: number; curb: [number, number]; x: number; y: number}> = ({ch, place, f, curb, x, y}) => {
  const fr = ch.frame(f, place);
  return (
    <svg x={x} y={y} width={W} height={ROW} viewBox={`${place.x - 80} ${place.y - 495} 320 ${ROW * (320 / W)}`} preserveAspectRatio="xMidYMin meet">
      <rect x={curb[0]} y={Y - H} width={curb[1] - curb[0]} height={H + 60} fill="#c9bda8" stroke="#8f8370" strokeWidth={2} />
      <line x1={place.x - 100} x2={place.x + 400} y1={Y} y2={Y} stroke="#8f8370" strokeWidth={2} />
      <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
    </svg>
  );
};

export const StepSheet: React.FC = () => {
  const f = useCurrentFrame();
  if (f > 0) {
    // Playing: the step up, a pause, then the step down.
    const g = f < 45 ? f : f - 45;
    const play = f < 45 ? up : down, place = f < 45 ? upPlace : downPlace;
    const fr = play.frame(g, place);
    const curb: [number, number] = f < 45 ? [150, 550] : [-200, 170];
    return (
      <AbsoluteFill style={{background: '#efe8dc'}}>
        <svg viewBox={`${place.x - 200} ${place.y - 480} 960 540`}>
          <rect x={curb[0]} y={Y - H} width={curb[1] - curb[0]} height={H + 80} fill="#c9bda8" stroke="#8f8370" strokeWidth={2} />
          <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
        </svg>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox="0 0 1920 1080">
        {STRIP.map((g, i) => (
          <g key={g}>
            <Panel ch={up} place={upPlace} f={g} curb={[150, 550]} x={i * W} y={0} />
            <Panel ch={down} place={downPlace} f={g} curb={[-200, 170]} x={i * W} y={ROW} />
            <text x={W * (i + 0.5)} y={ROW - 8} textAnchor="middle" fontSize={26} fontFamily="sans-serif" fill="#6b5e4c">{`frame ${g}`}</text>
          </g>
        ))}
      </svg>
    </AbsoluteFill>
  );
};
