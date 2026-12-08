// `with` (plan 4, ticket 03): the index fingertip on a button, a pinch on a coin, a pen tip at 45 degrees on a point and a
// key tip turned 90 degrees, each at frames through the reach (the red ring is the target). Side view. Not in the check
// script's reference pictures: the human judges it against photos first.

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character, Character} from '../src/motion/timeline';
import {daylight} from '../src/scene/light';
import {heldIn, Thing, Grip} from '../src/draw/grips';
import type {V2} from '../src/math';

export const WITH_PROOF_FRAMES = 1;
const W = 2000, RH = 440, GROUND = 400, SCALE = 46, T0 = 10;
const place = {x: 0, y: GROUND, scale: SCALE, tilt: 8};
const shoulder = character(kai, {facing: 90, place}).frame(0).rig.s.shoulderR, shoulderL = character(kai, {facing: -90, place}).frame(0).rig.s.shoulderR;
const from = (fwd: number, up: number, dir = 1): V2 => dir > 0 ? [shoulder[0] + fwd * SCALE, shoulder[1] - up * SCALE] : [shoulderL[0] - fwd * SCALE, shoulderL[1] - up * SCALE];
const pen: Thing = {
  draw: <g><line x1={0} y1={-44} x2={0} y2={30} stroke="#27324a" strokeWidth={6} strokeLinecap="round" /><path d="M-3 30 L3 30 L0 44 Z" fill="#111" /></g>,
  grips: {hold: {shape: 'bar', size: 6, at: [0, 0], in: 'tips', axis: -90, thumb: 'tip'} as Grip},
  points: {tip: [0, 44]},
};
const key: Thing = {
  draw: <g><circle cx={0} cy={-24} r={9} fill="none" stroke="#b08a2e" strokeWidth={4} /><line x1={0} y1={-15} x2={0} y2={30} stroke="#b08a2e" strokeWidth={5} /><path d="M0 22 h12 v5 h-12 M0 14 h9 v4 h-9" fill="#b08a2e" /></g>,
  grips: {hold: {shape: 'bar', size: 6, at: [0, 0], in: 'tips', axis: -90, thumb: 'tip'} as Grip},
  points: {tip: [0, 30]},
};
const things = {pen, key};
const keys: [string, number][] = [['start', T0], ['going', T0 + 7], ['there', T0 + 16], ['holding', T0 + 30], ['home', T0 + 60]];
type Row = {label: string; ch: Character; to: V2; vx?: number};
const t1 = from(1.1, 0.4), t2 = from(1.0, -0.2), t3 = from(0.95, -0.9), t4 = from(1.0, 0.2);
const mk = (to: V2, o: Parameters<Character['reach']>[2], facing = 90) => character(kai, {facing, place}).things(things).at(T0).reach('R', to, o).at(T0 + 40).rest('R');
const rows: Row[] = [
  {label: "with: 'index' (press a button)", ch: mk(t1, {with: 'index'}), to: t1},
  {label: "with: 'pinch' (a coin)", ch: mk(t2, {with: 'pinch'}), to: t2},
  {label: "with: 'tip', pen at angle 45", ch: mk(t3, {with: 'tip', held: 'pen', angle: 45}), to: t3},
  {label: "same call facing left (angle 45 leans forward)", ch: mk(from(0.95, -0.9, -1), {with: 'tip', held: 'pen', angle: 45}, -90), to: from(0.95, -0.9, -1), vx: -120},
  {label: "with: 'tip', key turn 90", ch: mk(t4, {with: 'tip', held: 'key', turn: 90}), to: t4},
];

export const WithProof: React.FC = () => (
  <AbsoluteFill style={{background: '#efe8dc'}}>
    <svg viewBox={`0 0 ${W} ${rows.length * RH}`}>
      {rows.map((r, ri) =>
        keys.map(([label, g], i) => {
          const CW = W / keys.length, fr = r.ch.frame(g, place), cx = 0;
          return (
            <svg key={`${ri}-${i}`} x={i * CW} y={ri * RH} width={CW} height={RH} viewBox={`${cx - CW / 2 + (r.vx ?? 60)} 0 ${CW} ${RH}`} preserveAspectRatio="xMidYMax meet">
              <line x1={cx - CW / 2} x2={cx + CW / 2} y1={GROUND} y2={GROUND} stroke="#c9bda8" strokeWidth={2} />
              <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} held={heldIn(fr, things)} />
              <circle cx={r.to[0]} cy={r.to[1]} r={6} fill="none" stroke="#c0392b" strokeWidth={2.5} />
              <text x={cx + (r.vx ?? 60)} y={RH - 8} textAnchor="middle" fontSize={22} fontFamily="sans-serif" fill="#6b5e4c">{label}</text>
            </svg>
          );
        }),
      )}
      {rows.map((r, ri) => <text key={r.label} x={12} y={ri * RH + 30} fontSize={28} fontFamily="sans-serif" fontWeight={700} fill="#4b3f30">{r.label}</text>)}
    </svg>
  </AbsoluteFill>
);
export const proofCharacters = rows.map((r) => r.ch);
