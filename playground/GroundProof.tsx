// Plan 3, ticket 10: the quality proof. Kai jumps down off a 1 m ledge, jumps up onto a knee-high box and steps up a
// curb, in a flat scene (the ground is described once on the placement, in px; the blocks are only drawn here). Frame 0
// = three strips of stills at the beats (and the deepest landing); any other frame plays the three one after another.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character, Character} from '../src/motion/timeline';
import {ground, block} from '../src/scene/ground';
import {daylight} from '../src/scene/light';

const SCALE = 70, Y = 900, M = SCALE / 0.316; // px per metre (kai's head is about 0.316 m)
type Box = [number, number, number]; // x from, x to, height (px)
type Shot = {name: string; ch: Character; place: object; boxes: Box[]; stills: [string, number][]};

const shot = (name: string, x: number, boxes: Box[], make: (c: Character) => Character): Omit<Shot, 'stills'> => {
  const place = {x, y: Y, scale: SCALE, tilt: 8, ground: ground(boxes.map(([a, b, h]) => block({x: a, w: b - a, h})))};
  return {name, ch: make(character(kai, {facing: 90, place}).at(10)), place, boxes};
};

// Stills: every beat start, plus the deepest frame of the landing (lowest hips) for a jump.
const stillsOf = (s: Omit<Shot, 'stills'>): Shot => {
  const bf = s.ch.beatFrames(), at = Object.fromEntries(bf);
  const out: [string, number][] = [['start', 10], ...bf.filter(([n]) => n !== 'end').map(([n, f]) => [n, f] as [string, number])];
  if (at.land !== undefined) {
    let lo = -Infinity, deep = at.land;
    for (let f = at.land; f <= at.end; f++) { const y = s.ch.frame(f, s.place as never).rig.s.hip[1]; if (y > lo) { lo = y; deep = f; } }
    out.push(['deepest', deep]);
    const mid = Math.round((at.air + at.land) / 2);
    out.push(['mid-air', mid]);
  }
  out.push(['end', at.end + 8]);
  return {...s, stills: out.sort((a, b) => a[1] - b[1])};
};

const ledge = 1 * M, boxH = 0.45 * M, curbH = 0.15 * M;
const SHOTS: Shot[] = [
  shot('1 m ledge drop', 240, [[-800, 300, ledge]], (c) => c.jump({to: [300 + 1.0 * M, Y]})),
  shot('knee-high box (0.45 m)', 200, [[340, 900, boxH]], (c) => c.jump({to: block({x: 340, w: 560, h: boxH})})),
  shot('curb step (0.15 m)', 330, [[360, 900, curbH]], (c) => c.step({to: block({x: 360, w: 540, h: curbH})})),
].map(stillsOf);

export const GROUND_PROOF_FRAMES = SHOTS.reduce((n, s) => n + s.stills[s.stills.length - 1][1] + 10, 1);

const Scene: React.FC<{s: Shot; f: number; w: number; h: number; x: number; y: number; label?: string; vw?: number; fixed?: boolean}> = ({s, f, w, h, x, y, label, vw = 420, fixed}) => {
  const fr = s.ch.frame(f, s.place as never), hipX = (g: number) => s.ch.frame(g, s.place as never).rig.s.hip[0];
  // Stills follow the hips; playback holds the camera still, centred between where he starts and ends.
  const cx = fixed ? (hipX(10) + hipX(s.stills[s.stills.length - 1][1])) / 2 : fr.rig.s.hip[0];
  const vh = vw * (h / w);
  return (
    <svg x={x} y={y} width={w} height={h} viewBox={`${cx - vw / 2} ${Y + 60 - vh} ${vw} ${vh}`}>
      <rect x={cx - 2000} y={Y} width={4000} height={200} fill="#c9bda8" />
      {s.boxes.map(([a, b, bh], i) => <rect key={i} x={a} y={Y - bh} width={b - a} height={bh + 200} fill="#c9bda8" stroke="#8f8370" strokeWidth={2} />)}
      <line x1={cx - 2000} x2={cx + 2000} y1={Y} y2={Y} stroke="#8f8370" strokeWidth={2} />
      <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
      {label && <text x={cx} y={Y + 48} textAnchor="middle" fontSize={20} fontFamily="sans-serif" fill="#4b4234">{label}</text>}
    </svg>
  );
};

export const GroundProof: React.FC = () => {
  const f = useCurrentFrame();
  if (f > 0) {
    // Playing: each shot in turn.
    let g = f;
    for (const s of SHOTS) {
      const len = s.stills[s.stills.length - 1][1] + 10;
      if (g < len || s === SHOTS[SHOTS.length - 1]) return (
        <AbsoluteFill style={{background: '#efe8dc'}}>
          <svg viewBox="0 0 2400 1680"><Scene s={s} f={Math.min(g, len)} w={2400} h={1680} x={0} y={0} label={s.name} vw={1100} fixed /></svg>
        </AbsoluteFill>
      );
      g -= len;
    }
  }
  const cols = Math.max(...SHOTS.map((s) => s.stills.length)), W = 2400 / cols, ROW = 560;
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox={`0 0 2400 ${ROW * SHOTS.length}`}>
        {SHOTS.map((s, r) => (
          <g key={s.name}>
            {s.stills.map(([n, g], i) => <Scene key={n} s={s} f={g} w={W} h={ROW} x={i * W} y={r * ROW} label={`${n} · ${g}`} />)}
            <text x={12} y={r * ROW + 34} fontSize={30} fontFamily="sans-serif" fill="#4b4234">{s.name}</text>
          </g>
        ))}
      </svg>
    </AbsoluteFill>
  );
};
