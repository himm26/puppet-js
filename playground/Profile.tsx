// Character profile card: name, height and colours; a large lit hero pose; a turnaround; the character in motion;
// a height lineup with the rest of the cast; every face preset. Render with ./profile.sh <name>.

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {solve} from '../src/body/skeleton';
import {stand} from '../src/body/pose';
import {faces} from '../src/head/expressions';
import {Light} from '../src/scene/light';
import {applyPosture, placeScale} from '../src/body/build';
import {Character} from '../src/draw/Character';
import {character, Frame} from '../src/motion/timeline';
import {Skin} from '../src/types';
import * as skins from '../characters';
import {Bust} from './HeadSheet';

const W = 2400, H = 1800, INK = '#2e2836', SOFT = '#8a8090', PAPER = '#f4efe6';
const font = 'Avenir Next, Helvetica, sans-serif';
const T: React.FC<{x: number; y: number; size?: number; fill?: string; weight?: number; anchor?: string; children: React.ReactNode; spacing?: number}> =
  ({x, y, size = 24, fill = SOFT, weight = 500, anchor = 'middle', spacing = 0, children}) => (
    <text x={x} y={y} fontSize={size} fontFamily={font} fontWeight={weight} fill={fill} textAnchor={anchor} letterSpacing={spacing}>{children}</text>
  );
const Heading: React.FC<{x: number; y: number; children: string}> = ({x, y, children}) => (
  <T x={x} y={y} size={22} weight={700} anchor="start" fill={SOFT} spacing={4}>{children.toUpperCase()}</T>
);
const Shadow: React.FC<{x: number; y: number; w: number}> = ({x, y, w}) => <ellipse cx={x} cy={y} rx={w} ry={w * 0.16} fill={INK} opacity={0.12} />;

/** A standing figure with its feet on (x, floor). */
const Stand: React.FC<{skin: Skin; facing: number; x: number; floor: number; ppm: number; face?: string; light?: Light; opacity?: number}> =
  ({skin, facing, x, floor, ppm, face, light, opacity = 1}) => (
    <g opacity={opacity}>
      <Character skin={skin} rig={solve(skin.body, applyPosture(stand({facing}), skin.posture), {x, y: floor, scale: placeScale(skin, ppm)})}
        face={face ? faces[face] : undefined} light={light} />
    </g>
  );

/** One frame of a real timeline, slid so the hips sit over x (walks and runs travel). */
const Moment: React.FC<{skin: Skin; fr: Frame; x: number}> = ({skin, fr, x}) => (
  <g transform={`translate(${x - fr.rig.s.hip[0]} 0)`}>
    <Character skin={skin} rig={fr.rig} face={fr.face} hairSway={fr.sway} bounce={fr.bounce} />
  </g>
);

/** The main colours: skin, hair and eyes, then the clothes (the palette keys after the face's last one, `bag`). */
const swatches = (skin: Skin): [string, string][] => {
  const pal = skin.palette as Record<string, string>, keys = Object.keys(pal);
  const clothes = keys.slice(keys.indexOf('bag') + 1).filter((k) => !/Shade|In$|string|sole/.test(k));
  return [['skin', pal.skin], ['hair', pal.hair], ['eyes', pal.irisBottom], ...clothes.map((k) => [k, pal[k]] as [string, string])];
};

const warm: Light = {dir: 150, color: '#ffd9a8', shade: '#5a4a7a', strength: 0.35, rim: 0.7};

export const Profile: React.FC<{who?: string}> = ({who = 'kai'}) => {
  const all = skins as Record<string, Skin>;
  const skin = all[who];
  if (!skin) throw new Error(`No character "${who}". Known: ${Object.keys(all).join(', ')}`);
  const cols = swatches(skin);
  const accent = cols[3]?.[1] ?? '#9aa';
  const presets = Object.keys(faces);

  // In motion: real frames from the library's own walk, run, jump and wave.
  const place = {x: 0, y: 1180, scale: placeScale(skin, 230)};
  const moves: [string, Frame][] = [
    ['walk', character(skin, {facing: 90, place, seed: 3}).at(0).walk({steps: 6}).frame(40)],
    ['run', character(skin, {facing: 90, place, seed: 3}).at(0).run({steps: 8}).frame(34)],
    ['jump', character(skin, {facing: 45, place}).at(5).jump().frame(26)],
    ['wave', character(skin, {facing: 20, place}).at(0).wave('R', {times: 3}).face('happy').frame(24)],
  ];

  const others = Object.values(all).sort((a, b) => (b.height ?? 0) - (a.height ?? 0));
  return (
    <AbsoluteFill style={{background: PAPER}}>
      <svg viewBox={`0 0 ${W} ${H}`}>
        <defs>
          <radialGradient id="glow" cx="50%" cy="45%" r="55%">
            <stop offset="0" stopColor={accent} stopOpacity={0.28} />
            <stop offset="1" stopColor={accent} stopOpacity={0} />
          </radialGradient>
        </defs>

        {/* Left: name card and hero. */}
        <rect x={0} y={0} width={780} height={H} fill="#ebe4d8" />
        <circle cx={390} cy={820} r={460} fill="url(#glow)" />
        <T x={70} y={150} size={120} weight={700} anchor="start" fill={INK}>{skin.name}</T>
        <T x={74} y={205} size={30} anchor="start">{skin.height ? `${skin.height} cm` : ''}</T>
        {cols.map(([k, c], i) => (
          <g key={k} transform={`translate(${86 + i * 80} 262)`}>
            <circle r={26} fill={c} stroke={INK} strokeOpacity={0.25} strokeWidth={2} />
            <T x={0} y={58} size={15}>{k}</T>
          </g>
        ))}
        <Shadow x={390} y={1560} w={170} />
        <Stand skin={skin} facing={28} x={390} floor={1560} ppm={640} face="happy" light={warm} />

        {/* Turnaround. */}
        <Heading x={860} y={90}>Turnaround</Heading>
        <line x1={860} x2={2340} y1={600} y2={600} stroke={INK} strokeOpacity={0.12} strokeWidth={2} />
        {([[90, 'side'], [45, '¾'], [0, 'front'], [-45, '¾'], [180, 'back']] as const).map(([f, n], i) => {
          const x = 1000 + i * 300;
          return (
            <g key={f}>
              <Shadow x={x} y={600} w={60} />
              <Stand skin={skin} facing={f} x={x} floor={600} ppm={230} />
              <T x={x} y={645} size={20}>{n}</T>
            </g>
          );
        })}

        {/* In motion. */}
        <Heading x={860} y={730}>In motion</Heading>
        <line x1={860} x2={1880} y1={1180} y2={1180} stroke={INK} strokeOpacity={0.12} strokeWidth={2} />
        {moves.map(([n, fr], i) => {
          const x = 980 + i * 260;
          return (
            <g key={n}>
              <Shadow x={x} y={1180} w={55} />
              <Moment skin={skin} fr={fr} x={x} />
              <T x={x} y={1225} size={20}>{n}</T>
            </g>
          );
        })}

        {/* Height lineup with the rest of the cast. */}
        <Heading x={1960} y={730}>Lineup</Heading>
        <line x1={1960} x2={2340} y1={1180} y2={1180} stroke={INK} strokeOpacity={0.12} strokeWidth={2} />
        {others.map((o, i) => {
          const x = 2030 + i * (260 / Math.max(1, others.length - 1));
          const me = o === skin;
          return (
            <g key={o.name}>
              <Stand skin={o} facing={0} x={x} floor={1180} ppm={150} opacity={me ? 1 : 0.35} />
              <T x={x} y={1225} size={18} fill={me ? INK : SOFT} weight={me ? 700 : 500}>{o.name}</T>
            </g>
          );
        })}

        {/* Faces. */}
        <Heading x={860} y={1330}>Faces</Heading>
        {presets.map((p, i) => {
          const gap = 1260 / Math.max(1, presets.length - 1), x = 980 + i * gap;
          return (
            <g key={p}>
              <circle cx={x} cy={1500} r={Math.min(110, gap * 0.47)} fill="#ebe4d8" />
              <Bust skin={skin} x={x} y={1440} s={62} yaw={18} face={faces[p]} shoulders={false} />
              <T x={x} y={1660} size={20}>{p}</T>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
