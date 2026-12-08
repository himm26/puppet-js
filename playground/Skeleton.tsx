// Skeleton test sheet: the bare rig in a few poses and facings.

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {solve} from '../src/body/skeleton';
import {stand, Pose} from '../src/body/pose';
import {Debug} from '../src/draw/Debug';
import {kaiBody} from '../characters/kai/body';

const poses: [string, Pose][] = [
  ['stand 40', stand()],
  ['front 0', stand({facing: 0})],
  ['side 90', stand({facing: 90})],
  ['crouch', stand({root: [0, -0.7, 0], pelvis: 25, spine: 10})],
  ['reach', stand({armR: {to: [0.9, 0.5, -0.2], space: 'chest'}, armL: {up: 160, bend: 20, out: 15}, head: {yaw: 0, pitch: -15, roll: 0}})],
  ['sit', stand({root: [0, -1.25, 0], pelvis: -20, spine: -5, neck: 10, head: {yaw: 0, pitch: 12, roll: 0}, legL: {to: [1.3, 0, 0.3]}, legR: {to: [1.45, 0, -0.3]}, armR: {to: [0.5, -0.2, -0.3], space: 'chest'}})],
  ['run', stand({root: [0, -0.1, 0], pelvis: 12, spine: 6, twist: 14, legL: {up: 55, bend: 80}, legR: {up: -25, bend: 35}, armL: {up: -45, bend: 85}, armR: {up: 40, bend: 95}, footR: 35})],
];

export const Skeleton: React.FC = () => (
  <AbsoluteFill style={{background: '#f4efe6'}}>
    <svg viewBox="0 0 1920 1080">
      <line x1={0} y1={900} x2={1920} y2={900} stroke="#bbb" strokeWidth={2} />
      {poses.map(([name, p], i) => {
        const x = 150 + i * 265;
        return (
          <g key={name}>
            <Debug rig={solve(kaiBody, p, {x, y: 900, scale: 130})} />
            <text x={x} y={960} textAnchor="middle" fontSize={26} fontFamily="sans-serif" fill="#555">{name}</text>
          </g>
        );
      })}
    </svg>
  </AbsoluteFill>
);
