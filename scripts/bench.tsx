// Frame cost: every character walking, then running, for 300 frames. Prints ms per frame for the motion (timeline)
// and for drawing (the SVG for one frame), per character and for all of them together.

import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {character} from '../src/motion/timeline';
import {Character} from '../src/draw/Character';
import {Skin} from '../src/types';
import * as skins from '../characters';

const cast = Object.values(skins) as Skin[], N = 300;
const scripts = cast.map((s, i) => character(s, {facing: 90, place: {x: 200 + i * 300, y: 900, scale: 60}, seed: i}).at(0).walk({steps: 8}).run({steps: 8}));
const time = (fn: () => void) => { const t = performance.now(); fn(); return performance.now() - t; };

const motion = time(() => { for (let f = 0; f < N; f++) for (const sc of scripts) sc.frame(f); });
const frames = Array.from({length: N / 10}, (_, j) => scripts.map((sc) => sc.frame(j * 10)));
const draw = time(() => {
  for (const row of frames) for (let i = 0; i < cast.length; i++) {
    const fr = row[i];
    renderToStaticMarkup(<svg><Character skin={cast[i]} rig={fr.rig} face={fr.face} hairSway={fr.sway} bounce={fr.bounce} /></svg>);
  }
});
const per = (ms: number, n: number) => (ms / n).toFixed(2);
console.log(`${cast.length} characters, ${N} frames`);
console.log(`motion: ${per(motion, N * cast.length)} ms per character-frame (first pass, caches cold)`);
console.log(`drawing: ${per(draw, (N / 10) * cast.length)} ms per character-frame`);
console.log(`a frame with all ${cast.length}: ~${(motion / N + (draw / (N / 10))).toFixed(1)} ms`);
