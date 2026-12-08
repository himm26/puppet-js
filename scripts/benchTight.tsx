// Frame cost you can compare run to run: the same work as bench.tsx, repeated in one process, reported as the
// minimum CPU time over the passes (the least disturbed one) with the spread so a noisy machine says so.
// usage: scripts/bench.sh [passes]     (default 11; "noisy" when the median is over 15% above the minimum)

import React from 'react';
import os from 'os';
import {renderToStaticMarkup} from 'react-dom/server';
import {character} from '../src/motion/timeline';
import {Character} from '../src/draw/Character';
import {Skin} from '../src/types';
import * as skins from '../characters';

const cast = Object.values(skins) as Skin[], N = 300, PASSES = Number(process.argv[2] ?? 11);
const cpu = (fn: () => void) => { const a = process.cpuUsage(); fn(); const b = process.cpuUsage(a); return (b.user + b.system) / 1000; };

const walkRun = () => cast.map((s, i) => character(s, {facing: 90, place: {x: 200 + i * 300, y: 900, scale: 60}, seed: i}).at(0).walk({steps: 8}).run({steps: 8}));
// A reach that needs Follow (a far point at shoulder height, then the floor), for the motion that walking and running leave out.
const reaches = () => cast.map((s, i) => {
  const place = {x: 200 + i * 300, y: 900, scale: 60}, c = character(s, {facing: 90, place}).at(0), sh = c.frame(0).rig.s.shoulderR;
  return c.at(10).reach('R', [sh[0] + 2.0 * 60, sh[1]], {look: false}).at(120).reach('R', [sh[0] + 0.5 * 60, sh[1] + 3 * 60], {look: false});
});

const stat = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return {min: s[0], med: s[Math.floor(s.length / 2)]}; };
const motionOf = (mk: () => ReturnType<typeof walkRun>) => stat(Array.from({length: PASSES}, () => { const sc = mk(); return cpu(() => { for (let f = 0; f < N; f++) for (const x of sc) x.frame(f); }); }));
const drawOf = () => {
  const sc = walkRun(), frames = Array.from({length: N / 10}, (_, j) => sc.map((x) => x.frame(j * 10)));
  return stat(Array.from({length: PASSES}, () => cpu(() => {
    for (const row of frames) for (let i = 0; i < cast.length; i++) {
      const fr = row[i];
      renderToStaticMarkup(<svg><Character skin={cast[i]} rig={fr.rig} face={fr.face} hairSway={fr.sway} bounce={fr.bounce} /></svg>);
    }
  })));
};

const row = (name: string, r: {min: number; med: number}, n: number) => {
  const spread = (r.med / r.min - 1) * 100;
  console.log(`${name.padEnd(22)} ${(r.min / n).toFixed(3)} ms per character-frame   (median +${spread.toFixed(0)}%${spread > 15 ? ', noisy' : ''})`);
  return spread;
};
console.log(`${cast.length} characters, ${N} frames, ${PASSES} passes, cpu time; load ${os.loadavg()[0].toFixed(1)} on ${os.cpus().length} cores`);
const spreads = [
  row('motion walk and run', motionOf(walkRun), N * cast.length),
  row('motion far reaches', motionOf(reaches as never), N * cast.length),
  row('drawing', drawOf(), (N / 10) * cast.length),
];
if (spreads.some((s) => s > 15)) console.log('noisy: the machine is busy; do not compare these numbers');
