// Direct control test: Kai does things no built-in move does, from the script alone. From 20 the right arm stirs (a
// function of time), the left hand points (one finger set joint by joint) and the head nods on top of standing; from
// 90 a last-word hook leans him forward. Frame 0 = a strip of frames; the last frame = the pointing hand blending in,
// close up; the rest = the scene playing.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character} from '../src/motion/timeline';
import {Placement} from '../src/body/skeleton';
import {daylight} from '../src/scene/light';

export const CONTROL_FRAMES = 150;

const ch = character(kai, {facing: 30})
  .at(20)
  .arm('R', (t) => ({to: [0.62 + 0.08 * Math.cos(t / 5), -0.55, -0.18 + 0.08 * Math.sin(t / 5)], space: 'chest', hand: 'grip', exact: true}))
  .arm('L', {to: [0.9, 0.15, 0.35], space: 'chest'})
  .hand('L', {shape: {curl: {index: [0, 2, 0], middle: [90, 95, 60], ring: [90, 95, 60], little: [90, 95, 60]}, thumb: {opp: 0.8, bend: [30, 30]}}})
  .pose((p, t) => ({head: {...p.head, pitch: p.head.pitch + 10 + 6 * Math.sin(t / 7)}}))
  .at(90)
  .every((p, f) => ({...p, spine: p.spine + Math.min(1, (f - 90) / 20) * 14}));

const STRIP = [10, 30, 45, 60, 75, 110];
const BLEND = [19, 21, 23, 25, 27, 29];

export const Control: React.FC = () => {
  const f = useCurrentFrame();
  if (f === CONTROL_FRAMES - 1) return <Blend />;
  const frames = f === 0 ? STRIP : [f];
  const w = 1920 / frames.length;
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox="0 0 1920 1080">
        {frames.map((g, i) => {
          const place: Placement = {x: w * (i + 0.5), y: 900, scale: frames.length > 1 ? 95 : 160, tilt: 8};
          const fr = ch.frame(g, place);
          return (
            <g key={g}>
              <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
              <text x={w * (i + 0.5)} y={1000} textAnchor="middle" fontSize={26} fontFamily="sans-serif" fill="#6b5e4c">{`frame ${g}`}</text>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** The left hand as its pointing shape blends in (every second frame), cropped round the hand. */
const Blend: React.FC = () => (
  <AbsoluteFill style={{background: '#efe8dc'}}>
    <svg viewBox="0 0 1920 1080">
      {BLEND.map((g, i) => {
        const fr = ch.frame(g, {x: 0, y: 0, scale: 400, tilt: 8});
        const a = fr.rig.s.wristL, b = fr.rig.s.handL, h = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], vw = 260;
        return (
          <g key={g}>
            <svg x={20 + i * 315} y={200} width={290} height={290} viewBox={`${h[0] - vw / 2} ${h[1] - vw / 2} ${vw} ${vw}`}>
              <Puppet skin={kai} rig={fr.rig} face={fr.face} light={daylight} />
            </svg>
            <text x={165 + i * 315} y={530} textAnchor="middle" fontSize={26} fontFamily="sans-serif" fill="#6b5e4c">{`frame ${g}`}</text>
          </g>
        );
      })}
    </svg>
  </AbsoluteFill>
);
