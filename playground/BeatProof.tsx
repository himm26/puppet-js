// Quality proof sheet (ticket 10): Leela's built-in jump against the calm jump at their beat frames, and a plain walk
// against the limp over one stride, side view. Not in the check script's reference pictures until the human has judged
// it against photos.

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Puppet} from './Puppet';
import {leela} from '../characters/leela';
import {character, Character} from '../src/motion/timeline';
import {daylight} from '../src/scene/light';
import {calmJump, limp} from './beatMoves';

export const BEAT_PROOF_FRAMES = 1;
const W = 2400, RH = 440, GROUND = 400, SCALE = 46, T0 = 10;
const place = {x: 0, y: GROUND, scale: SCALE, tilt: 8};
const mk = () => character(leela, {facing: 90, place}).at(T0);

/** The frames of a jump to show: bottom of the crouch, off the ground, top of the arc, deepest squash, standing again. */
const jumpKeys = (c: Character): [string, number][] => {
  const at = (n: string) => c.atBeat(n).cursor;
  const air = at('air'), land = at('land');
  return [['crouch', at('push')], ['off the ground', air], ['top of the arc', Math.round((air + land) / 2)], ['deepest landing', at('recover')], ['standing again', at('end')]];
};
const stride = (n: number, from: number, len: number): [string, number][] =>
  Array.from({length: n}, (_, i) => Math.round(from + (len * i) / n)).map((f) => [`frame ${f - T0}`, f]);

type Row = {label: string; ch: Character; keys: [string, number][]; travels: boolean};
const jumpA = mk().jump(), jumpB = mk().do(calmJump);
const rows: Row[] = [
  {label: 'jump, built-in', ch: jumpA, keys: jumpKeys(mk().jump()), travels: false},
  {label: 'calm jump (named move)', ch: jumpB, keys: jumpKeys(mk().do(calmJump)), travels: false},
  {label: 'walk, plain (one stride)', ch: mk().walk(), keys: stride(8, 90, 33), travels: true},
  {label: 'limp, sore right leg (one stride)', ch: mk().do(limp, 'R'), keys: stride(8, 90, 38), travels: true},
];

export const BeatProof: React.FC = () => (
  <AbsoluteFill style={{background: '#efe8dc'}}>
    <svg viewBox={`0 0 ${W} ${rows.length * RH}`}>
      {rows.map((r, ri) =>
        r.keys.map(([label, g], i) => {
          const CW = W / r.keys.length, fr = r.ch.frame(g, place);
          // The walkers travel: centre each cell on the feet.
          const cx = r.travels ? fr.contacts.reduce((s, c) => s + c.at[0], 0) / fr.contacts.length : 0;
          return (
            <svg key={`${ri}-${i}`} x={i * CW} y={ri * RH} width={CW} height={RH} viewBox={`${cx - CW / 2} 0 ${CW} ${RH}`} preserveAspectRatio="xMidYMax meet">
              <line x1={cx - CW / 2} x2={cx + CW / 2} y1={GROUND} y2={GROUND} stroke="#c9bda8" strokeWidth={2} />
              <Puppet skin={leela} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
              <text x={cx} y={RH - 8} textAnchor="middle" fontSize={22} fontFamily="sans-serif" fill="#6b5e4c">{`${label}`}</text>
            </svg>
          );
        }),
      )}
      {rows.map((r, ri) => <text key={r.label} x={12} y={ri * RH + 30} fontSize={28} fontFamily="sans-serif" fontWeight={700} fill="#4b3f30">{r.label}</text>)}
    </svg>
  </AbsoluteFill>
);
