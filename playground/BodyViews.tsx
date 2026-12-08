// Body check sheet for the three supported views (side 90, three-quarter 45, front 0): every character through
// stand, mid-stride, deep sit, a jump push-off (stretch 1.1) and a landing (squash [1.06, 0.94]).
// Frame 0 = all three characters; 1..3 = one character, big; 4 = glow on the hands and cloth follow-through;
// 5 = seated on a stool at facing 0/15/30/45/90 (camera tilt 10); 6 = front walk and run; 7 = close-ups (seated, run, walk).

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {solve, standHeight, Placement} from '../src/body/skeleton';
import {stand, Pose} from '../src/body/pose';
import {Skin} from '../src/types';
import {Light} from '../src/scene/light';
import {V2} from '../src/math';
import {applyPosture, placeScale} from '../src/body/build';
import {Character} from '../src/draw/Character';
import {kai} from '../characters/kai';
import {phone} from './Sofa';
import {mira} from '../characters/mira';
import {leela} from '../characters/leela';

const CAST = [kai, mira, leela];
const VIEWS = [90, 45, 0];

/** Squash and stretch are optional pose fields (read loosely by the solver). */
const ss = (p: Pose, x: {stretch?: number; squash?: [number, number]}) => ({...p, ...x}) as Pose;

const POSES: [string, (f: number) => Pose][] = [
  ['stand', (facing) => stand({facing})],
  ['stride', (facing) => stand({
    facing, root: [0, -0.1, 0], pelvis: 4, twist: -8, legL: {up: 32, bend: 12}, legR: {up: -22, bend: 30}, footR: 22,
    armL: {up: -28, bend: 25}, armR: {up: 30, bend: 35},
  })],
  ['deep sit', (facing) => stand({
    facing, root: [0, -1.55, 0], pelvis: -8, spine: 6, neck: 6, legL: {to: [1.05, 0, 0.3]}, legR: {to: [1.1, 0, -0.3]},
    armL: {up: 40, bend: 40, out: 12}, armR: {up: 50, bend: 55, out: 8},
  })],
  ['push-off 1.1', (facing) => ss(stand({
    facing, root: [0.1, 0.12, 0], pelvis: 14, spine: 4, legL: {up: -12, bend: 8}, legR: {up: -26, bend: 18}, footL: 45, footR: 55,
    armL: {up: 155, bend: 15, out: 10}, armR: {up: 150, bend: 20, out: 10},
  }), {stretch: 1.1})],
  ['land squash', (facing) => ss(stand({
    facing, root: [0, -0.75, 0], pelvis: 24, spine: 12, neck: -8, legL: {to: [0.3, 0, 0.34]}, legR: {to: [-0.05, 0, -0.34]},
    armL: {up: 55, bend: 50, out: 30}, armR: {up: 45, bend: 60, out: 30},
  }), {squash: [1.06, 0.94]})],
];

const Fig: React.FC<{skin: Skin; p: Pose; x: number; y: number; ppm: number; bounce?: V2; light?: Light; held?: boolean}> =
  ({skin, p, x, y, ppm, bounce, light, held}) => {
    const scale = placeScale(skin, ppm);
    const rig = solve(skin.body, applyPosture(p, skin.posture), {x, y, scale});
    const lit = light && held ? {...light, glows: [{at: [rig.s.handR[0], rig.s.handR[1]] as V2, color: '#6fb0ff', radius: scale * 1.6, strength: 0.8}]} : light;
    return <Character skin={skin} rig={rig} bounce={bounce} light={lit} held={held ? {R: {thing: phone(1)}} : undefined} />;
  };

/** Sitting on a stool at knee height: thighs level, feet planted ahead, hands on the thighs. */
const seated = (skin: Skin, facing: number): Pose => {
  const b = skin.body, hy = b.ankle + b.shin + 0.02;
  return stand({
    facing, root: [0, hy - standHeight(b), 0], pelvis: -6, spine: 6, chest: 2, neck: 4,
    legL: {to: [b.thigh * 0.95, 0, 0.3]}, legR: {to: [b.thigh * 1.0, 0, -0.3]},
    armL: {to: [b.thigh * 0.55, hy + b.thighR[0] + 0.12, 0.28]}, armR: {to: [b.thigh * 0.6, hy + b.thighR[0] + 0.12, -0.3]},
  });
};
/** A stool under the hips, in the character's frame (drawn behind the figure). */
const Stool: React.FC<{skin: Skin; facing: number; place: Placement}> = ({skin, facing, place}) => {
  const b = skin.body, y = b.ankle + b.shin - 0.1;
  const v = solve(b, stand({facing}), place);
  const P = (x: number, yy: number, z: number) => v.toScene([x, yy, z]);
  const legs = [[-0.4, -0.4], [0.3, -0.4], [0.3, 0.4], [-0.4, 0.4]].map(([x, z]) => [P(x, y, z), P(x, 0, z)]);
  const top = [[-0.45, -0.45], [0.35, -0.45], [0.35, 0.45], [-0.45, 0.45]].map(([x, z]) => P(x, y, z));
  return (
    <g>
      {legs.map(([a, c], i) => <line key={i} x1={a[0]} y1={a[1]} x2={c[0]} y2={c[1]} stroke="#7a6248" strokeWidth={place.scale * 0.08} />)}
      <polygon points={top.map((p) => `${p[0]},${p[1]}`).join(' ')} fill="#8d7254" />
    </g>
  );
};
const SeatFig: React.FC<{skin: Skin; facing: number; x: number; y: number; ppm: number}> = ({skin, facing, x, y, ppm}) => {
  const place = {x, y, scale: placeScale(skin, ppm), tilt: 10};
  const rig = solve(skin.body, applyPosture(seated(skin, facing), skin.posture), place);
  return (
    <g>
      <Stool skin={skin} facing={facing} place={place} />
      <Character skin={skin} rig={rig} />
    </g>
  );
};
const WALK = (facing: number) => stand({
  facing, root: [0, -0.08, 0], pelvis: 3, legL: {up: 28, bend: 10}, legR: {up: -22, bend: 35}, footR: 28,
  armL: {up: -25, bend: 20}, armR: {up: 28, bend: 30},
});
const RUN = (facing: number) => stand({
  facing, root: [0, 0.1, 0], pelvis: 10, spine: 4, twist: -10, legL: {up: 62, bend: 95}, legR: {up: -30, bend: 95}, footL: 10, footR: 40,
  armL: {up: -40, bend: 90}, armR: {up: 45, bend: 95},
});
const MoveFig: React.FC<{skin: Skin; p: Pose; x: number; y: number; ppm: number}> = ({skin, p, x, y, ppm}) => {
  const rig = solve(skin.body, applyPosture(p, skin.posture), {x, y, scale: placeScale(skin, ppm), tilt: 10});
  return <Character skin={skin} rig={rig} />;
};
const SEAT_VIEWS = [0, 15, 30, 45, 90];

const Label: React.FC<{x: number; y: number; t: string; size?: number}> = ({x, y, t, size = 26}) => (
  <text x={x} y={y} textAnchor="middle" fontSize={size} fontFamily="sans-serif" fill="#555">{t}</text>
);

/** One character: a row per view, a column per pose. */
const Block: React.FC<{skin: Skin; y0: number; rowH: number; ppm: number; x0: number; dx: number; label?: boolean}> =
  ({skin, y0, rowH, ppm, x0, dx, label}) => (
    <g>
      {VIEWS.map((v, r) => {
        const y = y0 + (r + 1) * rowH - rowH * 0.1;
        return (
          <g key={v}>
            <line x1={0} x2={2400} y1={y} y2={y} stroke="#c9c4bb" strokeWidth={2} />
            <Label x={50} y={y - rowH * 0.4} t={`${v}`} size={label ? 30 : 22} />
            {POSES.map(([n, mk], i) => <Fig key={n} skin={skin} p={mk(v)} x={x0 + i * dx} y={y} ppm={ppm} />)}
          </g>
        );
      })}
      {label ? POSES.map(([n], i) => <Label key={n} x={x0 + i * dx} y={y0 + 36} t={n} />) : null}
    </g>
  );

const warm: Light = {dir: 140, color: '#ffd9a0', shade: '#3b2f5c', strength: 0.5, rim: 0.6};
const phonePose = (facing: number): Pose =>
  stand({facing, armR: {to: [0.55, -0.3, -0.35], space: 'chest'}, handR: {pose: 'hold', wrist: 0}, head: {yaw: 0, pitch: 25, roll: 0}});

export const BodyViews: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: '#f4f1ea'}}>
      <svg width={2400} height={2400} viewBox="0 0 2400 2400">
        {f === 0 ? CAST.map((s, i) => <Block key={s.name} skin={s} y0={i * 790} rowH={258} ppm={140} x0={320} dx={440} label={i === 0} />) : null}
        {f >= 1 && f <= 3 ? <Block skin={CAST[f - 1]} y0={0} rowH={790} ppm={340} x0={330} dx={460} label /> : null}
        {f === 5 ? (
          <g>
            {SEAT_VIEWS.map((v, i) => <Label key={v} x={330 + i * 460} y={40} t={`seated, facing ${v}`} />)}
            {CAST.map((s, r) => SEAT_VIEWS.map((v, i) => (
              <g key={s.name + v}>
                <line x1={0} x2={2400} y1={720 + r * 780} y2={720 + r * 780} stroke="#c9c4bb" strokeWidth={2} />
                <SeatFig skin={s} facing={v} x={330 + i * 460} y={720 + r * 780} ppm={330} />
              </g>
            )))}
          </g>
        ) : null}
        {f === 6 ? (
          <g>
            {['walk 0', 'walk 15', 'run 0', 'run 15'].map((t, i) => <Label key={t} x={330 + i * 580} y={40} t={t} />)}
            {CAST.map((s, r) => [WALK(0), WALK(15), RUN(0), RUN(15)].map((p, i) => (
              <g key={s.name + i}>
                <line x1={0} x2={2400} y1={740 + r * 780} y2={740 + r * 780} stroke="#c9c4bb" strokeWidth={2} />
                <MoveFig skin={s} p={p} x={330 + i * 580} y={740 + r * 780} ppm={330} />
              </g>
            )))}
          </g>
        ) : null}
        {f === 7 ? (
          <g>
            <SeatFig skin={kai} facing={0} x={400} y={2300} ppm={800} />
            <MoveFig skin={kai} p={RUN(0)} x={1200} y={2300} ppm={800} />
            <MoveFig skin={leela} p={WALK(0)} x={2000} y={2300} ppm={800} />
          </g>
        ) : null}
        {f === 4 ? (
          <g>
            <Label x={1200} y={50} t="phone glow on the hand (side, 3/4, front) / cloth bounce: none, left, right, up" />
            {CAST.map((s, i) => VIEWS.map((v, k) => (
              <Fig key={s.name + v} skin={s} p={phonePose(v)} x={180 + (i * 3 + k) * 250} y={1050} ppm={300} light={warm} held />
            )))}
            {CAST.map((s, i) => ([[0, 0], [-0.3, 0], [0.3, 0], [0, -0.3]] as V2[]).map((b, k) => {
              const sc = placeScale(s, 300);
              return <Fig key={s.name + k} skin={s} p={stand({facing: i === 1 ? 45 : i === 2 ? 90 : 0})} x={180 + (i * 4 + k) * 190} y={2250} ppm={300} bounce={[b[0] * sc, b[1] * sc]} />;
            }))}
          </g>
        ) : null}
      </svg>
    </AbsoluteFill>
  );
};
