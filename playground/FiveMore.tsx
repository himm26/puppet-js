// "Five more minutes": one continuous take. Kai drags himself in, turns and drops onto the sofa, scrolls in the blue
// glow, gets a fright from the phone, jumps up and runs out. The scene only says what happens; every join (arriving,
// turning, sitting, rising, starting to run) is the library's.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {Room, SofaArt, phone, sofaPoints} from './Sofa';
import {heldIn} from '../src/draw/grips';
import {kai} from '../characters/kai';
import {character, sceneView, sitSpot} from '../src/motion/timeline';
import {Placement} from '../src/body/skeleton';
import {Light} from '../src/scene/light';
import {clamp} from '../src/math';

export const FIVE_MORE_FRAMES = 420;

export const place: Placement = {x: 980, y: 905, scale: 150, tilt: 10};
const view = sceneView(kai.body, place, 40);
const sofa = {...sofaPoints(view), facing: 40};
const spot = sitSpot(sofa, kai.body, place);
// Off-screen right, along the front of the sofa (the sofa's own left-right axis, 9 heads out).
const door = view.toScene([0, 0, 9]);

/** The whole of the direction. smooth: 1 as the library draws it, 0 exactly as keyed (for the before/after). */
const script = (smooth = 1) => character(kai, {facing: -50, at: door, smooth})
  .at(0).walk({speed: 0.9, to: spot, mood: 'tired'}).face('tired', {dur: 60})
  .sit(sofa, {slouch: 0.55}) // waits for him to arrive, steps round into the seat, drops into it
  .at(250).hold('R', 'phone', {from: 'pocket'}).look('phone', {head: 0.3})
  .at(330).react('startle').mood('alert', {dur: 6}).sit(sofa, {slouch: 0, lean: false, over: 7})
  .at(352).carry('R', 'phone').look('ahead', {dur: 8})
  .at(356).stand({fast: true})
  .at(368).run({speed: 1.3, facing: -55});

export const kaiScript = script();
export const kaiRaw = script(0);

const LIT_AT = 275;

export const FiveMore: React.FC = () => (
  <AbsoluteFill style={{background: '#211c2e'}}>
    <svg viewBox="0 0 1920 1080">
      <FiveMoreScene f={useCurrentFrame()} />
    </svg>
  </AbsoluteFill>
);

/** The scene at frame f, as SVG content (the Moves sheet tiles it). */
export const FiveMoreScene: React.FC<{f: number; raw?: boolean}> = ({f, raw}) => {
  const fr = (raw ? kaiRaw : kaiScript).frame(f, place);
  const lit = fr.held.R === 'phone' ? clamp((f - LIT_AT) / 8) : 0;
  const ph = fr.rig.s.handR;
  const light: Light = {
    dir: 40, color: '#ffc98a', shade: '#3b2a55', strength: 0.5, rim: 0.6,
    glows: lit > 0 ? [{at: [ph[0], ph[1]], color: '#6fb0ff', radius: 260, strength: 0.7 * lit}] : [],
  };
  return (
    <g>
        <Room v={view} />
        <SofaArt v={view} fr={fr} S={place.scale} />
        {fr.contacts.filter((c) => c.name.startsWith('foot')).map((c) => (
          <ellipse key={c.name} cx={c.at[0]} cy={c.at[1]} rx={46} ry={10} fill="#120c14" opacity={0.35 * c.press + 0.1} />
        ))}
        {lit > 0 ? <circle cx={ph[0]} cy={ph[1]} r={240} fill="url(#fiveGlow)" opacity={0.3 * lit} /> : null}
        <Puppet skin={kai} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={light} held={heldIn(fr, {phone: phone(lit)})} />
        <defs>
          <radialGradient id="fiveGlow">
            <stop offset="0" stopColor="#6fb0ff" stopOpacity={0.5} />
            <stop offset="1" stopColor="#6fb0ff" stopOpacity={0} />
          </radialGradient>
        </defs>
    </g>
  );
};

/** Before and after smoothing, side by side: left as keyed, right as the library now draws it. */
export const SmoothCompare: React.FC = () => {
  const f = useCurrentFrame();
  const pane = (raw: boolean, x: number) => (
    <g transform={`translate(${x} 270) scale(0.5)`}>
      <svg viewBox="0 0 1920 1080" width={1920} height={1080}>
        <FiveMoreScene f={f} raw={raw} />
      </svg>
    </g>
  );
  return (
    <AbsoluteFill style={{background: '#111'}}>
      <svg viewBox="0 0 1920 1080">
        {pane(true, 0)}
        {pane(false, 960)}
        <text x={480} y={230} fill="#eee" fontSize={40} fontFamily="sans-serif" textAnchor="middle">before (as keyed)</text>
        <text x={1440} y={230} fill="#eee" fontSize={40} fontFamily="sans-serif" textAnchor="middle">after (smoothed)</text>
        <text x={960} y={880} fill="#999" fontSize={30} fontFamily="sans-serif" textAnchor="middle">{`frame ${f}`}</text>
      </svg>
    </AbsoluteFill>
  );
};
