// Ticket 10 in one video: Leela's built-in jump against the calm jump, then a plain walk against the limp (sore right
// leg), side view, each at normal speed and then again at half speed. The moves are shown as they are.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {leela} from '../characters/leela';
import {character} from '../src/motion/timeline';
import {daylight} from '../src/scene/light';
import {calmJump, limp} from './beatMoves';

const T0 = 10, W = 1920, H = 1080;
const HOLD = 15, GAP = 10;

// Jump section: two figures, big. The camera is fitted to the top of the built-in jump (checked in the stills).
const JS = 98, JGROUND = 960;
const jumpPlace = (x: number) => ({x, y: JGROUND, scale: JS, tilt: 8});
const jumpA = character(leela, {facing: 90, place: jumpPlace(520)}).at(T0).jump();
const jumpB = character(leela, {facing: 90, place: jumpPlace(1400)}).at(T0).do(calmJump);
const J_PLAY = 62, J_SLOW = J_PLAY * 2;
const A_LEN = HOLD + J_PLAY + GAP + J_SLOW + GAP;

// Walk section: two rows, both walking to the right from the same start.
const WS = 68, WGROUND = [530, 975];
const walkPlace = (row: number) => ({x: 200, y: WGROUND[row], scale: WS, tilt: 8});
const walkA = character(leela, {facing: 90, place: walkPlace(0)}).at(T0).walk({steps: 10});
const walkB = character(leela, {facing: 90, place: walkPlace(1)}).at(T0).do(limp, 'R');
const W_PLAY = 125, STRIDE_FROM = 55, STRIDE_LEN = 44, W_SLOW = STRIDE_LEN * 2;
const B_LEN = HOLD + W_PLAY + GAP + W_SLOW + GAP;

export const TICKET10_FRAMES = A_LEN + B_LEN;

const ink = '#4b3f30', soft = '#6b5e4c';

export const Ticket10: React.FC = () => {
  const frame = useCurrentFrame();
  const inA = frame < A_LEN, t = inA ? frame : frame - A_LEN;
  // What is on the clock now: the caption, the speed label, and the animation frame (relative to the start) of each figure.
  const phase = (len: number[], names: string[]) => {
    let acc = 0;
    for (let i = 0; i < len.length; i++) { if (t < acc + len[i]) return {i, local: t - acc, name: names[i]}; acc += len[i]; }
    return {i: len.length - 1, local: len[len.length - 1], name: names[names.length - 1]};
  };
  const pa = phase([HOLD, J_PLAY, GAP, J_SLOW, GAP], ['', 'normal speed', '', 'half speed', '']);
  const pb = phase([HOLD, W_PLAY, GAP, W_SLOW, GAP], ['', 'normal speed', '', 'half speed (one stride)', '']);
  const p = inA ? pa : pb;
  // Local animation time: held at 0 during the opening hold, running, held at its last frame in the gaps.
  const anim = (() => {
    if (inA) return p.i === 0 ? 0 : p.i === 1 ? p.local : p.i === 2 ? J_PLAY : p.i === 3 ? p.local / 2 : J_PLAY;
    return p.i === 0 ? 0 : p.i === 1 ? p.local : p.i === 2 ? W_PLAY : p.i === 3 ? STRIDE_FROM + p.local / 2 : STRIDE_FROM + STRIDE_LEN;
  })();
  const g = T0 + anim;
  // The slow stride replays one stride of the walk, then the next one starts it again from the stride start.
  const figs = inA
    ? [{ch: jumpA, place: jumpPlace(520), label: 'built-in jump', x: 520, y: JGROUND}, {ch: jumpB, place: jumpPlace(1400), label: 'calm jump', x: 1400, y: JGROUND}]
    : [{ch: walkA, place: walkPlace(0), label: 'walk', x: 200, y: WGROUND[0]}, {ch: walkB, place: walkPlace(1), label: 'limp (sore right leg)', x: 200, y: WGROUND[1]}];
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox={`0 0 ${W} ${H}`}>
        <text x={W / 2} y={64} textAnchor="middle" fontSize={44} fontFamily="sans-serif" fontWeight={700} fill={ink}>
          {inA ? 'Jump: built-in vs calm' : 'Walk vs limp (sore right leg)'}
        </text>
        <text x={W / 2} y={102} textAnchor="middle" fontSize={26} fontFamily="sans-serif" fill={soft}>{p.name}</text>
        {figs.map((f, i) => {
          const fr = f.ch.frame(g, f.place);
          return (
            <g key={i}>
              <line x1={inA ? f.x - 300 : 60} x2={inA ? f.x + 300 : W - 60} y1={f.y} y2={f.y} stroke="#c9bda8" strokeWidth={3} />
              <Puppet skin={leela} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
              <text x={inA ? f.x : 60} y={f.y + 40} textAnchor={inA ? 'middle' : 'start'} fontSize={32} fontFamily="sans-serif" fill={soft}>{f.label}</text>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
