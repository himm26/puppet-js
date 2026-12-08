// "Tea": Kai is on the sofa with his phone. Leela brings him a cup, he looks up caught out, takes it and drinks. Mira
// jogs past behind the sofa and waves; they both watch her go. Three people in one room: one shared origin, each at
// their true height (placeScale), looking at each other's heads as they move, and painted far to near.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {Room, Lamp, SofaArt, phone, sofaPoints} from './Sofa';
import {heldIn} from '../src/draw/grips';
import {cup} from './Reel';
import {kai} from '../characters/kai';
import {leela} from '../characters/leela';
import {mira} from '../characters/mira';
import {character, sceneView, sitSpot, byDepth, depthOf, Frame, Mood} from '../src/motion/timeline';
import {placeScale} from '../src/body/build';
import {Placement} from '../src/body/skeleton';
import {Light} from '../src/scene/light';
import {Skin} from '../src/types';

export const TEA_FRAMES = 450;

// One origin for everyone; each person's own scale from their height.
const room: Placement = {x: 980, y: 905, scale: 150, tilt: 10};
const pxPerMetre = 150 / placeScale(kai, 1);
const at = (skin: Skin): Placement => ({...room, scale: placeScale(skin, pxPerMetre)});
const view = sceneView(kai.body, room, 40);
const sofa = {...sofaPoints(view), facing: 40};
// Room points, in heads (Kai's) from the anchor: x out from the wall, z along the sofa to the right.
const pt = (x: number, z: number) => view.toScene([x, 0, z]);
const LAMP_Z = 6.5; // off to the right: Mira passes it before anyone watches her

// How each of them carries themselves: Leela calm and upright with her head a little forward (concern); Mira light.
const calm: Mood = {slump: -0.15, head: 0.35, swing: 0.8, lift: 0.9, pace: 0.95, idle: 0.9, life: 0.9};
const quick: Mood = {slump: -0.35, head: -0.1, swing: 1.1, lift: 1.2, pace: 1.05, idle: 1.4, life: 0.8};

export const kaiScript = character(kai, {at: sitSpot(sofa, kai.body, room), place: room});
export const leelaScript = character(leela, {facing: -50, at: pt(0.4, 10), place: at(leela)});
export const miraScript = character(mira, {facing: -50, at: pt(-3.4, 13), place: at(mira)});

// Already settled in when the shot starts.
kaiScript
  .at(-150).sit(sofa, {slouch: 0.5})
  .at(-90).hold('R', 'phone', {from: 'pocket'}).look('phone', {head: 0.3}).face('tired')
  .at(185).look(leelaScript.head(), {head: 0.4}).face('guilty', {dur: 8})
  .at(196).carry('R', 'phone')
  .at(250).face('neutral', {dur: 20})
  .at(262).drink('L', 'cup', {by: 'handle', at: [0.72, -0.56, 0.1]}) // the hand further off: by the handle, the rim is past the fingers
  .at(352).look(miraScript.head(), {head: 0.5})
  .at(430).look(leelaScript.head(), {head: 0.4}).face('happy', {dur: 16});

leelaScript
  .at(0).mood(calm).carry('R', 'cup', {steady: true, by: 'handle'}).walk({speed: 0.75, to: pt(0.5, 1.9)})
  .stand({facing: -62})
  .at(168).look(kaiScript.head(), {head: 0.6})
  .at(226).face('happy', {dur: 20})
  .give('R', 'cup', kaiScript, {at: 240, side: 'L', by: 'handle'})
  .at(344).look(miraScript.head(), {head: 0.55})
  .at(426).look(kaiScript.head(), {head: 0.6});

miraScript
  .at(0).mood(quick)
  .at(300).run({speed: 'jog', to: pt(-3.4, -14)})
  .at(392).wave('R', {times: 3}); // past them, in the clear on the left, so her face and wave read

const lamp: Light = {dir: 40, color: '#ffc98a', shade: '#3b2a55', strength: 0.5, rim: 0.6};
const things = {cup, phone: phone(0)};

export const Tea: React.FC = () => (
  <AbsoluteFill style={{background: '#211c2e'}}>
    <svg viewBox="0 0 1920 1080">
      <TeaScene f={useCurrentFrame()} />
    </svg>
  </AbsoluteFill>
);

/** The scene at frame f, as SVG content (the Moves sheet tiles it). */
export const TeaScene: React.FC<{f: number}> = ({f}) => {
  const cast = [
    {skin: kai, fr: kaiScript.frame(f)},
    {skin: leela, fr: leelaScript.frame(f)},
    {skin: mira, fr: miraScript.frame(f)},
  ];
  const kaiFr = cast[0].fr;
  const items = byDepth([
    {depth: view.toScene([-2.1, 0, 0])[2], node: <SofaArt key="sofa" v={view} fr={kaiFr} S={room.scale} />},
    {depth: view.toScene([-1.7, 0, LAMP_Z])[2], node: <Lamp key="lamp" v={view} z={LAMP_Z} />},
    ...cast.map(({skin, fr}) => ({
      depth: depthOf(fr),
      node: (
        <g key={skin.name}>
          {fr.contacts.filter((c) => c.name.startsWith('foot')).map((c) => (
            <ellipse key={c.name} cx={c.at[0]} cy={c.at[1]} rx={0.3 * fr.rig.place.scale} ry={10} fill="#120c14" opacity={0.35 * c.press + 0.1} />
          ))}
          <Puppet skin={skin} rig={fr.rig} face={fr.face} sway={fr.sway} bounce={fr.bounce} light={lamp} held={heldIn(fr, things)} />
        </g>
      ),
    })),
  ]);
  return (
    <g>
      <Room v={view} wall={4.4} lamp={false} lampZ={LAMP_Z} />
      {items.map((i) => i.node)}
    </g>
  );
};
