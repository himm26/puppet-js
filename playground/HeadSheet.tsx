// Head test sheet: a large three-quarter head, yaw and pitch rows, the face presets, a blink and a lit version.
// HeadZoom shows one head large; the frame number picks the setup (see `zooms`).

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Head} from '../src/head/Head';
import {faces, neutral, Face} from '../src/head/expressions';
import {Light} from '../src/scene/light';
import {kai} from '../characters/kai';
import {Skin} from '../src/types';
import {deg} from '../src/math';
import {makeHead, AGES, AgeName} from '../src/head/makeHead';
import * as skins from '../characters';
import {solve} from '../src/body/skeleton';
import {stand, Pose} from '../src/body/pose';
import {applyPosture, placeScale} from '../src/body/build';
import {Character} from '../src/draw/Character';

const ink = '#3a3340';

/** The heads by name; the sheets take `who` as a prop. */
export const cast = skins as Record<string, Skin>;
type Who = {who?: string};

/**
 * A head on a neck stub and plain shoulders, drawn in the body's layer order (hang, back, body, front, drape),
 * so long hair shows where it falls.
 */
export const Bust: React.FC<{x: number; y: number; s: number; yaw: number; pitch?: number; face?: Face; light?: Light; skin?: Skin;
  shoulders?: boolean}> = ({x, y, s, yaw, pitch = 0, face = neutral, light, skin = kai, shoulders = true}) => {
  const view = {yaw: deg(yaw), pitch: deg(pitch)};
  const nw = s * 0.36, lw = (skin.line * s) / 100;
  const dx = -Math.sin(view.yaw) * s * 0.22, sw = s * (1.05 + 0.5 * Math.abs(Math.cos(view.yaw)));
  const p = {skin, view, face, s, light};
  return (
    <g transform={`translate(${x} ${y})`}>
      <Head {...p} layer="hang" />
      <Head {...p} layer="back" />
      {shoulders && (
        <path d={`M${dx - sw} ${s * 2.4} C${dx - sw} ${s * 1.75} ${dx - sw * 0.75} ${s * 1.5} ${dx - nw} ${s * 1.42}
          L${dx + nw} ${s * 1.42} C${dx + sw * 0.75} ${s * 1.5} ${dx + sw} ${s * 1.75} ${dx + sw} ${s * 2.4} Z`}
          fill="#a9b3bd" stroke={skin.palette.line} strokeWidth={lw} />
      )}
      <path
        transform={`translate(${dx} 0)`}
        d={`M${-nw} ${s * 0.7} L${-nw * 1.1} ${s * 1.5} Q0 ${s * 1.62} ${nw * 1.1} ${s * 1.5} L${nw} ${s * 0.7} Z`}
        fill={skin.palette.skin} stroke={skin.palette.line} strokeWidth={lw}
      />
      <Head {...p} layer="front" />
      <Head {...p} layer="drape" />
    </g>
  );
};

export const Label: React.FC<{x: number; y: number; children: React.ReactNode; size?: number; fill?: string}> = (
  {x, y, children, size = 22, fill = '#6b6372'},
) => <text x={x} y={y} textAnchor="middle" fontSize={size} fontFamily="Helvetica, sans-serif" fill={fill}>{children}</text>;

/** Warm key from the upper left, a phone glowing blue below the chin. Glow sizes follow the head size. */
const night = (s: number): Light => ({
  dir: 150, color: '#ffc98a', shade: '#3c3a78', strength: 0.55, rim: 0.85,
  glows: [{at: [s * 0.1, s * 1.5], color: '#4fa8ff', radius: s * 1.5, strength: 0.9}],
});

export const HeadSheet: React.FC<Who> = ({who = 'kai'}) => {
  const skin = cast[who];
  const B = (q: React.ComponentProps<typeof Bust>) => <Bust skin={skin} shoulders={q.s > 200} {...q} />;
  const presets = Object.keys(faces);
  const blinks = [0.15, 0.45, 0.8, 1, 0.6, 0.15];
  return (
    <AbsoluteFill style={{background: '#f3eee6'}}>
      <svg viewBox="0 0 2400 1500">
        <B x={380} y={450} s={230} yaw={38} pitch={4} />
        <Label x={380} y={884} size={26}>three-quarter, neutral</Label>
        <rect x={60} y={900} width={640} height={570} rx={20} fill="#1d1b33" />
        <B x={380} y={1130} s={170} yaw={-35} pitch={14} face={faces.tired} light={night(170)} />
        <Label x={380} y={1450} fill="#a9a3c9">lit: warm key + phone glow, tired</Label>

        {[-90, -70, -50, -30, 0, 30, 50, 70, 90].map((yaw, i) => (
          <g key={yaw}>
            <B x={860 + i * 180} y={170} s={78} yaw={yaw} />
            <Label x={860 + i * 180} y={330}>yaw {yaw}</Label>
          </g>
        ))}
        {[-25, -12, 0, 15, 30].map((pitch, i) => (
          <g key={pitch}>
            <B x={880 + i * 260} y={500} s={78} yaw={35} pitch={pitch} />
            <Label x={880 + i * 260} y={660}>pitch {pitch}</Label>
          </g>
        ))}
        {presets.map((p, i) => (
          <g key={p}>
            <B x={880 + i * 255} y={830} s={78} yaw={30} face={faces[p]} />
            <Label x={880 + i * 255} y={990}>{p}</Label>
          </g>
        ))}
        {blinks.map((lid, i) => (
          <g key={i}>
            <B x={880 + i * 255} y={1160} s={78} yaw={-25} face={{...neutral, lidL: lid, lidR: lid}} />
            <Label x={880 + i * 255} y={1320}>lid {lid}</Label>
          </g>
        ))}
        <Label x={1500} y={1420} fill={ink}>{skin.name} head sheet</Label>
      </svg>
    </AbsoluteFill>
  );
};

const zooms: {yaw: number; pitch?: number; face?: string; light?: boolean}[] = [
  {yaw: 38, pitch: 4},
  {yaw: 0},
  {yaw: -40, face: 'tired'},
  {yaw: 38, light: true, face: 'tired'},
  {yaw: 65},
  {yaw: 30, face: 'happy'},
  {yaw: 30, face: 'guilty'},
  {yaw: 40, pitch: 28},
  {yaw: 40, pitch: -22},
  {yaw: 80},
  {yaw: 90},
  {yaw: -80, pitch: 8},
];

export const HeadZoom: React.FC<Who> = ({who = 'kai'}) => {
  const z = zooms[useCurrentFrame() % zooms.length];
  return (
    <AbsoluteFill style={{background: z.light ? '#1d1b33' : '#f3eee6'}}>
      <svg viewBox="0 0 1200 1200">
        <Bust skin={cast[who]} x={600} y={470} s={290} yaw={z.yaw} pitch={z.pitch} face={faces[z.face ?? 'neutral']} light={z.light ? night(290) : undefined} />
      </svg>
    </AbsoluteFill>
  );
};

/** Yaw sweep, -60..60 in 12 equal steps at one pitch: neighbours should differ only slightly (no popping). */
export const HeadSweep: React.FC<Who> = ({who = 'kai'}) => (
  <AbsoluteFill style={{background: '#f3eee6'}}>
    <svg viewBox="0 0 2400 420">
      {Array.from({length: 12}, (_, i) => -60 + (i * 120) / 11).map((yaw, i) => (
        <g key={i}>
          <Bust skin={cast[who]} x={110 + i * 198} y={150} s={72} yaw={yaw} pitch={6} />
          <Label x={110 + i * 198} y={400}>{yaw.toFixed(1)}</Label>
        </g>
      ))}
    </svg>
  </AbsoluteFill>
);

/** A generic person at an age stage, short neutral hair (wisps for the infant, a ponytail for the teen). */
const ageSkin = (age: AgeName): Skin => {
  const hair = age === 'infant' ? 'wisps' : age === 'teen' ? 'ponytail' : age === 'child' ? 'bob' : 'short';
  return {...kai, name: age, head: makeHead({age, shape: 'neutral', hair})};
};

/**
 * The cast side by side: faces with the hair removed (front and three-quarter) to check they read as three people,
 * the same with hair, the three at scene size, and the age presets on a generic person.
 */
export const Faces: React.FC = () => {
  const names = ['kai', 'mira', 'leela'];
  const bald = (n: string): Skin => ({...cast[n], head: {...cast[n].head, bald: true}});
  return (
    <AbsoluteFill style={{background: '#f3eee6'}}>
      <svg viewBox="0 0 2400 1500">
        {names.map((n, i) => [0, 32].map((yaw, j) => (
          <g key={n + yaw}>
            <Bust skin={bald(n)} x={130 + i * 500 + j * 230} y={140} s={90} yaw={yaw} shoulders={false} />
            <Bust skin={cast[n]} x={130 + i * 500 + j * 230} y={470} s={90} yaw={yaw} />
          </g>
        )))}
        {names.map((n, i) => <Label key={n} x={245 + i * 500} y={320} size={24} fill={ink}>{cast[n].name}, no hair</Label>)}
        {names.map((n, i) => <Label key={n} x={245 + i * 500} y={740} size={24} fill={ink}>{cast[n].name}</Label>)}
        {names.map((n, i) => [-30, 60].map((yaw, j) => (
          <Bust key={n + yaw} skin={cast[n]} x={1580 + i * 130 + j * 400} y={170} s={36} yaw={yaw} face={j ? faces.happy : neutral} />
        )))}
        <Label x={1910} y={300} size={22}>scene size (cranium 36 px): -30 neutral, 60 happy</Label>
        {names.map((n, i) => (
          <Bust key={n} skin={cast[n]} x={1620 + i * 260} y={450} s={70} yaw={-55} pitch={10} />
        ))}
        <Label x={1880} y={740} size={22}>yaw -55, pitch 10</Label>
        {(Object.keys(AGES) as AgeName[]).map((a, i) => (
          <g key={a}>
            <Bust skin={ageSkin(a)} x={180 + i * 340} y={960} s={95} yaw={25} />
            <Label x={180 + i * 340} y={1260} size={24}>{a} ({AGES[a]})</Label>
          </g>
        ))}
        <Label x={1200} y={1420} size={26} fill={ink}>Faces: cast without and with hair, scene size, age presets</Label>
      </svg>
    </AbsoluteFill>
  );
};

/**
 * Long hair on the real bodies, upper body large: frame 0 = Mira, 1 = Leela. Facing 0, 40, 90, 140, 180,
 * then a head turn each way.
 */
export const HeadCast: React.FC = () => {
  const skin = useCurrentFrame() % 2 ? cast.leela : cast.mira;
  const views: [string, Pose][] = [
    ['front', stand({facing: 0})], ['3/4', stand({facing: 40})], ['side', stand({facing: 90})],
    ['back 3/4', stand({facing: 140})], ['back', stand({facing: 180})],
    ['turn L', stand({head: {yaw: 50, pitch: 0, roll: 0}})], ['turn R', stand({head: {yaw: -50, pitch: 0, roll: 0}})],
  ];
  const ppm = 820, floor = 60 + ((skin.height ?? 170) / 100) * ppm;
  return (
    <AbsoluteFill style={{background: '#f3eee6'}}>
      <svg viewBox="0 0 2400 900">
        {views.map(([n, p], i) => {
          const x = 180 + i * 340;
          const rig = solve(skin.body, applyPosture(p, skin.posture), {x, y: floor, scale: placeScale(skin, ppm)});
          return (
            <g key={n}>
              <Character skin={skin} rig={rig} />
              <Label x={x} y={880} size={24}>{n}</Label>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** Turning away: yaw 70..180 on each head (plain), Kai and Leela again under a warm scene light, and Kai looking down. */
export const HeadTurn: React.FC = () => {
  const yaws = [70, 90, 100, 110, 120, 135, 150, 180];
  const warm: Light = {dir: 40, color: '#ffc98a', shade: '#3b2a55', strength: 0.5, rim: 0.6};
  const rows: [string, Skin, Light | undefined][] = [
    ['kai', cast.kai, undefined], ['mira', cast.mira, undefined], ['leela', cast.leela, undefined],
    ['kai lit', cast.kai, warm], ['leela lit', cast.leela, warm],
  ];
  return (
    <AbsoluteFill style={{background: '#f3eee6'}}>
      <svg viewBox="0 0 2400 2000">
        {rows.map(([n, skin, light], r) => (
          <g key={n}>
            {light && <rect x={0} y={r * 330 + 20} width={2400} height={320} fill="#2a2440" />}
            {yaws.map((yaw, i) => (
              <Bust key={yaw} skin={skin} x={170 + i * 290} y={r * 330 + 130} s={70} yaw={yaw} pitch={5} light={light} shoulders={false} />
            ))}
            <Label x={60} y={r * 330 + 40} size={20}>{n}</Label>
          </g>
        ))}
        {[20, 30, 38, 45, 52].map((pitch, i) => (
          <g key={pitch}>
            <Bust skin={cast.kai} x={170 + i * 290} y={1800} s={70} yaw={-20} pitch={pitch} face={faces.tired} shoulders={false} />
            <Label x={170 + i * 290} y={1985} size={20}>pitch {pitch}</Label>
          </g>
        ))}
        {yaws.map((yaw, i) => <Label key={yaw} x={170 + i * 290} y={1660} size={20}>yaw {yaw}</Label>)}
      </svg>
    </AbsoluteFill>
  );
};

/** Five views, large: side, three-quarter, front, three-quarter, side. */
export const HeadFive: React.FC<Who> = ({who = 'kai'}) => (
  <AbsoluteFill style={{background: '#f3eee6'}}>
    <svg viewBox="0 0 2400 700">
      {[-90, -45, 0, 45, 90].map((yaw, i) => (
        <g key={yaw}>
          <Bust skin={cast[who]} x={260 + i * 470} y={250} s={150} yaw={yaw} pitch={4} />
          <Label x={260 + i * 470} y={670}>{['side', 'three-quarter', 'front', 'three-quarter', 'side'][i]}</Label>
        </g>
      ))}
    </svg>
  </AbsoluteFill>
);

/** One head very large (props: who, yaw), for detail work. */
export const BigHead: React.FC<Who & {yaw?: number}> = ({who = 'him', yaw = 22}) => (
  <AbsoluteFill style={{background: '#f3eee6'}}>
    <svg viewBox="0 0 1200 1200"><Bust skin={cast[who]} x={600} y={420} s={380} yaw={yaw} pitch={4} shoulders={false} /></svg>
  </AbsoluteFill>
);

/** One character in every emotion preset (prop: who). */
export const Emotions: React.FC<Who> = ({who = 'dev'}) => {
  const all = Object.entries(faces);
  return (
    <AbsoluteFill style={{background: '#f3eee6'}}>
      <svg viewBox="0 0 2400 1860">
        {all.map(([n, f], i) => {
          const x = 300 + (i % 4) * 600, y = 230 + Math.floor(i / 4) * 620;
          return (
            <g key={n}>
              <Bust skin={cast[who]} x={x} y={y} s={190} yaw={15} pitch={4} face={f} shoulders={false} />
              <Label x={x} y={y + 380} size={36}>{n}</Label>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** Close-ups: every character's head large, three-quarter, as a face-quality check. */
export const CloseUps: React.FC = () => (
  <AbsoluteFill style={{background: '#f3eee6'}}>
    <svg viewBox="0 0 2500 760">
      {Object.values(cast).map((skin, i) => (
        <g key={skin.name}>
          <Bust skin={skin} x={250 + i * 500} y={240} s={175} yaw={22} pitch={4} />
          <Label x={250 + i * 500} y={740} size={32}>{skin.name}</Label>
        </g>
      ))}
    </svg>
  </AbsoluteFill>
);
