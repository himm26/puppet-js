// See, stop, turn, run: Kai is walking along, something in the bush ahead opens its eyes, he pulls up short, freezes a
// beat, then whips round (head first, then chest, then hips) and runs off the way he came.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {character} from '../src/motion/timeline';
import {Placement} from '../src/body/skeleton';
import {daylight} from '../src/scene/light';

export const SEE_RUN_FRAMES = 140;

const GROUND = 900, BUSH = 1380, EYES: [number, number] = [BUSH - 20, GROUND - 150], SEEN = 56;
const place: Placement = {x: 420, y: GROUND, scale: 80, tilt: 8};

const kaiCh = character(kai, {facing: 90, seed: 3, place})
  .at(8).walk()
  .at(SEEN).look(EYES, {dur: 4, limit: true}).react('startle', {hold: 18})
  .at(SEEN + 3).stand({brake: true}).pause(5)
  .run({facing: 270, speed: 1.3, steps: 12}).look(null, {dur: 3});

export const SeeRun: React.FC = () => {
  const f = useCurrentFrame(), fr = kaiCh.frame(f, place);
  const open = Math.min(1, Math.max(0, (f - SEEN + 4) / 4));
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox="0 0 1920 1080">
        <rect x={0} y={GROUND} width={1920} height={180} fill="#e2d8c7" />
        {fr.contacts.map((c) => <ellipse key={c.name} cx={c.at[0]} cy={c.at[1]} rx={30} ry={6} fill="#5b4a3a" opacity={0.08 + 0.2 * c.press} />)}
        <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
        {/* The bush, and whatever is in it. */}
        <g>
          <ellipse cx={BUSH} cy={GROUND - 90} rx={190} ry={120} fill="#4f6b45" />
          <ellipse cx={BUSH - 110} cy={GROUND - 50} rx={110} ry={70} fill="#5d7a50" />
          <ellipse cx={BUSH + 120} cy={GROUND - 60} rx={120} ry={80} fill="#46613d" />
          {[-24, 24].map((dx) => (
            <ellipse key={dx} cx={EYES[0] + dx} cy={EYES[1]} rx={13} ry={13 * open} fill="#f2d23c" />
          ))}
          {[-24, 24].map((dx) => (
            <ellipse key={dx} cx={EYES[0] + dx - 4} cy={EYES[1]} rx={3} ry={9 * open} fill="#1c1a16" />
          ))}
        </g>
      </svg>
    </AbsoluteFill>
  );
};
