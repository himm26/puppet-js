// One character does every move in a row, so the motion can be watched (the moonwalk is a glide: stills cannot show it).

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from '../../../playground/Puppet';
import {kai} from '../../../characters/kai';
import {character, daylight} from '../../../src/index';
import '../index';

const place = {x: 300, y: 820, scale: 120, tilt: 8};
const build = () => character(kai, {facing: 70, place}).at(10).moonwalk(100).starJump().spinJump().splitLeap().heroLand().groove(4).disco(3).robot(6).combo();
export const REEL_FRAMES = build().cursor + 30;
const LABELS: [string, number][] = [];
{
  let c = character(kai, {facing: 70, place}).at(10);
  for (const [n, f] of [['moonwalk', () => c.moonwalk(100)], ['star jump', () => c.starJump()], ['spin jump', () => c.spinJump()], ['split leap', () => c.splitLeap()], ['hero landing', () => c.heroLand()], ['groove', () => c.groove(4)], ['disco', () => c.disco(3)], ['robot', () => c.robot(6)], ['combo', () => c.combo()]] as [string, () => typeof c][]) {
    LABELS.push([n, c.cursor]); c = f();
  }
}

export const Reel: React.FC = () => {
  const f = useCurrentFrame(), ch = build();
  const fr = ch.frame(f, place), cx = fr.rig.s.hip[0];
  const label = [...LABELS].reverse().find(([, at]) => f >= at)?.[0] ?? '';
  return (
    <AbsoluteFill style={{background: '#efe8dc'}}>
      <svg viewBox={`${cx - 480} 0 960 1080`} width="100%" height="100%">
        <line x1={cx - 999} x2={cx + 999} y1={place.y} y2={place.y} stroke="#b9ad98" strokeWidth={3} />
        {Array.from({length: 40}, (_, i) => <line key={i} x1={Math.round(cx / 80) * 80 + (i - 20) * 80} x2={Math.round(cx / 80) * 80 + (i - 20) * 80} y1={place.y} y2={place.y + 16} stroke="#b9ad98" strokeWidth={3} />)}
        <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={daylight} />
        <text x={cx} y={950} textAnchor="middle" fontSize={44} fontFamily="sans-serif" fontWeight={700} fill="#4b3f30">{label}</text>
      </svg>
    </AbsoluteFill>
  );
};
