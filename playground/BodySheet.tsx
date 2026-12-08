// Body test sheet: Kai drawn on the skeleton poses, a hands sheet and a lit still.
// Frame 0 = everything; 1 = lit close-up; 2 = hands; 3.. = single poses, big.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {solve, Solved} from '../src/body/skeleton';
import {stand, Pose, HandPose, mixPose} from '../src/body/pose';
import {Light} from '../src/scene/light';
import {faces} from '../src/head/expressions';
import {Character} from '../src/draw/Character';
import {kai} from '../characters/kai';
import {phone} from './Sofa';
import {cup} from './Reel';

export const poses: [string, Pose][] = [
  ['stand 40', stand()],
  ['front 0', stand({facing: 0})],
  ['side 90', stand({facing: 90})],
  ['crouch', stand({root: [0, -0.7, 0], pelvis: 25, spine: 10})],
  ['reach', stand({armR: {to: [0.9, 0.5, -0.2], space: 'chest'}, armL: {up: 160, bend: 20, out: 15}, head: {yaw: 0, pitch: -15, roll: 0}})],
  ['sit', stand({root: [0, -1.25, 0], pelvis: -20, spine: -5, neck: 10, head: {yaw: 0, pitch: 12, roll: 0}, legL: {to: [1.3, 0, 0.3]}, legR: {to: [1.45, 0, -0.3]}, armR: {to: [0.5, -0.2, -0.3], space: 'chest'}})],
  ['run', stand({root: [0, -0.1, 0], pelvis: 12, spine: 6, twist: 14, legL: {up: 55, bend: 80}, legR: {up: -25, bend: 35}, armL: {up: -45, bend: 85}, armR: {up: 40, bend: 95}, footR: 35})],
  ['stand -40', stand({facing: -40})],
];

const HANDS: HandPose[] = ['relaxed', 'open', 'fist', 'grip', 'hold', 'point'];

const prop = (h: HandPose) => (h === 'hold' ? {thing: phone(0.9)} : h === 'grip' ? {thing: cup} : undefined);

const Label: React.FC<{x: number; y: number; t: string}> = ({x, y, t}) => (
  <text x={x} y={y} textAnchor="middle" fontSize={26} fontFamily="sans-serif" fill="#555">{t}</text>
);

const warm: Light = {dir: 140, color: '#ffd9a0', shade: '#3b2f5c', strength: 0.55, rim: 0.7};

/** A pose for showing both hands away from the body. */
export const handPose = (h: HandPose, facing: number): Pose =>
  stand({
    facing,
    armR: {to: [0.5, -0.45, -0.55], space: 'chest'},
    armL: {to: [0.75, -0.25, 0.45], space: 'chest'},
    handL: {pose: h, wrist: 0},
    handR: {pose: h, wrist: 0},
  });

const Fig: React.FC<{p: Pose; x: number; y: number; scale: number; light?: Light; held?: boolean; face?: string}> = ({p, x, y, scale, light, held, face}) => {
  const rig = solve(kai.body, p, {x, y, scale});
  const hl = held ? {L: prop(p.handL.pose), R: prop(p.handR.pose)} : undefined;
  return <Character skin={kai} rig={rig} light={light} held={hl} face={face ? faces[face] : undefined} />;
};

/** A crop around one hand, as a nested svg. */
const HandCell: React.FC<{h: HandPose; facing: number; side: 'L' | 'R'; x: number; y: number; w: number}> = ({h, facing, side, x, y, w}) => {
  const scale = 300;
  const rig: Solved = solve(kai.body, handPose(h, facing), {x: 0, y: 0, scale});
  const a = rig.s[`wrist${side}`], b = rig.s[`hand${side}`];
  const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
  const vw = scale * 0.85;
  return (
    <g>
      <rect x={x} y={y} width={w} height={w} fill="#ece6da" />
      <svg x={x} y={y} width={w} height={w} viewBox={`${cx - vw / 2} ${cy - vw / 2} ${vw} ${vw}`}>
        <Character skin={kai} rig={rig} held={{L: prop(h), R: prop(h)}} />
      </svg>
      <Label x={x + w / 2} y={y + w + 24} t={`${h} ${facing} ${side === rig.near ? 'near' : 'far'}`} />
    </g>
  );
};

const litPose = stand({armR: {to: [0.55, -0.5, -0.05], space: 'chest'}, handR: {pose: 'hold', wrist: 30}, neck: 12, head: {yaw: 0, pitch: 22, roll: 0}});
const litLight: Light = {...warm, glows: [{at: [930, 520], color: '#5aa8ff', radius: 380, strength: 0.9}]};

export const BodySheet: React.FC = () => {
  const f = useCurrentFrame();
  const bg = '#f4efe6';
  if (f === 1)
    return (
      <AbsoluteFill style={{background: '#2a2438'}}>
        <svg viewBox="0 0 1920 1080">
          <Fig p={litPose} x={800} y={1040} scale={165} light={litLight} held face="tired" />
          <Fig p={stand({facing: -30})} x={1450} y={1040} scale={165} light={warm} />
        </svg>
      </AbsoluteFill>
    );
  if (f === 2)
    return (
      <AbsoluteFill style={{background: bg}}>
        <svg viewBox="0 0 1920 1080">
          {HANDS.map((h, i) => (
            <g key={h}>
              <HandCell h={h} facing={40} side="R" x={20 + i * 315} y={20} w={230} />
              <HandCell h={h} facing={40} side="L" x={20 + i * 315} y={290} w={230} />
              <HandCell h={h} facing={-40} side="L" x={20 + i * 315} y={560} w={230} />
              <HandCell h={h} facing={90} side="R" x={20 + i * 315} y={830} w={200} />
            </g>
          ))}
        </svg>
      </AbsoluteFill>
    );
  if (f === 14)
    return (
      <AbsoluteFill style={{background: '#2a2438'}}>
        <svg viewBox="0 0 1920 1080">
          <Fig p={stand({facing: -30})} x={1300} y={2300} scale={480} light={warm} />
          <Fig p={stand({})} x={500} y={2300} scale={480} light={warm} />
        </svg>
      </AbsoluteFill>
    );
  if (f >= 11) {
    // Continuity strips: small steps of one parameter, to catch pops.
    const strips: Pose[][] = [
      Array.from({length: 12}, (_, i) => stand({facing: -180 + i * 30})),
      Array.from({length: 12}, (_, i) =>
        stand({armL: {to: [0.55, -0.1 - i * 0.05, 0.6 - i * 0.12], space: 'chest'}, armR: {up: -50 + i * 18, bend: 30}})),
      Array.from({length: 12}, (_, i) => mixPose(stand(), poses[5][1], i / 11)),
    ];
    const row = strips[(f - 11) % strips.length];
    return (
      <AbsoluteFill style={{background: bg}}>
        <svg viewBox="0 0 1920 1080">
          <line x1={0} y1={700} x2={1920} y2={700} stroke="#bbb" strokeWidth={2} />
          {row.map((p, i) => <Fig key={i} p={p} x={100 + i * 148} y={700} scale={92} />)}
        </svg>
      </AbsoluteFill>
    );
  }
  if (f >= 3) {
    const [name, p] = poses[(f - 3) % poses.length];
    return (
      <AbsoluteFill style={{background: bg}}>
        <svg viewBox="0 0 1920 1080">
          <line x1={0} y1={1000} x2={1920} y2={1000} stroke="#bbb" strokeWidth={2} />
          <Fig p={p} x={960} y={1000} scale={165} />
          <Label x={200} y={60} t={name} />
        </svg>
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{background: bg}}>
      <svg viewBox="0 0 1920 1080">
        <line x1={0} y1={640} x2={1920} y2={640} stroke="#bbb" strokeWidth={2} />
        {poses.map(([name, p], i) => (
          <g key={name}>
            <Fig p={p} x={130 + i * 235} y={640} scale={92} />
            <Label x={130 + i * 235} y={680} t={name} />
          </g>
        ))}
        {HANDS.map((h, i) => (
          <HandCell key={h} h={h} facing={40} side="R" x={30 + i * 200} y={730} w={180} />
        ))}
        <rect x={1240} y={700} width={680} height={380} fill="#2a2438" />
        <svg x={1240} y={700} width={680} height={380} viewBox="0 0 1920 1080">
          <Fig p={litPose} x={800} y={1040} scale={165} light={litLight} held face="tired" />
          <Fig p={stand({facing: -30})} x={1450} y={1040} scale={165} light={warm} />
        </svg>
      </svg>
    </AbsoluteFill>
  );
};
