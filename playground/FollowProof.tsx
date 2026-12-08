// Follow (plan 4, ticket 01): a high shelf, a far reach and the floor, each as the arm alone (follow 0) and with the body
// helping, at frames through the reach and home again. Side view. Not in the check script's reference pictures: the
// human judges it against photos first.

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character, Character} from '../src/motion/timeline';
import {daylight} from '../src/scene/light';
import type {V2} from '../src/math';

export const FOLLOW_PROOF_FRAMES = 1;
const W = 2400, RH = 440, GROUND = 400, SCALE = 46, T0 = 10;
const place = {x: 0, y: GROUND, scale: SCALE, tilt: 8};
const shoulder = character(kai, {facing: 90, place}).frame(0).rig.s.shoulderR;
/** A point [forward, up] in head heights from the near shoulder, as scene px. */
const from = (fwd: number, up: number): V2 => [shoulder[0] + fwd * SCALE, shoulder[1] - up * SCALE];
const shelf = from(0.9, 1.8), far = from(2.1, 0), floor: V2 = [shoulder[0] + 0.7 * SCALE, GROUND - 4];
/** The nearest point to `to` on the line from the shoulder that the arm alone reaches (follow 0 throws past it). */
const within = (to: V2): V2 => { const d = [to[0] - shoulder[0], to[1] - shoulder[1]], k = Math.min(1, (1.45 * SCALE) / Math.hypot(d[0], d[1])); return [shoulder[0] + d[0] * k, shoulder[1] + d[1] * k]; };
const mk = (to: V2, follow: number) => character(kai, {facing: 90, place}).at(T0).reach('R', to, {follow}).at(T0 + 34).rest('R');
const keys: [string, number][] = [['start', T0], ['going', T0 + 6], ['going', T0 + 10], ['there', T0 + 14], ['holding', T0 + 26], ['coming home', T0 + 40], ['home', T0 + 58]];
type Row = {label: string; ch: Character; to: V2; aim?: V2};
const rows: Row[] = [
  {label: 'high shelf, the body helps', ch: mk(shelf, 1), to: shelf},
  {label: 'high shelf, arm alone (follow 0): as far as it goes on that line', ch: mk(within(shelf), 0), to: shelf, aim: within(shelf)},
  {label: 'far reach, the body helps', ch: mk(far, 1), to: far},
  {label: 'the floor, the body helps', ch: mk(floor, 1), to: floor},
  {label: 'the floor, arm alone (follow 0): as far as it goes on that line', ch: mk(within(floor), 0), to: floor, aim: within(floor)},
];

export const FollowProof: React.FC = () => (
  <AbsoluteFill style={{background: '#efe8dc'}}>
    <svg viewBox={`0 0 ${W} ${rows.length * RH}`}>
      {rows.map((r, ri) =>
        keys.map(([label, g], i) => {
          const CW = W / keys.length, fr = r.ch.frame(g, place), cx = 0;
          return (
            <svg key={`${ri}-${i}`} x={i * CW} y={ri * RH} width={CW} height={RH} viewBox={`${cx - CW / 2 + 60} 0 ${CW} ${RH}`} preserveAspectRatio="xMidYMax meet">
              <line x1={cx - CW / 2} x2={cx + CW / 2} y1={GROUND} y2={GROUND} stroke="#c9bda8" strokeWidth={2} />
              <circle cx={r.to[0]} cy={r.to[1]} r={7} fill="none" stroke="#c0392b" strokeWidth={3} />
              {r.aim && <circle cx={r.aim[0]} cy={r.aim[1]} r={7} fill="none" stroke="#2e8b57" strokeWidth={3} strokeDasharray="4 3" />}
              <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
              <text x={cx + 60} y={RH - 8} textAnchor="middle" fontSize={22} fontFamily="sans-serif" fill="#6b5e4c">{label}</text>
            </svg>
          );
        }),
      )}
      {rows.map((r, ri) => <text key={r.label} x={12} y={ri * RH + 30} fontSize={28} fontFamily="sans-serif" fontWeight={700} fill="#4b3f30">{r.label}</text>)}
    </svg>
  </AbsoluteFill>
);
export const proofCharacters = rows.map((r) => r.ch);
