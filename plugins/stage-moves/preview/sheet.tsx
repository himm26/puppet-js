// A contact sheet of the plugin's moves: one row per move, stills at the frames given. Frame 0 = the sheet, any other
// frame plays the first row. Not part of the library: it only reads the public package.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from '../../../playground/Puppet';
import {kai} from '../../../characters/kai';
import {character, daylight} from '../../../src/index';
import type {Timeline} from '../../../src/index';

export type Row = {label: string; make: (c: Timeline) => Timeline; frames: number[]; facing?: number; vw?: number};
const Y = 380, SCALE = 52;

export const Sheet: React.FC<{rows: Row[]; cols?: number}> = ({rows, cols = 10}) => {
  const f = useCurrentFrame();
  const CW = 260, RH = 440, W = CW * cols, H = RH * rows.length;
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%">
        {rows.map((r, ri) => {
          const place = {x: 600, y: Y, scale: SCALE, tilt: 8};
          const ch = r.make(character(kai, {facing: r.facing ?? 90, place}).at(6));
          return (f > 0 ? (ri === 0 ? [f] : []) : r.frames).map((g, i) => {
            const fr = ch.frame(g + 6, place), cx = fr.rig.s.hip[0], vw = r.vw ?? 300, vh = vw * (RH / CW);
            return (
              <svg key={`${ri}-${g}`} x={i * CW} y={ri * RH} width={CW} height={RH} viewBox={`${cx - vw / 2} ${Y + 40 - vh} ${vw} ${vh}`}>
                <line x1={cx - 999} x2={cx + 999} y1={Y} y2={Y} stroke="#b9ad98" strokeWidth={2} />
                <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
                <text x={cx} y={Y + 30} textAnchor="middle" fontSize={16} fontFamily="sans-serif" fill="#6b5e4c">{g}</text>
              </svg>
            );
          });
        })}
        {f === 0 && rows.map((r, ri) => <text key={r.label} x={10} y={ri * RH + 26} fontSize={24} fontFamily="sans-serif" fontWeight={700} fill="#4b3f30">{r.label}</text>)}
      </svg>
    </AbsoluteFill>
  );
};
