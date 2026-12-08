// Head close-ups where the face points nearly straight up or down (the head drawing's pole), in three rows:
//   1. head pitch -100 to +100 degrees in 15 steps, seen from the side,
//   2. the same, seen from the front,
//   3. the whole body turned a full circle (pelvis 0 to 360 degrees), seen from the side.
// Every cell is a head and shoulders close-up with its pitch/yaw/roll as the drawing receives them.

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Puppet} from './Puppet';
import {leela} from '../characters/leela';
import {character} from '../src/motion/timeline';
import {daylight} from '../src/scene/light';
import type {Pose} from '../src/body/pose';

const Z = 230, C = 270, N = 15;
const HP = {x: 0, y: 340, scale: 56, tilt: 8};
const deg = (r: number) => Math.round((r * 180) / Math.PI);
const fixed = (p: Pose): Pose => ({...p, pelvis: 0, spine: 0, chest: 0, neck: 0, head: {yaw: 0, pitch: 0, roll: 0}});

type Row = {facing: number; label: string; value: (i: number) => number; set: (p: Pose, v: number) => Pose};
const ROWS: Row[] = [
  {facing: 90, label: 'pitch', value: (i) => -100 + (i * 200) / (N - 1), set: (p, v) => ({...fixed(p), head: {yaw: 0, pitch: v, roll: 0}})},
  {facing: 0, label: 'pitch', value: (i) => -100 + (i * 200) / (N - 1), set: (p, v) => ({...fixed(p), head: {yaw: 0, pitch: v, roll: 0}})},
  {facing: 90, label: 'turn', value: (i) => (i * 360) / N, set: (p, v) => ({...fixed(p), pelvis: v})},
];

export const HeadPole: React.FC = () => (
  <AbsoluteFill style={{background: '#efe8dc'}}>
    <svg viewBox={`0 0 ${N * C} ${ROWS.length * C}`}>
      {ROWS.map((row, r) => {
        const ch = character(leela, {facing: row.facing, place: HP}).at(0).every((p, f) => row.set(p, row.value(f)));
        return Array.from({length: N}, (_, i) => {
          const fr = ch.frame(i, HP), h = fr.rig.s.head, hv = fr.rig.headView;
          return (
            <svg key={`${r}-${i}`} x={i * C} y={r * C} width={C} height={C} viewBox={`${h[0] - Z / 2} ${h[1] - Z / 2} ${Z} ${Z}`}>
              <Puppet skin={leela} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
              <text x={h[0]} y={h[1] + Z / 2 - 14} textAnchor="middle" fontSize={9} fontFamily="sans-serif" fill="#6b5e4c">{`${row.label} ${Math.round(row.value(i))}`}</text>
              <text x={h[0]} y={h[1] + Z / 2 - 4} textAnchor="middle" fontSize={8} fontFamily="sans-serif" fill="#8a7d6b">{`y${deg(hv.yaw)} p${deg(hv.pitch)} r${deg(hv.roll)}`}</text>
            </svg>
          );
        });
      })}
    </svg>
  </AbsoluteFill>
);
