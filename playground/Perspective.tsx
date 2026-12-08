// "Perspective": the scene camera. Kai walks from far back straight at the camera and grows as he comes; Mira walks
// across near the camera and Leela the other way further back. One stage, true heights, painted back to front.

import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Puppet} from './Puppet';
import {kai} from '../characters/kai';
import {mira} from '../characters/mira';
import {leela} from '../characters/leela';
import {character, byDepth, depthOf} from '../src/motion/timeline';
import {camera} from '../src/scene/camera';
import {daylight} from '../src/scene/light';

export const PERSPECTIVE_FRAMES = 480;

const stage = camera({horizon: 380, height: 1.6, focal: 1300});

const kaiT = character(kai, {facing: 0, seed: 3, place: stage.at(kai, [0.4, 24])});
const miraT = character(mira, {facing: 90, seed: 2, place: stage.at(mira, [-7, 6])});
const leelaT = character(leela, {facing: -90, seed: 1, place: stage.at(leela, [8, 13])});

kaiT.at(0).walk({speed: 'brisk', to: [0.4, 3.5]}).look('camera', {head: 0.5}).face('happy', {dur: 20});
// Mira crosses near the camera, then walks back at a second depth.
miraT.at(40).walk({speed: 0.9, to: [7, 6]}).walk({to: [-6, 12]});
leelaT.at(20).walk({speed: 0.85, to: [-8, 13]}).at(150).look(kaiT.head());

const people = [{skin: kai, t: kaiT}, {skin: mira, t: miraT}, {skin: leela, t: leelaT}];

const Tree: React.FC<{X: number; Z: number}> = ({X, Z}) => {
  const b = stage.project([X, 0, Z]), k = b.k;
  return (
    <g>
      <rect x={b.x - 0.12 * k} y={b.y - 2.4 * k} width={0.24 * k} height={2.4 * k} fill="#7a5a3c" />
      <circle cx={b.x} cy={b.y - 3.2 * k} r={1.5 * k} fill="#6e9e5a" />
    </g>
  );
};

export const Perspective: React.FC = () => {
  const f = useCurrentFrame();
  const frames = people.map((p) => ({...p, fr: p.t.frame(f)}));
  // The path: ground between Z = 2.5 and 60, 3 m wide, narrowing to the horizon.
  const a = stage.project([-1.5, 0, 2.5]), b = stage.project([1.5, 0, 2.5]), c = stage.project([-1.5, 0, 90]), d = stage.project([1.5, 0, 90]);
  const trees = [[-5, 40], [6, 30], [-9, 22], [10, 20], [-6, 55], [5, 60], [-11, 9], [12, 8]];
  return (
    <AbsoluteFill style={{background: '#cfe3ec'}}>
      <svg viewBox="0 0 1920 1080">
        <rect x={0} y={stage.horizon} width={1920} height={1080 - stage.horizon} fill="#a9c98b" />
        <polygon points={`${a.x - 400},1080 ${b.x + 400},1080 ${d.x},${d.y} ${c.x},${c.y}`} fill="#c9b892" />
        {trees.sort((p, q) => q[1] - p[1]).map(([X, Z]) => <Tree key={`${X}${Z}`} X={X} Z={Z} />)}
        {byDepth(frames.map((x) => ({...x, depth: depthOf(x.fr)}))).map((x) => (
          <Puppet key={x.skin.name ?? x.skin.height} skin={x.skin} rig={x.fr.rig} face={x.fr.face} light={daylight} sway={x.fr.sway} bounce={x.fr.bounce} />
        ))}
      </svg>
    </AbsoluteFill>
  );
};
