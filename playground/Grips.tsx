// Grips test sheet: each way of holding a thing (columns), in four views of the hand (rows: 40 R, 40 L, -40 L, 90 R),
// cropped round the hand.

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {solve} from '../src/body/skeleton';
import {Character} from '../src/draw/Character';
import {Thing, Holding} from '../src/draw/grips';
import {kai} from '../characters/kai';
import {handPose} from './BodySheet';
import {phone} from './Sofa';
import {cup} from './Reel';

const ink = '#2b2233';

/** A pen, drawn upright (origin: its middle). */
const pen: Thing = {
  draw: (
    <g>
      <rect x={-1.6} y={-18} width={3.2} height={30} rx={1.4} fill="#3d6fb6" stroke={ink} strokeWidth={1} />
      <path d="M-1.6 12 L0 17 L1.6 12 Z" fill="#e9e2d0" stroke={ink} strokeWidth={1} strokeLinejoin="round" />
    </g>
  ),
  grips: {pen: {shape: 'bar', size: 3, at: [0, 6], in: 'tips'}},
};

/** A bottle, drawn upright (origin: the middle of its neck). */
const bottle: Thing = {
  draw: (
    <g>
      <path d="M-4 -12 L4 -12 L4 6 Q11 10 11 18 L11 46 Q0 50 -11 46 L-11 18 Q-11 10 -4 6 Z" fill="#7fb59a" stroke={ink} strokeWidth={1.5} strokeLinejoin="round" />
      <rect x={-5} y={-16} width={10} height={5} rx={1.5} fill="#d9634a" stroke={ink} strokeWidth={1.5} />
    </g>
  ),
  grips: {neck: {shape: 'bar', size: 8, at: [0, 0]}, body: {shape: 'bar', size: 22, at: [0, 30]}},
};

/** A bag hanging from its strap (origin: the middle of the strap's top). */
const bag: Thing = {
  draw: (
    <g>
      <path d="M-12 30 Q-12 0 0 0 Q12 0 12 30" fill="none" stroke="#6b4a3a" strokeWidth={3} />
      <rect x={-22} y={28} width={44} height={36} rx={5} fill="#b98a5a" stroke={ink} strokeWidth={1.5} />
    </g>
  ),
  grips: {strap: {shape: 'bar', size: 3, at: [0, 0], in: 'fingers'}},
};

/** An apple (origin: its middle). */
const apple: Thing = {
  draw: (
    <g>
      <circle cx={0} cy={0} r={10} fill="#c8473b" stroke={ink} strokeWidth={1.5} />
      <path d="M0 -9 q1 -5 4 -7" fill="none" stroke="#5b3a24" strokeWidth={1.5} />
    </g>
  ),
  grips: {apple: {shape: 'ball', size: 20, at: [0, 0]}},
};

const COLS: [string, Holding][] = [
  ['mug body', {thing: cup, by: 'body'}],
  ['mug handle', {thing: cup, by: 'handle'}],
  // A one-off change for this moment: one finger through the handle, the others loose.
  ['handle, 1 finger', {thing: cup, by: 'handle', grip: {fingers: ['index'], rest: 'open'}}],
  ['bottle neck', {thing: bottle, by: 'neck'}],
  ['bag strap', {thing: bag}],
  ['pen', {thing: pen}],
  ['apple', {thing: apple}],
  ['phone', {thing: phone(0.9)}],
];
const ROWS: [number, 'L' | 'R'][] = [[40, 'R'], [40, 'L'], [-40, 'L'], [90, 'R']];

const Cell: React.FC<{h: Holding; facing: number; side: 'L' | 'R'; x: number; y: number; w: number}> = ({h, facing, side, x, y, w}) => {
  const scale = 300;
  const rig = solve(kai.body, handPose('relaxed', facing), {x: 0, y: 0, scale});
  const a = rig.s[`wrist${side}`], b = rig.s[`hand${side}`];
  const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
  const vw = scale * 1.1;
  return (
    <g>
      <rect x={x} y={y} width={w} height={w} fill="#ece6da" />
      <svg x={x} y={y} width={w} height={w} viewBox={`${cx - vw / 2} ${cy - vw / 2} ${vw} ${vw}`}>
        <Character skin={kai} rig={rig} held={{[side]: h}} />
      </svg>
    </g>
  );
};

export const Grips: React.FC = () => (
  <AbsoluteFill style={{background: '#f4efe6'}}>
    <svg viewBox="0 0 1920 1080">
      {COLS.map(([name, h], i) => (
        <g key={name}>
          <text x={14 + i * 232 + 110} y={30} textAnchor="middle" fontSize={20} fontFamily="sans-serif" fill="#555">{name}</text>
          {ROWS.map(([fc, sd], j) => (
            <Cell key={j} h={h} facing={fc} side={sd} x={14 + i * 232} y={45 + j * 258} w={220} />
          ))}
        </g>
      ))}
    </svg>
  </AbsoluteFill>
);
