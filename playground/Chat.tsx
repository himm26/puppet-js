// "Chat": Him and Dev talk. Him says his line while Dev listens, then Dev answers. Mouths, nods and brow raises
// come from the baked voice clips (public/voice/*.talk.json, made by scripts/talk.sh); the scene plays the audio.

import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {him} from '../characters/him';
import {dev} from '../characters/dev';
import {character} from '../src/motion/timeline';
import {placeScale} from '../src/body/build';
import {daylight} from '../src/scene/light';
import {Talk} from '../src/motion/talk';
import him1 from '../public/voice/him1.talk.json';
import dev1 from '../public/voice/dev1.talk.json';

const H1 = him1 as Talk, D1 = dev1 as Talk;
const HIM_AT = 15, DEV_AT = HIM_AT + H1.mouth.length + 10;
export const CHAT_FRAMES = DEV_AT + D1.mouth.length + 30;

// Waist up: a big scale with the floor below the frame.
const ppm = 760, floor = 1480;
const himT = character(him, {facing: 28, seed: 4, place: {x: 700, y: floor, scale: placeScale(him, ppm)}});
const devT = character(dev, {facing: -28, seed: 9, place: {x: 1240, y: floor, scale: placeScale(dev, ppm)}});

// Heads only partway round (the eyes do the rest), so the faces stay three-quarter to the camera.
const half = {head: 0.45};
himT.at(0).look(devT.head(), half).at(HIM_AT).say(H1).at(DEV_AT).listen(devT, half);
devT.at(0).listen(himT, half).at(DEV_AT).look(himT.head(), half).say(D1, {gestures: 1.2});

export const Chat: React.FC = () => {
  const f = useCurrentFrame();
  const h = himT.frame(f), d = devT.frame(f);
  return (
    <AbsoluteFill style={{background: '#e9e1d3'}}>
      <Sequence from={HIM_AT}><Audio src={staticFile('voice/him1.mp3')} /></Sequence>
      <Sequence from={DEV_AT}><Audio src={staticFile('voice/dev1.mp3')} /></Sequence>
      <svg viewBox="0 0 1920 1080">
        <rect x={0} y={700} width={1920} height={380} fill="#d8ccb8" />
        <Puppet skin={dev} rig={d.rig} face={d.face} light={daylight} sway={d.sway} bounce={d.bounce} />
        <Puppet skin={him} rig={h.rig} face={h.face} light={daylight} sway={h.sway} bounce={h.bounce} />
      </svg>
    </AbsoluteFill>
  );
};
