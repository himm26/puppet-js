// Ticket 10 sheet: wave and drink three ways at the same key frames: built-in, exact named move (shipped), and the
// simple style (playground/simpleMoves.ts: plain arm settings with the control's normal blend). Frame 0 = the sheet.

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Puppet} from './Puppet';
import {cup} from './Reel';
import {heldIn} from '../src/draw/grips';
import {kai} from '../characters/kai';
import {character} from '../src/motion/timeline';
import {daylight} from '../src/scene/light';
import {moves} from '../src/index';
import {simpleWave, simpleDrink} from './simpleMoves';

const W = 2400, H = 2640, COLS = 8, CW = W / COLS, RH = 440;
const place = {x: CW / 2, y: 400, scale: 52, tilt: 8};
const mk = () => character(kai, {facing: 30, place}).at(10);
const WAVE = [10, 18, 24, 30, 40, 57, 66, 76], DRINK = [10, 22, 34, 40, 52, 72, 82, 94];

const rows = [
  {label: 'wave, built-in', ch: mk().wave('R'), keys: WAVE},
  {label: 'wave, exact named move', ch: mk().do(moves.wave, 'R'), keys: WAVE},
  {label: 'wave, simple style', ch: mk().do(simpleWave, 'R'), keys: WAVE},
  {label: 'drink, built-in', ch: mk().drink('R'), keys: DRINK},
  {label: 'drink, exact named move', ch: mk().do(moves.drink, 'R'), keys: DRINK},
  {label: 'drink, simple style', ch: mk().do(simpleDrink, 'R'), keys: DRINK},
];

export const BlendSheet: React.FC = () => (
  <AbsoluteFill style={{background: '#efe8dc'}}>
    <svg viewBox={`0 0 ${W} ${H}`}>
      {rows.map((r, ri) =>
        r.keys.map((g, i) => {
          const fr = r.ch.frame(g, place), held = heldIn(fr, {cup});
          return (
            <svg key={`${ri}-${g}`} x={i * CW} y={ri * RH} width={CW} height={RH} viewBox={`${place.x - CW / 2} 0 ${CW} ${RH}`} preserveAspectRatio="xMidYMax meet">
              <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} held={held} light={daylight} />
              <text x={place.x} y={RH - 6} textAnchor="middle" fontSize={20} fontFamily="sans-serif" fill="#6b5e4c">{`frame ${g - 10}`}</text>
            </svg>
          );
        }),
      )}
      {rows.map((r, ri) => <text key={r.label} x={12} y={ri * RH + 30} fontSize={28} fontFamily="sans-serif" fontWeight={700} fill="#4b3f30">{r.label}</text>)}
    </svg>
  </AbsoluteFill>
);
