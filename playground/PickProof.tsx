// pickUp and putDown (plan 4, ticket 05): a cup off a table with one hand, a box off the floor with both hands, the box put
// down on a table. The scene draws what lies (from Frame.things); what is held is drawn by the hands. Not in the check
// script's reference pictures: the human judges it against photos first.

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character, Character} from '../src/motion/timeline';
import {daylight} from '../src/scene/light';
import {Thing, heldIn} from '../src/draw/grips';
import {cup} from './Reel';
import {box} from './twoHandedThings';
import '../src/index';

export const PICK_PROOF_FRAMES = 1;
const W = 2400, RH = 440, GROUND = 400, SCALE = 66, CW = W / 6;
// A mug 1.6 times the cup of Reel.tsx (about 14 cm tall in a body of 3.7 heads), held by its handle.
const K = 1.6, hg = cup.grips.handle;
const mug: Thing = {draw: <g transform={`scale(${K})`}>{cup.draw}</g>, base: 15 * K, grips: {handle: {...hg, size: hg.size * K, at: [hg.at[0] * K, hg.at[1] * K]}, body: {...cup.grips.body, size: cup.grips.body.size * K}}};
const things: Record<string, Thing> = {box, mug};
const place = {x: CW / 2, y: GROUND, scale: SCALE, tilt: 8};
const mk = () => character(kai, {facing: 50, place}).things(things);
const TABLE = GROUND - 1.7 * SCALE, tx = place.x + 0.6 * SCALE;
const table = (x: number, w: number): [number, number] => [x, w];
void table;
const rows: {label: string; ch: Character; frames: number[]}[] = [
  {label: 'a mug off a table, one hand: reach, grip, lift (the hand closes on frame 24)', ch: mk().at(8).pickUp('R', 'mug', {from: [tx + 0.5 * SCALE, TABLE], by: 'handle'}), frames: [8, 16, 23, 24, 34, 60]},
  {label: 'a box off the floor, both hands: squat, grip (frame 24), lift', ch: mk().at(8).pickUp('both', 'box', {from: [place.x + 1.5 * SCALE, GROUND]}), frames: [8, 18, 23, 24, 36, 62]},
  {label: 'the box put down on a table: lower, release (frame 46), back', ch: mk().at(0).hold('both', 'box').at(30).putDown('both', {to: [tx + 0.45 * SCALE, TABLE]}), frames: [28, 36, 44, 46, 56, 74]},
];

export const PickProof: React.FC = () => (
  <AbsoluteFill style={{background: '#efe8dc'}}>
    <svg viewBox={`0 0 ${W} ${rows.length * RH}`}>
      {rows.map((r, ri) =>
        r.frames.map((g, i) => {
          const fr = r.ch.frame(g, place);
          return (
            <svg key={`${ri}-${i}`} x={i * CW} y={ri * RH} width={CW} height={RH} viewBox={`0 0 ${CW} ${RH}`}>
              <line x1={0} x2={CW} y1={GROUND} y2={GROUND} stroke="#c9bda8" strokeWidth={2} />
              {ri === 1 ? null : <g><rect x={tx} y={TABLE} width={SCALE * 1.4} height={8} fill="#a98862" stroke="#2b2233" strokeWidth={2} />              <rect x={tx + 6} y={TABLE + 8} width={6} height={GROUND - TABLE - 8} fill="#8c6d49" stroke="#2b2233" strokeWidth={1.5} />
              <rect x={tx + SCALE * 1.4 - 12} y={TABLE + 8} width={6} height={GROUND - TABLE - 8} fill="#8c6d49" stroke="#2b2233" strokeWidth={1.5} /></g>}
              {Object.entries(fr.things ?? {}).filter(([, t]) => t.held === null).map(([n, t]) => (
                <g key={n} transform={`translate(${t.at[0]} ${t.at[1]}) scale(${(t.mirror ? -SCALE : SCALE) / 100} ${SCALE / 100})`}>{things[n].draw}</g>
              ))}
              <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} held={heldIn(fr, things)} />
              <text x={CW / 2} y={RH - 8} textAnchor="middle" fontSize={22} fontFamily="sans-serif" fill="#6b5e4c">frame {g}</text>
            </svg>
          );
        }),
      )}
      {rows.map((r, ri) => <text key={r.label} x={12} y={ri * RH + 30} fontSize={28} fontFamily="sans-serif" fontWeight={700} fill="#4b3f30">{r.label}</text>)}
    </svg>
  </AbsoluteFill>
);
