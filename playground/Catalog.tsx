// Catalogue sheets: every hair style, brow style, eye shape and posture side by side, so a style is picked by eye
// and a new entry is checked at a glance. One composition per catalogue (Hairstyles, Brows, Eyes, Postures).

import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Bust, Label} from './HeadSheet';
import {Character} from '../src/draw/Character';
import {solve} from '../src/body/skeleton';
import {stand} from '../src/body/pose';
import {applyPosture, placeScale, makeBody, makePosture} from '../src/body/build';
import {makeHead} from '../src/head/makeHead';
import {HAIR, HairStyle} from '../src/head/hair/styles';
import {BROWS, BrowType} from '../src/head/brows';
import {EYES, EyeType} from '../src/head/eyes';
import {POSTURES, PostureName} from '../src/body/postures';
import {dev} from '../characters';
import {devSpec} from '../characters/dev/body';
import {HeadSpec} from '../src/head/makeHead';
import {Skin} from '../src/types';
import {MOUTHS} from '../src/head/mouths';
import {neutral} from '../src/head/expressions';
import {him} from '../characters';
import * as cast from '../characters';

const bg = '#f3eee6';
/** One plain adult head (no beard) with a style on top; mid-brown hair so the shapes read (black hides a bun). */
const brown = {hair: '#6e4a33', hairShade: '#4b3022', hairShine: '#a07a5c', brow: '#4b3022', beard: '#4b3022'};
const withHead = (spec: HeadSpec): Skin => ({...dev, palette: {...dev.palette, ...brown}, head: makeHead({age: 27, shape: -0.6, hair: 'short', ...spec})});

const Grid: React.FC<{names: string[]; skin: (n: string) => Skin; s: number; rows: {yaw: number; y: number}[]; w: number}> = ({names, skin, s, rows, w}) => {
  const step = w / names.length;
  return (
    <>
      {rows.map(({yaw, y}) => names.map((n, i) => <Bust key={n + yaw} skin={skin(n)} x={step * (i + 0.5)} y={y} s={s} yaw={yaw} pitch={4} />))}
      {names.map((n, i) => <Label key={n} x={step * (i + 0.5)} y={rows[rows.length - 1].y + s * 2.85} size={30}>{n}</Label>)}
    </>
  );
};

export const Hairstyles: React.FC = () => (
  <AbsoluteFill style={{background: bg}}>
    <svg viewBox="0 0 2400 900">
      <Grid names={Object.keys(HAIR)} skin={(n) => withHead({hair: n as HairStyle})} s={88} w={2400} rows={[{yaw: 20, y: 210}, {yaw: 150, y: 640}]} />
    </svg>
  </AbsoluteFill>
);

export const Brows: React.FC = () => (
  <AbsoluteFill style={{background: bg}}>
    <svg viewBox="0 0 2400 600">
      <Grid names={Object.keys(BROWS)} skin={(n) => withHead({hair: 'side-part', brows: n as BrowType})} s={84} w={2400} rows={[{yaw: 10, y: 230}]} />
    </svg>
  </AbsoluteFill>
);

export const Eyes: React.FC = () => (
  <AbsoluteFill style={{background: bg}}>
    <svg viewBox="0 0 2400 600">
      <Grid names={Object.keys(EYES)} skin={(n) => withHead({hair: 'side-part', eyes: n as EyeType})} s={120} w={2400} rows={[{yaw: 10, y: 230}]} />
    </svg>
  </AbsoluteFill>
);

/** The talking mouth shapes on Him, front and three-quarter. */
export const Mouths: React.FC = () => {
  const names = Object.keys(MOUTHS) as (keyof typeof MOUTHS)[], step = 2400 / names.length;
  return (
    <AbsoluteFill style={{background: bg}}>
      <svg viewBox="0 0 2400 900">
        {names.map((n, i) => (
          <g key={n}>
            <Bust skin={him} x={step * (i + 0.5)} y={180} s={110} yaw={0} face={{...neutral, ...MOUTHS[n]}} shoulders={false} />
            <Bust skin={him} x={step * (i + 0.5)} y={560} s={110} yaw={35} face={{...neutral, ...MOUTHS[n]}} shoulders={false} />
            <Label x={step * (i + 0.5)} y={860} size={34}>{n}</Label>
          </g>
        ))}
      </svg>
    </AbsoluteFill>
  );
};

/** Dev in each posture, from the side (where posture shows most) and at three-quarter. */
export const Postures: React.FC = () => {
  const names = Object.keys(POSTURES) as PostureName[], step = 2400 / names.length;
  return (
    <AbsoluteFill style={{background: bg}}>
      <svg viewBox="0 0 2400 1720">
        {names.map((n, i) => {
          const spec = {...devSpec, posture: n}, skin: Skin = {...dev, body: makeBody(spec), posture: makePosture(spec)};
          const fig = (facing: number, y: number) => (
            <Character skin={skin} rig={solve(skin.body, applyPosture(stand({facing}), skin.posture), {x: step * (i + 0.5), y, scale: placeScale(skin, 380)})} />
          );
          return (
            <g key={n}>
              {fig(90, 800)}
              {fig(25, 1600)}
              <Label x={step * (i + 0.5)} y={1680} size={30}>{n}</Label>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

/** One character from eight angles with the arms raised out to the sides, to judge the body shape (prop: who). */
export const BodyTurn: React.FC<{who?: string}> = ({who = 'dev'}) => {
  const skin = (cast as Record<string, Skin>)[who];
  const arms = {up: 0, bend: 6, out: 85};
  const angles: [number, string][] = [[0, 'front'], [45, '¾ front'], [90, 'side'], [135, '¾ back'],
    [180, 'back'], [-135, '¾ back'], [-90, 'side'], [-45, '¾ front']];
  return (
    <AbsoluteFill style={{background: bg}}>
      <svg viewBox="0 0 2400 1720">
        {angles.map(([f, n], i) => {
          const x = 300 + (i % 4) * 600, y = 790 + Math.floor(i / 4) * 840;
          const pose = applyPosture(stand({facing: f, armL: arms, armR: arms}), skin.posture);
          return (
            <g key={f}>
              <Character skin={skin} rig={solve(skin.body, pose, {x, y, scale: placeScale(skin, 330)})} />
              <Label x={x} y={y + 50} size={30}>{`${n} ${f}°`}</Label>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
