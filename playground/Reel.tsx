// Movement reel on a plain stage: idle, wave, drink, jump, then a run across the room (jog, run, sprint, stop) with
// the camera following. The cup and the room are host art; the camera follows `frame.ground`.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character} from '../src/motion/timeline';
import {Placement} from '../src/body/skeleton';
import {daylight} from '../src/scene/light';
import {Thing, heldIn} from '../src/draw/grips';

/** A mug, drawn upright for a character at scale 100 (origin: the middle of its body). Held round the body or by
 *  the handle. */
export const cup: Thing = {
  draw: (
    <g transform="scale(0.5) translate(0 2)">
      <path d="M-22 -30 L22 -30 L19 26 Q0 32 -19 26 Z" fill="#e9e2d0" stroke="#2b2233" strokeWidth={4} strokeLinejoin="round" />
      <ellipse cx={0} cy={-30} rx={22} ry={6} fill="#6b4a3a" stroke="#2b2233" strokeWidth={4} />
      <path d="M22 -16 q16 2 14 16 q-2 12 -16 10" fill="none" stroke="#2b2233" strokeWidth={6} />
    </g>
  ),
  grips: {
    body: {shape: 'bar', size: 22, at: [0, 0]},
    // Index and middle through the handle, the thumb on top; the mug stands out past the fingers.
    handle: {shape: 'bar', size: 3, at: [17.5, -0.5], from: 'right', in: 'fingers', fingers: ['index', 'middle'], thumb: 'top'},
  },
};

const place: Placement = {x: 960, y: 900, scale: 140, tilt: 8};

const reel = character(kai)
  .at(0).look('camera')
  .at(60).wave('R', {times: 3})
  .at(125).look(null)
  .at(140).drink('R', 'cup')
  .at(224).rest('R')
  .at(240).jump()
  .at(305).run({speed: 'jog', facing: 65, dur: 20})
  .at(345).run({speed: 1})
  .at(375).run({speed: 'sprint'})
  .at(410).stand()
  .at(448).look('camera');

export const REEL_FRAMES = 480;

const CAPTIONS: [number, string][] = [
  [0, 'idle'], [60, 'wave'], [140, 'drink'], [240, 'jump'], [305, 'jog'], [345, 'run'], [375, 'sprint'], [410, 'stop'],
];

/** The camera: still until Kai passes x = 1000, then it follows him (eased in), down too as he comes nearer. */
const camera = (g: [number, number]): [number, number] => {
  const d = Math.max(0, g[0] - 1000);
  return [(d * d) / (d + 160), g[1] - place.y];
};

/** The room, in world px: a wall with panels and a skirting board, floor boards. Repeats, so it can scroll far. */
const Room: React.FC<{cx: number}> = ({cx}) => {
  const x0 = Math.floor((cx - 400) / 480) * 480, cols = Array.from({length: 7}, (_, i) => x0 + i * 480);
  return (
    <g>
      <rect x={cx - 400} y={-400} width={3000} height={place.y + 400} fill="#efe8dc" />
      {cols.map((x) => <rect key={x} x={x + 60} y={260} width={360} height={470} rx={8} fill="none" stroke="#e0d5c3" strokeWidth={6} />)}
      <rect x={cx - 400} y={place.y - 34} width={3000} height={34} fill="#e6dccb" />
      <rect x={cx - 400} y={place.y} width={3000} height={900} fill="#e2d8c7" />
      <line x1={cx - 400} y1={place.y} x2={cx + 2600} y2={place.y} stroke="#cbbfa9" strokeWidth={3} />
      {cols.map((x) => [0, 160, 320].map((o) => (
        <line key={x + o} x1={x + o} y1={place.y} x2={x + o - 90} y2={place.y + 700} stroke="#d6cab5" strokeWidth={3} />
      )))}
    </g>
  );
};

export const Reel: React.FC = () => (
  <AbsoluteFill style={{background: '#efe8dc'}}>
    <svg viewBox="0 0 1920 1080">
      <ReelScene f={useCurrentFrame()} />
    </svg>
  </AbsoluteFill>
);

/** The reel at frame f, as SVG content. */
export const ReelScene: React.FC<{f: number}> = ({f}) => {
  const fr = reel.frame(f, place);
  const cap = [...CAPTIONS].reverse().find(([at]) => f >= at)?.[1] ?? '';
  const [cx, cy] = camera(fr.ground);
  return (
    <g>
      <g transform={`translate(${-cx} ${-cy})`}>
        <Room cx={cx} />
        {fr.contacts.filter((c) => c.name.startsWith('foot')).map((c) => (
          <ellipse key={c.name} cx={c.at[0]} cy={c.at[1]} rx={44} ry={9} fill="#5b4a3a" opacity={0.08 + 0.2 * c.press} />
        ))}
        <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} held={heldIn(fr, {cup})} />
      </g>
        <text x={60} y={90} fontSize={40} fontFamily="sans-serif" fill="#6b5e4c" letterSpacing={2}>{cap}</text>
    </g>
  );
};
