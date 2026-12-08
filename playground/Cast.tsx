// Cast sheet: Kai, Mira and Leela at true relative height, their turnarounds, the generator's age range as grey
// figures, and each new character through the test poses.
// Frame 0 = overview (all rows); 1 = line-up, big; 2 = turnarounds; 3 = age range; 4 = Mira poses; 5 = Leela poses;
// 6, 7 = hair tests for Mira and Leela.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {solve} from '../src/body/skeleton';
import {stand, Pose} from '../src/body/pose';
import {Skin} from '../src/types';
import {AgeName, AGES, applyPosture, makeBody, makePosture, placeScale} from '../src/body/build';
import {Character} from '../src/draw/Character';
import {kai} from '../characters/kai';
import {mira} from '../characters/mira';
import {leela} from '../characters/leela';
import {poses} from './BodySheet';

const CAST = [kai, mira, leela];

/** One character standing on the floor line at y, at a scene scale in px per metre. */
const Fig: React.FC<{skin: Skin; p: Pose; x: number; y: number; ppm: number}> = ({skin, p, x, y, ppm}) => {
  const rig = solve(skin.body, applyPosture(p, skin.posture), {x, y, scale: placeScale(skin, ppm)});
  return <Character skin={skin} rig={rig} />;
};

const Label: React.FC<{x: number; y: number; t: string; size?: number}> = ({x, y, t, size = 24}) => (
  <text x={x} y={y} textAnchor="middle" fontSize={size} fontFamily="sans-serif" fill="#555">{t}</text>
);

/** A grey figure per age preset (neutral shape axis), from the generator alone. */
const GREY = '#a3a0ad';
const greySkin = (age: AgeName, height: number): Skin => {
  const pal: Record<string, string> = {};
  for (const k of Object.keys(kai.palette)) pal[k] = GREY;
  Object.assign(pal, {line: '#6c6878', topShade: '#8f8c99', bottomShade: '#8f8c99', skinShade: '#8f8c99', white: GREY, pupil: GREY});
  const spec = {height, age, build: 'average' as const, fem: 0.5};
  return {
    ...kai, name: age, body: makeBody(spec), posture: makePosture(spec), height, palette: pal as Skin['palette'],
    outfit: {...kai.outfit!, top: 'tee', sleeve: 0.5, hoodieLoose: 0.02, hem: 0.1, trouserLoose: 0.03, flare: 0.01},
  };
};
const AGE_H: Record<AgeName, number> = {infant: 76, toddler: 96, child: 122, teen: 163, adult: 170, older: 165, elder: 158};

const Floor: React.FC<{y: number}> = ({y}) => <line x1={0} x2={1920} y1={y} y2={y} stroke="#bbb" strokeWidth={2} />;

const LineUp: React.FC<{y: number; ppm: number; xs: number[]; label?: boolean}> = ({y, ppm, xs, label}) => (
  <g>
    <Floor y={y} />
    {CAST.map((s, i) => <Fig key={s.name} skin={s} p={stand()} x={xs[i]} y={y} ppm={ppm} />)}
    {label ? CAST.map((s, i) => <Label key={'l' + s.name} x={xs[i]} y={y + 36} t={`${s.name} ${s.height} cm`} />) : null}
  </g>
);

const TURN = [0, 40, 90, 180];
const Turn: React.FC<{y: number; ppm: number; x0: number; dx: number; gap: number}> = ({y, ppm, x0, dx, gap}) => (
  <g>
    <Floor y={y} />
    {CAST.flatMap((s, i) => TURN.map((f, k) => <Fig key={s.name + f} skin={s} p={stand({facing: f})} x={x0 + i * gap + k * dx} y={y} ppm={ppm} />))}
  </g>
);

const Ages: React.FC<{y: number; ppm: number; x0: number; dx: number; label?: boolean}> = ({y, ppm, x0, dx, label}) => (
  <g>
    <Floor y={y} />
    {(Object.keys(AGES) as AgeName[]).map((a, i) => (
      <g key={a}>
        <Fig skin={greySkin(a, AGE_H[a])} p={stand()} x={x0 + i * dx} y={y} ppm={ppm} />
        {label ? <Label x={x0 + i * dx} y={y + 34} t={`${a} ${AGE_H[a]}`} size={22} /> : null}
      </g>
    ))}
  </g>
);

const TESTS = poses.filter(([n]) => ['sit', 'crouch', 'reach', 'run', 'side 90'].includes(n));
const Poses: React.FC<{skin: Skin}> = ({skin}) => (
  <g>
    <Floor y={760} />
    {TESTS.map(([n, p], i) => (
      <g key={n}>
        <Fig skin={skin} p={p} x={220 + i * 370} y={760} ppm={330} />
        <Label x={220 + i * 370} y={800} t={n} />
      </g>
    ))}
  </g>
);

/** Long hair against the body: facings, head turns, looking down, sitting and running. */
const HAIR: [string, Pose][] = [
  ['front', stand({facing: 0})], ['3/4', stand()], ['side', stand({facing: 90})], ['back', stand({facing: 180})],
  ['turn L', stand({head: {yaw: 50, pitch: 0, roll: 0}})], ['turn R', stand({head: {yaw: -50, pitch: 0, roll: 0}})],
  ['look down', stand({neck: 15, head: {yaw: 0, pitch: 30, roll: 0}})], ['tilt', stand({head: {yaw: 0, pitch: 0, roll: 18}})],
  ['back 3/4', stand({facing: 140})],
  ...poses.filter(([n]) => n === 'sit' || n === 'run'),
];
const HairTest: React.FC<{skin: Skin}> = ({skin}) => (
  <g>
    <Floor y={500} />
    <Floor y={1010} />
    {HAIR.map(([n, p], i) => {
      const x = 160 + (i % 6) * 320, y = i < 6 ? 500 : 1010;
      return (
        <g key={n}>
          <Fig skin={skin} p={p} x={x} y={y} ppm={250} />
          <Label x={x} y={y + 30} t={n} size={22} />
        </g>
      );
    })}
  </g>
);

export const Cast: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#f3efe8'}}>
      <svg width={1920} height={1080}>
        {f === 0 ? (
          <g>
            <LineUp y={400} ppm={200} xs={[180, 360, 540]} label />
            <Turn y={400} ppm={120} x0={760} dx={95} gap={390} />
            <Ages y={1010} ppm={300} x0={170} dx={265} label />
          </g>
        ) : null}
        {f === 1 ? <LineUp y={1000} ppm={500} xs={[560, 960, 1360]} label /> : null}
        {f === 2 ? <Turn y={900} ppm={300} x0={120} dx={150} gap={640} /> : null}
        {f === 3 ? <Ages y={980} ppm={480} x0={160} dx={265} label /> : null}
        {f === 4 ? <Poses skin={mira} /> : null}
        {f === 5 ? <Poses skin={leela} /> : null}
        {f === 6 ? <HairTest skin={mira} /> : null}
        {f === 7 ? <HairTest skin={leela} /> : null}
      </svg>
    </AbsoluteFill>
  );
};
