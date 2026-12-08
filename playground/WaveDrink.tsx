// The quality proof sheet (ticket 07): the built-in wave and drink above, the same moves rebuilt as named moves
// (src/moves/, shipped) below, at the same key frames. Frame 0 = the sheet; the rest = the scene playing.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {cup} from './Reel';
import {heldIn} from '../src/draw/grips';
import {kai} from '../characters/kai';
import {character} from '../src/motion/timeline';
import {daylight} from '../src/scene/light';
import {moves} from '../src/index';

export const WAVE_DRINK_FRAMES = 110;
const W = 2400, H = 1760, COLS = 8, CW = W / COLS, RH = 440;
const place = {x: CW / 2, y: 400, scale: 52, tilt: 8};
const mk = () => character(kai, {facing: 30, place}).at(10);

const rows = [
  {label: 'wave, built-in', ch: mk().wave('R'), keys: [10, 18, 24, 30, 40, 57, 66, 76]},
  {label: 'wave, named move', ch: mk().do(moves.wave, 'R'), keys: [10, 18, 24, 30, 40, 57, 66, 76]},
  {label: 'drink, built-in', ch: mk().drink('R'), keys: [10, 22, 34, 40, 52, 72, 82, 94]},
  {label: 'drink, named move', ch: mk().do(moves.drink, 'R'), keys: [10, 22, 34, 40, 52, 72, 82, 94]},
];

export const WaveDrink: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox={`0 0 ${W} ${H}`}>
        {rows.map((r, ri) =>
          (f > 0 ? [f + 9] : r.keys).map((g, i, all) => {
            const fr = r.ch.frame(g, place), held = heldIn(fr, {cup});
            const w = f > 0 ? W / 4 : CW, x = f > 0 ? (ri % 2) * (W / 2) + W / 8 : i * CW, y = f > 0 ? Math.floor(ri / 2) * RH * 2 : ri * RH;
            void all;
            return (
              <svg key={`${ri}-${g}`} x={x} y={y} width={w} height={RH} viewBox={`${place.x - CW / 2} 0 ${CW} ${RH}`} preserveAspectRatio="xMidYMax meet">
                <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} held={held} light={daylight} />
                {f === 0 && <text x={place.x} y={RH - 6} textAnchor="middle" fontSize={20} fontFamily="sans-serif" fill="#6b5e4c">{`frame ${g - 10}`}</text>}
              </svg>
            );
          }),
        )}
        {f === 0 && rows.map((r, ri) => <text key={r.label} x={12} y={ri * RH + 30} fontSize={28} fontFamily="sans-serif" fontWeight={700} fill="#4b3f30">{r.label}</text>)}
      </svg>
    </AbsoluteFill>
  );
};
