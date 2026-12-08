// How playground scenes draw a character: the drawn character, or the bare skeleton with `debug`.

import React from 'react';
import {Skin} from '../src/types';
import {Solved} from '../src/body/skeleton';
import {Face} from '../src/head/expressions';
import {Light} from '../src/scene/light';
import {Debug} from '../src/draw/Debug';
import {Character, Held} from '../src/draw/Character';

export type {Held};

export const Puppet: React.FC<{skin: Skin; rig: Solved; face?: Face; light?: Light; held?: Held; debug?: boolean; /** Hair lag from the frame (fr.sway). */ sway?: [number, number]; /** Cloth lag from the frame (fr.bounce). */ bounce?: [number, number]}> = ({skin, rig, face, light, held, debug, sway, bounce}) =>
  debug ? (
    <Debug rig={rig} />
  ) : (
    <Character skin={skin} rig={rig} face={face} light={light} held={held} hairSway={sway} bounce={bounce} />
  );
