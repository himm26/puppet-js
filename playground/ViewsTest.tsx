// The supported views: one character side by side at facing 90 (side), 45 (three-quarter) and 0 (front). Side and
// three-quarter: walk, stop pivoting round into the mirror view, back onto a stool, stand, run, stop, a pause() beat,
// jump. Front: walk at the camera, stop pivoting away, walk back to the stool and turn into it as he sits, stand, run
// at the camera, stop, jump. Nothing waits for a frame number between the walk and the sit: each action takes over
// from the moving body. The camera follows the hips; the floor ticks show travel.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character, sceneView, Character, Seat} from '../src/motion/timeline';
import {Placement} from '../src/body/skeleton';
import {daylight} from '../src/scene/light';
import {V3} from '../src/math';

export const VIEWS_TEST_FRAMES = 420;

const W = 640, SCALE = 46, FLOOR = 840, SEAT_Y = 1.15;

type Pane = {name: string; place: Placement; ch: Character; stool: V3[]; track: number[]; marks: [number, string][]};

const stoolOf = (place: Placement, facing: number, sx: number, sz: number) => {
  const v = sceneView(kai.body, place, facing);
  const box = (dx: number, y: number, dz: number) => v.toScene([sx + dx, y, sz + dz]);
  return {
    seat: {seat: v.toScene([sx - 0.05, SEAT_Y, sz]), facing} as Seat,
    pts: [box(-0.45, SEAT_Y, -0.55), box(0.45, SEAT_Y, -0.55), box(0.45, SEAT_Y, 0.55), box(-0.45, SEAT_Y, 0.55),
      box(-0.4, 0, -0.5), box(0.4, 0, -0.5), box(0.4, 0, 0.5), box(-0.4, 0, 0.5)],
  };
};

/** Side and three-quarter: walk, stop turning into the mirror, sit on the stool right behind him. */
const mirrorPane = (i: number, name: string, start: number): Pane => {
  const place: Placement = {x: W * i + W / 2, y: FLOOR, scale: SCALE, tilt: 8}, back = -start;
  // Where the walk and its turning stop leave him, so the stool can go right behind him.
  const r = character(kai, {facing: start}).at(10).walk({steps: 4}).stand({facing: back}).frame(110, place).pose.root;
  const st = stoolOf(place, back, r[0] - 0.8 * kai.body.thigh - 0.02, r[2]);
  const ch = character(kai, {facing: start, seed: 3 + i})
    .at(10).walk({steps: 4})
    .stand({facing: back}) // the turn is the last steps of the stop
    .sit(st.seat) // takes over as the closing foot plants
    .at(185).stand()
    .at(222).run({steps: 6})
    .pause(10) // a held beat: he comes fully to rest first
    .jump({forward: 0.6});
  return {name, place, ch, stool: st.pts, track: [], marks: [[0, 'walk, stop and turn, sit'], [185, 'stand'], [222, 'run, stop, pause(10), jump']]};
};

/** Front: walk at the camera, turn away, walk back to the stool and turn into it, sit, stand, run at the camera. */
const frontPane = (i: number): Pane => {
  const place: Placement = {x: W * i + W / 2, y: FLOOR - 60, scale: SCALE, tilt: 8};
  const walks = (c: Character) => c.at(10).walk({steps: 4}).stand({facing: 180}).at(70).walk({steps: 4}); // back again
  // Where the walk back leaves him once the seat's turn is in its last steps, so the stool goes right behind him.
  const r = walks(character(kai, {facing: 0})).stand({facing: 0}).frame(160, place).pose.root;
  const st = stoolOf(place, 0, r[0] - 0.8 * kai.body.thigh - 0.02, r[2]);
  const ch = walks(character(kai, {facing: 0, seed: 3 + i}))
    .sit(st.seat) // the last steps turn him round into the seat
    .at(255).stand()
    .at(292).run({steps: 5})
    .jump({forward: 0.4});
  return {name: 'front 0 (walks away at 180)', place, ch, stool: st.pts, track: [], marks: [[0, 'walk at camera, turn, walk back, sit'], [255, 'stand'], [292, 'run at camera, stop, jump']]};
};

export const panes: Pane[] = [mirrorPane(0, 'side 90 → -90', 90), mirrorPane(1, 'three-quarter 45 → -45', 45), frontPane(2)];

/** The camera: the hips' ground point, averaged over a second each way so it glides. */
const camX = (p: Pane, f: number) => {
  if (!p.track.length) for (let g = 0; g < VIEWS_TEST_FRAMES; g++) p.track.push(p.ch.frame(g, p.place).ground[0]);
  let s = 0, n = 0;
  for (let g = f - 30; g <= f + 30; g++) {
    s += p.track[Math.max(0, Math.min(VIEWS_TEST_FRAMES - 1, g))];
    n++;
  }
  return s / n - p.place.x;
};

const label = (p: Pane, f: number) => p.marks.filter(([at]) => f >= at).pop()![1];

export const ViewsTest: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox="0 0 1920 1080">
        {panes.map((p, i) => {
          const fr = p.ch.frame(f, p.place), cx = camX(p, f);
          const pts = (ix: number[]) => ix.map((k) => `${p.stool[k][0]},${p.stool[k][1]}`).join(' ');
          return (
            <g key={p.name}>
              <clipPath id={`pane${i}`}>
                <rect x={W * i} y={0} width={W} height={1080} />
              </clipPath>
              <g clipPath={`url(#pane${i})`}>
                <rect x={W * i} y={FLOOR - 40} width={W} height={1080 - FLOOR + 40} fill="#e2d8c7" />
                <g transform={`translate(${-cx} 0)`}>
                  {Array.from({length: 60}, (_, k) => {
                    const x = p.place.x + (k - 30) * 80;
                    return <line key={k} x1={x} y1={FLOOR + 50} x2={x} y2={FLOOR + 70} stroke="#b9ad97" strokeWidth={3} />;
                  })}
                  <g opacity={0.9}>
                    {[[4, 5], [5, 6], [6, 7], [7, 4]].map(([a, b]) => (
                      <line key={a} x1={p.stool[a][0]} y1={p.stool[a][1]} x2={p.stool[a - 4][0]} y2={p.stool[a - 4][1]} stroke="#7a6248" strokeWidth={7} />
                    ))}
                    <polygon points={pts([0, 1, 2, 3])} fill="#9c7c58" stroke="#5e4a35" strokeWidth={4} strokeLinejoin="round" />
                  </g>
                  {fr.contacts.filter((c) => c.name.startsWith('foot')).map((c) => (
                    <ellipse key={c.name} cx={c.at[0]} cy={c.at[1]} rx={20} ry={4} fill="#5b4a3a" opacity={0.08 + 0.25 * c.press} />
                  ))}
                  <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
                </g>
              </g>
              {i > 0 ? <line x1={W * i} y1={0} x2={W * i} y2={1080} stroke="#c9bca6" strokeWidth={3} /> : null}
              <text x={W * i + 24} y={60} fontSize={30} fontFamily="sans-serif" fill="#6b5e4c">{p.name}</text>
              <text x={W * i + 24} y={100} fontSize={24} fontFamily="sans-serif" fill="#8a7c66">{label(p, f)}</text>
            </g>
          );
        })}
        <text x={960} y={1050} textAnchor="middle" fontSize={30} fontFamily="sans-serif" fill="#6b5e4c">{`frame ${f}`}</text>
      </svg>
    </AbsoluteFill>
  );
};
