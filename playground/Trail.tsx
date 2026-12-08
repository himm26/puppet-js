// Ghost trails: one character drawn as see-through copies every few frames along a move, the latest solid, in side
// view (top) and three-quarter view (bottom). The spacing of the copies shows where the weight speeds up and slows
// down. Frame 0: walk cycle, 1: run cycle, 2: run stop, 3: stand to run, 4: jump.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character, Character} from '../src/motion/timeline';
import {Placement} from '../src/body/skeleton';
import {daylight} from '../src/scene/light';

export const TRAIL_FRAMES = 5;

type Move = {name: string; make: (facing: number) => Character; from: number; to: number; every: number};

const MOVES: Move[] = [
  {name: 'walk cycle', make: (f) => character(kai, {facing: f, seed: 3}).at(0).walk({steps: 30}), from: 120, to: 152, every: 2},
  {name: 'run cycle', make: (f) => character(kai, {facing: f, seed: 3}).at(0).run({steps: 30}), from: 100, to: 121, every: 1},
  {name: 'run stop', make: (f) => character(kai, {facing: f, seed: 3}).at(0).run({steps: 6}), from: 36, to: 84, every: 3},
  {name: 'stand to run', make: (f) => character(kai, {facing: f, seed: 3}).at(10).run({steps: 8}), from: 8, to: 44, every: 3},
  {name: 'jump', make: (f) => character(kai, {facing: f, seed: 3}).at(6).jump({forward: 0.6}), from: 4, to: 52, every: 3},
];

const ROWS = [{facing: 90, y: 440, label: 'side'}, {facing: 45, y: 960, label: 'three-quarter'}];
const SCALE = 58;

const memo = new Map<string, Character>();
const charOf = (m: Move, facing: number) => {
  const k = `${m.name}/${facing}`;
  if (!memo.has(k)) memo.set(k, m.make(facing));
  return memo.get(k)!;
};

export const Trail: React.FC = () => {
  const m = MOVES[Math.min(MOVES.length - 1, useCurrentFrame())];
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox="0 0 1920 1080">
        {ROWS.map((r) => {
          const ch = charOf(m, r.facing), place: Placement = {x: 960, y: r.y, scale: SCALE, tilt: 8};
          const fs: number[] = [];
          for (let f = m.from; f <= m.to; f += m.every) fs.push(f);
          // Centre the whole trail in the row.
          const xs = fs.map((f) => ch.frame(f, place).ground[0]), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
          return (
            <g key={r.label}>
              <rect x={0} y={r.y} width={1920} height={70} fill="#e2d8c7" />
              <g transform={`translate(${960 - mid} 0)`}>
                {fs.map((f, i) => {
                  const fr = ch.frame(f, place), last = i === fs.length - 1;
                  return (
                    <g key={f} opacity={last ? 1 : 0.12 + 0.3 * (i / fs.length)}>
                      <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
                    </g>
                  );
                })}
              </g>
              <text x={30} y={r.y + 50} fontSize={28} fontFamily="sans-serif" fill="#6b5e4c">
                {`${m.name} · ${r.label} · frames ${m.from}-${m.to} every ${m.every}`}
              </text>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
