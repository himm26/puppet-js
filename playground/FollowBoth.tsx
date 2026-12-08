// Tickets 06a/06b: both arms reaching one point (floor, far, high shelf) and a wave right after a far reach, side view.
// Rows: one arm, both arms; then the floor reach ending in a wave. Not a reference picture: made to judge the fix by eye.
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character, Character} from '../src/motion/timeline';
import {daylight} from '../src/scene/light';
import type {V2} from '../src/math';

export const FOLLOW_BOTH_FRAMES = 1;
const W = 2400, RH = 440, GROUND = 400, SCALE = 46;
const place = {x: 0, y: GROUND, scale: SCALE, tilt: 8};
const shoulder = character(kai, {facing: 90, place}).frame(0).rig.s.shoulderR;
const from = (fwd: number, up: number): V2 => [shoulder[0] + fwd * SCALE, shoulder[1] - up * SCALE];
const floor = from(0.7, -3), far = from(2.1, 0), shelf = from(0.9, 1.8);
const mk = () => character(kai, {facing: 90, place}).at(0);
const one = (p: V2) => mk().reach('R', p, {look: false});
const both = (p: V2) => mk().reach('R', p, {look: false}).at(0).reach('L', p, {look: false});
const wave = (p: V2) => mk().reach('R', p, {look: false}).at(40).wave('R');
const rows: {label: string; ch: Character; to: V2; fr: number[]}[] = [
  {label: 'floor, one arm', ch: one(floor), to: floor, fr: [10, 20, 40, 60]},
  {label: 'floor, both arms', ch: both(floor), to: floor, fr: [10, 20, 40, 60]},
  {label: 'far, one arm', ch: one(far), to: far, fr: [10, 20, 40, 60]},
  {label: 'far, both arms', ch: both(far), to: far, fr: [10, 20, 40, 60]},
  {label: 'shelf, one arm', ch: one(shelf), to: shelf, fr: [10, 20, 40, 60]},
  {label: 'shelf, both arms', ch: both(shelf), to: shelf, fr: [10, 20, 40, 60]},
  {label: 'floor then wave (frames 40-52)', ch: wave(floor), to: floor, fr: [40, 44, 47, 50]},
];

export const FollowBoth: React.FC = () => (
  <AbsoluteFill style={{background: '#efe8dc'}}>
    <svg viewBox={`0 0 ${W} ${rows.length * RH}`}>
      {rows.map((r, ri) => r.fr.map((g, i) => {
        const CW = W / r.fr.length, fr = r.ch.frame(g, place);
        return (
          <svg key={`${ri}-${i}`} x={i * CW} y={ri * RH} width={CW} height={RH} viewBox={`${-CW / 2 + 60} 0 ${CW} ${RH}`} preserveAspectRatio="xMidYMax meet">
            <line x1={-CW / 2} x2={CW / 2} y1={GROUND} y2={GROUND} stroke="#c9bda8" strokeWidth={2} />
            <circle cx={r.to[0]} cy={r.to[1]} r={7} fill="none" stroke="#c0392b" strokeWidth={3} />
            <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
            <text x={60} y={RH - 8} textAnchor="middle" fontSize={22} fontFamily="sans-serif" fill="#6b5e4c">frame {g}</text>
          </svg>
        );
      }))}
      {rows.map((r, ri) => <text key={r.label} x={12} y={ri * RH + 30} fontSize={28} fontFamily="sans-serif" fontWeight={700} fill="#4b3f30">{r.label}</text>)}
    </svg>
  </AbsoluteFill>
);
