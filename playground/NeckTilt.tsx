// The neck where the head is tipped far back: Leela, Kai and Mira, from the side, three-quarter and front, head
// pitched back -20 to -100 degrees (and -120 / straight down for the other pole). Head and shoulders close-ups.

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Puppet} from './Puppet';
import {leela, kai, mira} from '../characters';
import {character} from '../src/motion/timeline';
import {daylight} from '../src/scene/light';
import type {Pose} from '../src/body/pose';

const Z = 230, C = 270;
const HP = {x: 0, y: 340, scale: 56, tilt: 8};
const PITCH = [-20, -40, -60, -80, -100, -120, 40, 80];
const fixed = (p: Pose): Pose => ({...p, pelvis: 0, spine: 0, chest: 0, neck: 0, head: {yaw: 0, pitch: 0, roll: 0}});
const WHO = [['Leela', leela], ['Kai', kai], ['Mira', mira]] as const;
const VIEWS = [['side', 90], ['3/4', 45], ['front', 0]] as const;

export const NeckTilt: React.FC = () => (
  <AbsoluteFill style={{background: '#efe8dc'}}>
    <svg viewBox={`0 0 ${PITCH.length * C} ${WHO.length * VIEWS.length * C}`}>
      {WHO.flatMap(([name, skin], w) => VIEWS.map(([vname, facing], v) => {
        const r = w * VIEWS.length + v;
        const ch = character(skin, {facing, place: HP}).at(0).every((p, f) => ({...fixed(p), head: {yaw: 0, pitch: PITCH[f], roll: 0}}));
        return PITCH.map((pt, i) => {
          const fr = ch.frame(i, HP), h = fr.rig.s.head;
          return (
            <svg key={`${r}-${i}`} x={i * C} y={r * C} width={C} height={C} viewBox={`${h[0] - Z / 2} ${h[1] - Z / 2 + 20} ${Z} ${Z}`}>
              <Puppet skin={skin} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
              <text x={h[0]} y={h[1] + Z / 2 + 6} textAnchor="middle" fontSize={9} fontFamily="sans-serif" fill="#6b5e4c">{`${name} ${vname} pitch ${pt}`}</text>
            </svg>
          );
        });
      }))}
    </svg>
  </AbsoluteFill>
);
