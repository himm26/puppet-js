// Two-handed holds (plan 4, ticket 04): a box set low, a box walked with, a tray walked with, at frames through each.
// Three-quarter view (a side view shows a front-drawn thing edge on). Not in the check script's reference pictures:
// the human judges it against photos first.

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {leela} from '../characters/leela';
import {character, Character} from '../src/motion/timeline';
import {daylight} from '../src/scene/light';
import {heldIn} from '../src/draw/grips';
import {box, tray} from './twoHandedThings';

export const TWO_HANDED_PROOF_FRAMES = 1;
const W = 2400, RH = 440, GROUND = 400, SCALE = 66, CW = W / 6;
const things = {box, tray};
const place0 = {x: CW / 2, y: GROUND, scale: SCALE, tilt: 8};
const mk = (skin: typeof kai = kai, facing = 35) => character(skin, {facing, place: place0}).things(things);
/** Low in the scene: a box about a head and a half above the ground, a little ahead of him. */
const low = mk().at(10).hold('both', 'box', {space: 'scene', at: [place0.x + 0.9 * SCALE, GROUND - 1.1 * SCALE]}).at(60).rest('L').rest('R');
const walkOf = (skin: typeof kai, thing: 'box' | 'tray', facing = 35) => mk(skin, facing).at(5).hold('both', thing).at(40).walk({steps: 6});
type Row = {label: string; ch: Character; frames: number[]; skin?: typeof kai};
const W6 = [30, 50, 56, 62, 68, 74];
const rows: Row[] = [
  {label: 'box set low (scene point), the body helps', ch: low, frames: [10, 14, 18, 22, 28, 40]},
  {label: 'Kai: box walked with, no arm swing, it rides steady', ch: walkOf(kai, 'box'), frames: W6},
  {label: 'Kai: tray walked with, stays level', ch: walkOf(kai, 'tray'), frames: W6},
  {label: 'Leela: box walked with', ch: walkOf(leela, 'box'), frames: W6, skin: leela},
  {label: 'Leela: tray walked with', ch: walkOf(leela, 'tray'), frames: W6, skin: leela},
  {label: 'Kai, side view: box standing and walking', ch: walkOf(kai, 'box', 90), frames: [28, 56, 68]},
  {label: 'Kai, side view: tray standing and walking', ch: walkOf(kai, 'tray', 90), frames: [28, 56, 68]},
];

export const TwoHandedProof: React.FC = () => (
  <AbsoluteFill style={{background: '#efe8dc'}}>
    <svg viewBox={`0 0 ${W} ${rows.length * RH}`}>
      {rows.map((r, ri) =>
        r.frames.map((g, i) => {
          // The figure is kept in the middle of its cell: the frame's ground point says how far it has walked.
          const x0 = r.ch.frame(g, place0).ground[0] - place0.x, place = {...place0, x: place0.x - x0};
          const fr = r.ch.frame(g, place);
          return (
            <svg key={`${ri}-${i}`} x={i * CW} y={ri * RH} width={CW} height={RH} viewBox={`0 0 ${CW} ${RH}`}>
              <line x1={0} x2={CW} y1={GROUND} y2={GROUND} stroke="#c9bda8" strokeWidth={2} />
              <Puppet skin={r.skin ?? kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} held={heldIn(fr, things)} />
              <text x={CW / 2} y={RH - 8} textAnchor="middle" fontSize={22} fontFamily="sans-serif" fill="#6b5e4c">frame {g}</text>
            </svg>
          );
        }),
      )}
      {rows.map((r, ri) => <text key={r.label} x={12} y={ri * RH + 30} fontSize={28} fontFamily="sans-serif" fontWeight={700} fill="#4b3f30">{r.label}</text>)}
    </svg>
  </AbsoluteFill>
);
export const proofCharacters = rows.map((r) => r.ch);
