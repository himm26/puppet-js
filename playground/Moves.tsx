// Movement test sheet. One page per movement (composition frame = page): key frames side by side on top, and an
// onion skin below (every few frames overlaid, with the hand and foot paths) to judge arcs, spacing and contact.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {SofaArt, sofaPoints, phone, SofaScene} from './Sofa';
import {cup, ReelScene} from './Reel';
import {heldIn} from '../src/draw/grips';
import {FiveMoreScene} from './FiveMore';
import {TeaScene} from './Tea';
import {kai} from '../characters/kai';
import {Debug} from '../src/draw/Debug';
import {character, sceneView, Character} from '../src/motion/timeline';
import {Placement} from '../src/body/skeleton';

// Every page draws at one placement and moves panels with transforms, so scene-px contact points stay valid.
const base: Placement = {x: 0, y: 0, scale: 100, tilt: 10};
const view = sceneView(kai.body, base, 40);
const sofa = sofaPoints(view);

/** follow: the panels keep Kai centred (the floor ticks stay put in the world, so planted feet can be checked). */
type Page = {
  name: string; ch: Character; keys: number[]; onion: [number, number, number]; seat?: boolean; shift?: number;
  follow?: boolean; onionK?: number;
};

const cycle = (a: number, n: number, step: number) => Array.from({length: n}, (_, i) => a + i * step);
const side = () => character(kai, {facing: 90});

const pages: Page[] = [
  {name: 'idle', ch: character(kai), keys: [0, 25, 50, 75, 100, 125, 150, 175], onion: [0, 180, 6]},
  {name: 'sit down, lean back', ch: character(kai).at(4).sit(sofa), keys: [4, 16, 27, 40, 90], onion: [4, 90, 3], seat: true},
  {name: 'phone from pocket (seated)', ch: character(kai).sit(sofa).at(100).hold('R', 'phone', {from: 'pocket'}).look('R'), keys: [100, 112, 120, 130, 150], onion: [100, 150, 2], seat: true},
  {name: 'stand up from the sofa', ch: character(kai).sit(sofa).at(100).stand(), keys: [100, 106, 112, 118, 124, 132, 150], onion: [100, 140, 2], seat: true},
  {name: 'slouch', ch: character(kai).sit(sofa).at(100).sit(sofa, {slouch: 0.8}), keys: [100, 110, 120, 130], onion: [100, 130, 3], seat: true},
  {name: 'drink', ch: character(kai).at(0).drink('R'), keys: [0, 12, 20, 30, 40, 55, 66, 72, 82], onion: [0, 84, 2]},
  {name: 'wave', ch: character(kai).at(0).wave('R'), keys: [0, 6, 11, 17, 23, 29, 35, 47, 56, 64], onion: [0, 64, 2]},
  {name: 'jump', ch: character(kai).at(0).jump(), keys: [0, 6, 10, 13, 16, 21, 26, 30, 33, 38, 46, 56], onion: [0, 60, 2], shift: 0},
  {name: 'jump forward', ch: character(kai).at(0).jump({forward: 1.6}), keys: [0, 10, 14, 21, 30, 34, 44, 56], onion: [0, 60, 2]},
  {name: 'jog cycle, speed 0.55 (in place)', ch: side().at(0).run({speed: 'jog', travel: false}), keys: cycle(40, 9, 3), onion: [40, 63, 1]},
  {name: 'run cycle, speed 1 (in place)', ch: side().at(0).run({travel: false}), keys: cycle(40, 11, 2), onion: [40, 61, 1]},
  {name: 'sprint cycle, speed 1.6 (in place)', ch: side().at(0).run({speed: 'sprint', travel: false}), keys: cycle(40, 9, 2), onion: [40, 58, 1]},
  {name: 'run cycle, 3/4 view (in place)', ch: character(kai).at(0).run({travel: false}), keys: cycle(40, 11, 2), onion: [40, 61, 1]},
  {name: 'run: start from standing (travel, camera follows)', ch: side().at(0).run(), keys: cycle(0, 12, 2), onion: [0, 24, 1], follow: true, onionK: 0.35, shift: 1},
  {name: 'run: stop (stand() at 40)', ch: side().at(0).run().at(40).stand(), keys: [40, 44, 48, 52, 56, 60, 64, 68, 74, 80, 90], onion: [40, 90, 2], follow: true, onionK: 0.35, shift: 1},
  {name: 'speed change: jog 0.6, sprint 1.5 at 40 (travel)', ch: side().at(0).run({speed: 0.6}).at(40).run({speed: 1.5, dur: 20}), keys: cycle(34, 11, 3), onion: [34, 66, 2], follow: true, onionK: 0.25, shift: 1},
  {name: 'walk cycle, speed 1 (in place)', ch: side().at(0).walk({travel: false}), keys: cycle(40, 9, 4), onion: [40, 72, 2]},
  {name: 'walk to a point, side view', ch: side().at(0).walk({to: [450, 0]}), keys: [0, 10, 20, 30, 45, 60, 75, 90, 110], onion: [0, 110, 3], shift: 1},
];

const Panel: React.FC<{p: Page; f: number; x: number; y: number; k: number}> = ({p, f, x, y, k}) => {
  const fr = p.ch.frame(f, base);
  const held = heldIn(fr, {phone: phone(1), cup});
  const cx = p.follow ? fr.ground[0] : 0;
  const ticks = p.follow ? Array.from({length: 12}, (_, i) => Math.floor((cx - 300) / 50) * 50 + i * 50) : [];
  return (
    <g transform={`translate(${x} ${y}) scale(${k}) translate(${-cx} 0)`}>
      {p.seat ? <SofaArt v={view} fr={fr} S={base.scale} /> : null}
      <line x1={cx - 260} y1={0} x2={cx + 260} y2={0} stroke="#bbb" strokeWidth={2} />
      {ticks.map((t) => <line key={t} x1={t} y1={0} x2={t} y2={14} stroke="#999" strokeWidth={2} />)}
      {fr.contacts.map((c) => (
        <circle key={c.name} cx={c.at[0]} cy={c.at[1]} r={4 + 10 * c.press} fill="#2563eb" opacity={0.5} />
      ))}
      <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} held={held} />
      <text x={cx} y={60} textAnchor="middle" fontSize={34} fontFamily="sans-serif" fill="#555">{f}</text>
    </g>
  );
};

const Onion: React.FC<{p: Page; x: number; y: number; k: number}> = ({p, x, y, k}) => {
  const [a, b, step] = p.onion;
  const fs: number[] = [];
  for (let f = a; f <= b; f += step) fs.push(f);
  const frames = fs.map((f) => p.ch.frame(f, base));
  const dot = (j: 'handL' | 'handR' | 'ankleL' | 'ankleR' | 'hip' | 'head', c: string) =>
    frames.map((fr, i) => <circle key={j + i} cx={fr.rig.s[j][0]} cy={fr.rig.s[j][1]} r={4} fill={c} />);
  return (
    <g transform={`translate(${x} ${y}) scale(${p.onionK ?? k})`}>
      {p.seat ? <SofaArt v={view} S={base.scale} /> : null}
      <line x1={-400} y1={0} x2={p.onionK ? 4200 : 900} y2={0} stroke="#bbb" strokeWidth={2} />
      {frames.map((fr, i) => (
        <g key={i} opacity={0.12 + (0.5 * i) / frames.length}>
          <Debug rig={fr.rig} color={i % 2 ? '#e11d48' : '#7c3aed'} />
        </g>
      ))}
      {dot('handR', '#16a34a')}
      {dot('handL', '#65a30d')}
      {dot('ankleR', '#ea580c')}
      {dot('ankleL', '#f59e0b')}
      {dot('hip', '#0ea5e9')}
      {dot('head', '#0f172a')}
    </g>
  );
};

/** Contact sheets of the Sofa clip itself: frame numbers, cropped round Kai. */
const strips: [string, number[], 'sofa' | 'reel' | 'five' | 'tea', string?][] = [
  ['tea: Leela walks in carrying', [0, 30, 60, 90, 110, 125, 135, 145, 155, 165, 180, 195], 'tea', '0 0 1920 1080'],
  ['tea: look up, hand-over', [190, 205, 216, 222, 228, 232, 236, 240, 244, 250, 258, 270], 'tea', '560 120 1000 760'],
  ['tea: drink, Mira passes', [330, 340, 350, 358, 366, 374, 382, 390, 398, 406, 418, 434], 'tea', '0 0 1920 1080'],
  ['sofa clip: sit down', [20, 26, 32, 38, 44, 48, 51, 54, 58, 64, 74, 96], 'sofa'],
  ['sofa clip: phone', [108, 114, 118, 122, 126, 130, 134, 140, 146, 156, 230, 299], 'sofa'],
  ['reel: wave to drink', [60, 66, 72, 84, 100, 112, 124, 140, 150, 160, 176, 196], 'reel'],
  ['reel: drink end, jump', [214, 224, 236, 248, 254, 262, 268, 274, 280, 290, 300, 306], 'reel'],
  ['five more (dense): walk-in', [60, 63, 66, 69, 72, 75, 78, 81, 84, 87, 90, 93], 'five', '1150 40 820 860'],
  ['five more (dense): stop, stand, turn', [150, 155, 160, 165, 170, 175, 180, 185, 190, 195, 200, 205], 'five', '600 120 820 760'],
  ['five more (dense): seated hold', [270, 275, 280, 285, 290, 295, 300, 305, 310, 315, 320, 325], 'five', '640 200 620 520'],
  ['five more (dense): exit', [368, 371, 374, 377, 380, 383, 386, 389, 392, 395, 398, 401], 'five', '0 100 1300 900'],
  ['five more: arrive, turn, sit', [140, 156, 168, 174, 178, 182, 186, 192, 200, 208, 216, 224], 'five', '560 120 820 700'],
  ['five more: settle, phone, tired', [232, 244, 252, 258, 264, 270, 280, 300, 322, 328, 330, 332], 'five', '560 120 820 700'],
  ['five more: startle, rise, run out', [334, 338, 346, 352, 356, 359, 362, 365, 368, 372, 376, 380], 'five', '480 80 980 800'],
  ['five more: exit', [380, 382, 384, 386, 388, 390, 392, 394, 396, 398, 400, 410], 'five', '0 0 1920 1080'],
  ['reel: jog, run, sprint, stop', [310, 316, 324, 336, 350, 362, 380, 392, 412, 424, 436, 470], 'reel'],
];

const Strip: React.FC<{i: number}> = ({i}) => {
  const [name, fs, which, vb] = strips[i];
  return (
    <AbsoluteFill style={{background: '#f4efe6'}}>
      <svg viewBox="0 0 1920 1080">
        {fs.map((f, j) => {
          const x = (j % 4) * 480, y = 40 + Math.floor(j / 4) * 345;
          return (
            <g key={j}>
              <svg x={x} y={y} width={480} height={340} viewBox={vb ?? (which === 'sofa' ? '560 200 820 580' : '500 120 920 840')}>
                {which === 'sofa' ? <SofaScene f={f} /> : which === 'five' ? <FiveMoreScene f={f} /> : which === 'tea' ? <TeaScene f={f} /> : <ReelScene f={f} />}
              </svg>
              <text x={x + 12} y={y + 30} fontSize={24} fontFamily="sans-serif" fill="#fff">{f}</text>
            </g>
          );
        })}
        <text x={20} y={28} fontSize={24} fontFamily="sans-serif" fill="#333">{name}</text>
      </svg>
    </AbsoluteFill>
  );
};

export const MOVES_PAGES = pages.length + strips.length;

export const Moves: React.FC = () => {
  const i = Math.min(useCurrentFrame(), MOVES_PAGES - 1);
  if (i >= pages.length) return <Strip i={i - pages.length} />;
  const p = pages[i];
  const n = p.keys.length, w = 1920 / n, k = Math.min(0.62, w / 230, p.seat ? 0.6 : 1);
  return (
    <AbsoluteFill style={{background: '#f4efe6'}}>
      <svg viewBox="0 0 1920 1080">
        <text x={30} y={50} fontSize={36} fontFamily="sans-serif" fill="#333">{`${i + 1}/${pages.length}  ${p.name}`}</text>
        {p.keys.map((f, j) => (
          <Panel key={j} p={p} f={f} x={w * (j + 0.5) - (p.shift ? 40 : 0)} y={440} k={k} />
        ))}
        <Onion p={p} x={p.shift ? 420 : 900} y={1010} k={0.95} />
      </svg>
    </AbsoluteFill>
  );
};
