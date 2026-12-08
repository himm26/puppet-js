// press, write, unlock (plan 4, ticket 06): an elevator button pressed standing, a few words written seated at a desk, a key
// turned in a door lock. Side view, stills through the beats, the target ringed. Not in the check script's reference
// pictures: the human judges it against photos first.

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character, Character} from '../src/motion/timeline';
import {daylight} from '../src/scene/light';
import {heldIn, Thing, Grip} from '../src/draw/grips';
import '../src/index';

export const ACT_PROOF_FRAMES = 1;
const CW = 400, RH = 430, GROUND = 380, SCALE = 46, COLS = 6;
const place = {x: 150, y: GROUND, scale: SCALE, tilt: 8};
const tips = {shape: 'bar', size: 6, at: [0, 0], in: 'tips', axis: -90, thumb: 'tip'} as Grip;
const pen: Thing = {
  // A real pen, about 14 cm (a head is about 23 cm, 100 units): the tip a little past the fingertips, the rest back over the knuckles.
  draw: <g><line x1={0} y1={-46} x2={0} y2={11} stroke="#27324a" strokeWidth={4} strokeLinecap="round" /><path d="M-2 11 L2 11 L0 16 Z" fill="#111" /></g>,
  grips: {hold: tips}, points: {tip: [0, 16]},
};
const key: Thing = {
  draw: <g><circle cx={0} cy={-24} r={9} fill="none" stroke="#b08a2e" strokeWidth={4} /><line x1={0} y1={-15} x2={0} y2={30} stroke="#b08a2e" strokeWidth={5} /><path d="M0 22 h12 v5 h-12 M0 14 h9 v4 h-9" fill="#b08a2e" /></g>,
  grips: {hold: tips}, points: {tip: [0, 30]},
};
const things = {pen, key};
const mk = (facing = 90) => character(kai, {facing, place}).things(things);
const sh = mk().frame(0).rig.s.shoulderR;

// A: an elevator button, chest high, a little ahead.
const button: [number, number] = [sh[0] + 1.15 * SCALE, sh[1] + 0.15 * SCALE];
// B: seated at a desk, a sheet of paper on it.
const DESK = GROUND - 3.0 * SCALE, paper: [number, number] = [place.x + 0.8 * SCALE, DESK];
const paper3: [number, number] = [place.x + 0.6 * SCALE, DESK];
const seat = {seat: [place.x - 0.35 * SCALE, GROUND - 1.85 * SCALE] as [number, number], back: [place.x - 1.0 * SCALE, GROUND - 3.2 * SCALE] as [number, number], facing: 90};
// C: a door, its lock at hand height ahead.
const lock: [number, number] = [sh[0] + 1.25 * SCALE, sh[1] + 0.9 * SCALE];

type Row = {label: string; ch: Character; frames: number[]; ring: [number, number]; scene: 'button' | 'desk' | 'door'};
const rows: Row[] = [
  {label: 'press: reach, push (in about a centimetre, out), back', ch: mk().at(6).press('R', {at: button}), frames: [6, 14, 22, 27, 31, 40], ring: button, scene: 'button'},
  {label: 'write, seated, hips locked: reach, write (small loops along the line), back', ch: mk().at(0).sit(seat).at(50).carry('R', 'pen').at(80).write('R', 'pen', {on: {at: paper}}), frames: [80, 94, 108, 122, 138, 150], ring: paper, scene: 'desk'},
  {label: 'write, seen three-quarter: the other hand lies on the paper, the heel of the pen hand near the surface', ch: mk(55).at(0).sit({...seat, facing: 55}).at(50).carry('R', 'pen').at(80).write('R', 'pen', {on: {at: paper3}}), frames: [80, 94, 108, 122, 138, 150], ring: paper3, scene: 'desk'},
  {label: 'unlock: reach, insert, turn 90 and back, pull, back', ch: mk().at(0).carry('R', 'key').at(24).unlock('R', 'key', {at: lock}), frames: [24, 40, 50, 58, 68, 80], ring: lock, scene: 'door'},
];

const Set: React.FC<{row: Row}> = ({row}) => {
  if (row.scene === 'button') return <g><rect x={row.ring[0] + 4} y={row.ring[1] - 44} width={22} height={88} rx={4} fill="#c9c3b5" stroke="#2b2233" strokeWidth={2} /><circle cx={row.ring[0] + 4} cy={row.ring[1]} r={5} fill="#f2e6a0" stroke="#2b2233" strokeWidth={2} /></g>;
  if (row.scene === 'desk') return (
    <g>
      <rect x={place.x + 0.4 * SCALE} y={DESK} width={SCALE * 2.2} height={8} fill="#a98862" stroke="#2b2233" strokeWidth={2} />
      <rect x={place.x + 0.5 * SCALE} y={DESK + 8} width={6} height={GROUND - DESK - 8} fill="#8c6d49" stroke="#2b2233" strokeWidth={1.5} />
      <rect x={place.x + 0.4 * SCALE + SCALE * 2.2 - 8} y={DESK + 8} width={6} height={GROUND - DESK - 8} fill="#8c6d49" stroke="#2b2233" strokeWidth={1.5} />
      <rect x={place.x - 0.9 * SCALE} y={GROUND - 1.85 * SCALE + 6} width={SCALE * 1.0} height={6} fill="#7a6a58" stroke="#2b2233" strokeWidth={1.5} />
      <rect x={paper[0] - 20} y={DESK - 2} width={52} height={2} fill="#fff" stroke="#2b2233" strokeWidth={1} />
    </g>
  );
  return <g><rect x={row.ring[0] + 2} y={GROUND - 5.3 * SCALE} width={14} height={5.3 * SCALE} fill="#9a7a56" stroke="#2b2233" strokeWidth={2} /><rect x={row.ring[0] + 2} y={row.ring[1] - 8} width={14} height={16} rx={3} fill="#b9b3a5" stroke="#2b2233" strokeWidth={2} /></g>;
};

export const ActProof: React.FC = () => (
  <AbsoluteFill style={{background: '#efe8dc'}}>
    <svg viewBox={`0 0 ${COLS * CW} ${rows.length * RH}`}>
      {rows.map((r, ri) =>
        r.frames.map((g, i) => {
          const fr = r.ch.frame(g, place);
          return (
            <svg key={`${ri}-${i}`} x={i * CW} y={ri * RH} width={CW} height={RH} viewBox={`-20 0 ${CW} ${RH}`}>
              <line x1={-20} x2={CW} y1={GROUND} y2={GROUND} stroke="#c9bda8" strokeWidth={2} />
              <Set row={r} />
              <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} held={heldIn(fr, things)} />
              <circle cx={r.ring[0]} cy={r.ring[1]} r={5} fill="none" stroke="#c0392b" strokeWidth={2} />
              <text x={CW / 2 - 20} y={RH - 8} textAnchor="middle" fontSize={20} fontFamily="sans-serif" fill="#6b5e4c">frame {g}</text>
            </svg>
          );
        }),
      )}
      {rows.map((r, ri) => <text key={r.label} x={12} y={ri * RH + 26} fontSize={26} fontFamily="sans-serif" fontWeight={700} fill="#4b3f30">{r.label}</text>)}
    </svg>
  </AbsoluteFill>
);

export const actProofCharacters = rows.map((r) => r.ch);
