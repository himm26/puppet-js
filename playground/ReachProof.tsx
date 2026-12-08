// Plan 4, ticket 09: the quality proof. Four scenes in a staged room (metres; the library knows only points, the scene draws
// the shelf, table, desk, paper and door), told with the public calls only:
//   1 a high shelf: he walks up, reaches the jar on the top shelf on tiptoe and takes it;
//   2 a box off the floor, carried: he squats, lifts it with both hands, walks, puts it on a table;
//   3 seated at a desk: he takes the pen and writes a line, the other hand on the paper;
//   4 a key in a lock: he takes the key off its hook shelf, puts it in the lock, turns it, pulls it out.
// Frame 0 is the still sheet (the key frames of each scene); any other frame plays the four one after another.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {camera, character, moves} from '../src/index';
import {heldIn} from '../src/draw/grips';
import type {Thing, Grip} from '../src/draw/grips';
import type {Character} from '../src/motion/timeline';
import {daylight} from '../src/scene/light';
import {box} from './twoHandedThings';

void moves;
const ink = '#2b2233';

// ---- Things (drawn for a head of 100 units; Kai's head is 0.316 m) ----
const jar: Thing = {
  draw: (
    <g>
      <rect x={-19} y={-22} width={38} height={46} rx={7} fill="#d9a441" stroke={ink} strokeWidth={2.5} />
      <rect x={-17} y={-30} width={34} height={10} rx={3} fill="#8c5a2b" stroke={ink} strokeWidth={2.5} />
      <rect x={-13} y={-10} width={26} height={18} rx={2} fill="#f1e6c9" stroke={ink} strokeWidth={1.5} />
    </g>
  ),
  base: 24,
  grips: {side: {shape: 'bar', size: 38, at: [0, 0]}},
};
const tips = {shape: 'bar', size: 5, at: [0, 0], in: 'tips', axis: -90, thumb: 'tip'} as Grip;
const pen: Thing = {
  draw: <g><line x1={0} y1={-27} x2={0} y2={20} stroke="#27324a" strokeWidth={5} strokeLinecap="round" /><path d="M-2.6 20 L2.6 20 L0 30 Z" fill="#111" /><rect x={-3} y={-12} width={6} height={4} fill="#c0392b" /></g>,
  base: 3, grips: {hold: tips}, points: {tip: [0, 30]},
};
const key: Thing = {
  draw: <g><circle cx={0} cy={-18} r={7} fill="none" stroke="#b08a2e" strokeWidth={3.5} /><line x1={0} y1={-11} x2={0} y2={24} stroke="#b08a2e" strokeWidth={4} /><path d="M0 17 h9 v4 h-9 M0 10 h7 v3.5 h-7" fill="#b08a2e" /></g>,
  base: 2, grips: {hold: tips}, points: {tip: [0, 24]},
};
export const things = {jar, box, pen, key};

// ---- The room: a camera, and where each scene's things are (metres: X right, Y up, Z away) ----
export const stage = camera({horizon: 330, height: 1.45, focal: 1500});
const Z = 3;
const start = (x: number, facing = 80) => character(kai, {facing, place: stage.at(kai, [x, Z]), seed: 3}).things(things);

type P3 = [number, number, number];
const SHELF = {x0: 0.83, x1: 1.06, top: 1.62, planks: [0.45, 0.95, 1.3, 1.62]}, JAR_AT: P3 = [0.86, SHELF.top, Z];
const TABLE = {x0: 0.75, x1: 1.4, top: 0.72}, BOX_FROM: [number, number] = [-0.35, Z], BOX_TO: P3 = [1.05, TABLE.top, Z];
const SEAT = {x: 0.45, y: 0.42}, DESK = {x0: 0.58, x1: 1.4, top: 0.68}, PEN_AT: P3 = [0.66, DESK.top, Z], PAPER = {at: [0.7, DESK.top, Z] as P3, w: 0.3, d: 0.26};
const DOOR = {x: 1.2, top: 1.6}, LOCK: P3 = [1.15, 1.0, Z - 0.05], HOOK = {x0: 0.36, x1: 0.62, top: 0.95}, KEY_AT: P3 = [0.5, HOOK.top, Z];

export type Scene = {name: string; ch: Character; end: number; stills: [string, number][]; draw: (f: number) => React.ReactNode; /** The still camera for playback: screen x of its centre and its width in px. */ camX: number; camW: number};

/** The frames of the beats of each move in a scene, by `move.beat`, for the stills. */
type Marks = Record<string, number>;
const mark = (m: Marks, move: string, c: Character) => { for (const [n, f] of c.beatFrames()) m[`${move}.${n}`] = f; return c; };
type Built = {ch: Character; marks: Marks};

const shelf1 = (): Built => {
  const m: Marks = {}, c = mark(m, 'walk', start(-0.45).at(0).walk({to: [0.75, Z]})).atBeat('end').stand().after(6);
  mark(m, 'pickUp', c.pickUp('R', 'jar', {from: JAR_AT, grip: {dur: 26}}));
  return {ch: c.atBeat('end').after(20), marks: m};
};
const box2 = (): Built => {
  const m: Marks = {}, c = mark(m, 'pickUp', start(-0.95, 90).at(0).pickUp('both', 'box', {from: BOX_FROM, lift: {dur: 20}})).atBeat('end').after(4);
  mark(m, 'walk', c.walk({to: [0.8, Z]})).atBeat('end').stand().after(10);
  mark(m, 'putDown', c.putDown('both', {to: BOX_TO}));
  return {ch: c.atBeat('end').after(20), marks: m};
};
const write3 = (): Built => {
  const m: Marks = {}, c = start(0.2, 90).at(0).sit({seat: [SEAT.x, SEAT.y, Z], back: [SEAT.x - 0.22, 0.8, Z], facing: 90}, {lean: false});
  m['sit.end'] = 70;
  mark(m, 'pickUp', c.at(80).pickUp('R', 'pen', {from: PEN_AT})).atBeat('end').after(4);
  mark(m, 'write', c.write('R', 'pen', {on: {at: PAPER.at, along: [1, 0, 0]}, write: {dur: 60, width: 8}}));
  return {ch: c.atBeat('end').after(20), marks: m};
};
const key4 = (): Built => {
  const m: Marks = {}, c = mark(m, 'walk1', start(-0.2, 90).at(0).walk({to: [0.05, Z]})).atBeat('end').stand().after(4);
  mark(m, 'pickUp', c.pickUp('R', 'key', {from: KEY_AT})).atBeat('end').after(8);
  mark(m, 'walk', c.walk({to: [0.6, Z]})).atBeat('end').stand().after(4);
  mark(m, 'unlock', c.unlock('R', 'key', {at: LOCK}));
  return {ch: c.atBeat('end').after(20), marks: m};
};

// ---- Drawing the room ----
type P3b = P3;
const poly = (pts: P3b[]) => pts.map((p) => { const q = stage.project(p); return `${q.x},${q.y}`; }).join(' ');
const Wall: React.FC = () => { const g = stage.project([0, 0, Z]).y; return <g><rect x={-3000} y={g - 900} width={9000} height={900} fill="#e9e0d0" /><rect x={-3000} y={g} width={9000} height={400} fill="#d7ccb6" /><line x1={-3000} x2={6000} y1={g} y2={g} stroke="#b9ad96" strokeWidth={3} /></g>; };
/** A slab seen from the side: x0..x1, y0..y1 (metres), at depth z. */
const Slab: React.FC<{x0: number; x1: number; y0: number; y1: number; z?: number; fill: string}> = ({x0, x1, y0, y1, z = Z + 0.06, fill}) => {
  const a = stage.project([x0, y1, z]), b = stage.project([x1, y0, z]);
  return <rect x={a.x} y={a.y} width={b.x - a.x} height={b.y - a.y} fill={fill} stroke={ink} strokeWidth={2} />;
};
/** A thing lying (from Frame.things) drawn upright where it lies. */
const Lying: React.FC<{name: keyof typeof things; at: P3; mirror?: boolean}> = ({name, at, mirror}) => {
  const q = stage.project(at), k = q.k * 0.316 / 100, th = things[name];
  return <g transform={`translate(${q.x} ${q.y}) scale(${mirror ? -k : k} ${k})`}>{th.side ?? th.draw}</g>;
};
const show = (t: {held: unknown} | undefined) => !t || t.held === null;

const room1 = (f: number, s: Scene) => {
  const t = s.ch.frame(f).things?.jar;
  return (
    <g>
      <Slab x0={SHELF.x0} x1={SHELF.x1} y0={0} y1={SHELF.top} z={Z + 0.1} fill="#c9b08a" />
      {SHELF.planks.map((y, i) => <Slab key={i} x0={SHELF.x0 - 0.02} x1={SHELF.x1 + 0.02} y0={y - 0.03} y1={y} z={Z + 0.12} fill="#8c6d49" />)}
      <Slab x0={SHELF.x0 + 0.05} x1={SHELF.x0 + 0.13} y0={SHELF.planks[1]} y1={SHELF.planks[1] + 0.13} z={Z + 0.14} fill="#7fb59a" />
      <Slab x0={SHELF.x0 + 0.12} x1={SHELF.x0 + 0.2} y0={SHELF.planks[0]} y1={SHELF.planks[0] + 0.11} z={Z + 0.14} fill="#d9634a" />
      {show(t) && <Lying name="jar" at={t?.at ?? [JAR_AT[0], JAR_AT[1] + 0.076, JAR_AT[2]]} mirror={t?.mirror} />}
    </g>
  );
};
const room2 = (f: number, s: Scene) => {
  const t = s.ch.frame(f).things?.box;
  return (
    <g>
      <Slab x0={TABLE.x0} x1={TABLE.x1} y0={TABLE.top - 0.04} y1={TABLE.top} z={Z + 0.02} fill="#a98862" />
      <Slab x0={TABLE.x0 + 0.04} x1={TABLE.x0 + 0.08} y0={0} y1={TABLE.top - 0.04} z={Z + 0.02} fill="#8c6d49" />
      <Slab x0={TABLE.x1 - 0.08} x1={TABLE.x1 - 0.04} y0={0} y1={TABLE.top - 0.04} z={Z + 0.02} fill="#8c6d49" />
      {show(t) && <Lying name="box" at={t?.at ?? [BOX_FROM[0], 0.104, Z]} />}
    </g>
  );
};
const room3 = (f: number, s: Scene) => {
  const t = s.ch.frame(f).things?.pen, p = PAPER.at;
  const q = [[p[0] - 0.02, p[1], p[2] - 0.12], [p[0] + PAPER.w, p[1], p[2] - 0.12], [p[0] + PAPER.w, p[1], p[2] + 0.14], [p[0] - 0.02, p[1], p[2] + 0.14]] as P3[];
  return (
    <g>
      <Slab x0={SEAT.x - 0.3} x1={SEAT.x + 0.14} y0={SEAT.y - 0.04} y1={SEAT.y} z={Z + 0.04} fill="#8c6d49" />
      <Slab x0={SEAT.x - 0.32} x1={SEAT.x - 0.28} y0={SEAT.y} y1={0.85} z={Z + 0.04} fill="#8c6d49" />
      <Slab x0={SEAT.x - 0.28} x1={SEAT.x - 0.24} y0={0} y1={SEAT.y - 0.04} z={Z + 0.04} fill="#6f5a3c" />
      <Slab x0={DESK.x0} x1={DESK.x1} y0={DESK.top - 0.04} y1={DESK.top} z={Z + 0.1} fill="#a98862" />
      <Slab x0={DESK.x1 - 0.08} x1={DESK.x1 - 0.03} y0={0} y1={DESK.top - 0.04} z={Z + 0.1} fill="#8c6d49" />
      <polygon points={poly(q)} fill="#fbf8ef" stroke="#9c9486" strokeWidth={1.5} />
      {show(t) && <Lying name="pen" at={t?.at ?? [PEN_AT[0], PEN_AT[1] + 0.012, PEN_AT[2]]} mirror={t?.mirror} />}
    </g>
  );
};
const room4 = (f: number, s: Scene) => {
  const t = s.ch.frame(f).things?.key, a = stage.project([DOOR.x - 0.06, LOCK[1], Z]);
  return (
    <g>
      <Slab x0={DOOR.x - 0.04} x1={DOOR.x + 0.04} y0={0} y1={DOOR.top} z={Z + 0.05} fill="#b98f5e" />
      <Slab x0={DOOR.x - 0.1} x1={DOOR.x - 0.04} y0={LOCK[1] - 0.07} y1={LOCK[1] + 0.07} z={Z + 0.05} fill="#d7b84a" />
      <circle cx={a.x} cy={a.y} r={0.012 * a.k} fill="#222" />
      <Slab x0={HOOK.x0} x1={HOOK.x1} y0={HOOK.top - 0.03} y1={HOOK.top} z={Z + 0.08} fill="#8c6d49" />
      <Slab x0={HOOK.x1 - 0.03} x1={HOOK.x1} y0={HOOK.top - 0.3} y1={HOOK.top - 0.03} z={Z + 0.08} fill="#6f5a3c" />
      {show(t) && <Lying name="key" at={t?.at ?? [KEY_AT[0], KEY_AT[1] + 0.006, KEY_AT[2]]} mirror={t?.mirror} />}
    </g>
  );
};

const mkScene = (name: string, built: Built, cam: [number, number], room: (f: number, s: Scene) => React.ReactNode, stills: (m: Marks) => [string, number][]): Scene => {
  const end = built.ch.cursor, ch = built.ch;
  const s: Scene = {name, ch, end, stills: [], draw: () => null, camX: stage.project([cam[0], 0, Z]).x, camW: cam[1] * stage.project([0, 0, Z]).k};
  s.draw = (f) => room(f, s);
  s.stills = [...stills(built.marks), ['end', end] as [string, number]];
  return s;
};

export const SCENES: Scene[] = [
  mkScene('1  a high shelf', shelf1(), [0.4, 3.0], room1, (m) => [['walking up', m['walk.start'] + 14], ['reaching, on tiptoe', m['pickUp.grip'] - 3], ['hand closes', m['pickUp.grip'] + 2], ['lifting', m['pickUp.lift'] + 8]]),
  mkScene('2  a box off the floor, carried to a table', box2(), [0.3, 3.6], room2, (m) => [['squat', m['pickUp.reach'] + 14], ['hands close', m['pickUp.grip'] + 2], ['lifted', m['pickUp.lift'] + 20], ['mid-walk', m['walk.start'] + 28], ['putting down', m['putDown.release'] - 3]]),
  mkScene('3  writing at a desk', write3(), [0.6, 3.0], room3, (m) => [['seated', m['sit.end'] - 4], ['takes the pen', m['pickUp.grip'] - 2], ['pen on paper', m['write.write'] + 16], ['writing', m['write.write'] + 30]]),
  mkScene('4  a key in a lock', key4(), [0.5, 3.4], room4, (m) => [['takes the key', m['pickUp.grip'] - 2], ['walks to the door', m['walk.start'] + 22], ['key in', m['unlock.insert'] + 2], ['turned', m['unlock.turn'] + 10], ['pulled out', m['unlock.pull'] + 6]]),
];

export const REACH_PROOF_FRAMES = 1 + SCENES.reduce((n, s) => n + s.end + 12, 0);

const View: React.FC<{s: Scene; f: number; x: number; y: number; w: number; h: number; vx: number | 'follow'; vw: number; label?: string}> = ({s, f, x, y, w, h, vx, vw, label}) => {
  const fr = s.ch.frame(f), vh = vw * (h / w), base = stage.project([0, 0, Z]).y, cx = vx === 'follow' ? fr.rig.s.hip[0] + 40 : vx;
  return (
    <svg x={x} y={y} width={w} height={h} viewBox={`${cx - vw / 2} ${base + 150 - vh} ${vw} ${vh}`}>
      <Wall />
      {s.draw(f)}
      <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} held={heldIn(fr, things)} />
      {label && <text x={cx} y={base + 118} textAnchor="middle" fontSize={26} fontFamily="sans-serif" fill="#4b4234">{label}</text>}
    </svg>
  );
};

export const ReachProof: React.FC = () => {
  const f = useCurrentFrame();
  if (f > 0) {
    let g = f - 1;
    for (const s of SCENES) {
      const len = s.end + 12;
      if (g < len || s === SCENES[SCENES.length - 1]) return (
        <AbsoluteFill style={{background: '#efe8dc'}}>
          <svg viewBox="0 0 3000 2240"><View s={s} f={Math.min(g, s.end)} x={0} y={0} w={3000} h={2240} vx={s.camX} vw={s.camW} label={s.name} /></svg>
        </AbsoluteFill>
      );
      g -= len;
    }
  }
  const cols = Math.max(...SCENES.map((s) => s.stills.length)), W = 3000 / cols, ROW = 560;
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox={`0 0 3000 ${ROW * SCENES.length}`}>
        {SCENES.map((s, r) => (
          <g key={s.name}>
            {s.stills.map(([n, g], i) => <View key={n} s={s} f={g} x={i * W} y={r * ROW} w={W} h={ROW} vx="follow" vw={1040} label={`${n} · ${g}`} />)}
            <text x={12} y={r * ROW + 38} fontSize={32} fontWeight={700} fontFamily="sans-serif" fill="#4b4234">{s.name}</text>
          </g>
        ))}
      </svg>
    </AbsoluteFill>
  );
};
