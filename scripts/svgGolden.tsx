// The SVG golden: a hash of the drawn SVG text for the same scenes the speed bench uses, so a change meant to be
// "the same picture, cheaper" can prove it byte for byte, with no timing and no browser.
//   check:  scripts/svgGolden.sh           (exit 1 and name the scene if any hash differs)
//   accept: scripts/svgGolden.sh accept    (after a change that is meant to look different; say why in the commit)
// Also prints the work counts (SVG bytes and nodes per character-frame): deterministic, so a gain can be shown without timing.
// Limit: this covers the Character drawing (walk, run, far reaches) for every skin, not the whole-scene compositions
// (those stay with the pictures in check.sh).

import React from 'react';
import {createHash} from 'crypto';
import {readFileSync, writeFileSync, existsSync} from 'fs';
import {renderToStaticMarkup} from 'react-dom/server';
import {character} from '../src/motion/timeline';
import {Character} from '../src/draw/Character';
import {Skin} from '../src/types';
import * as skins from '../characters';

const FILE = 'scripts/svg.golden.json', N = 300, STEP = 10;
const names = Object.keys(skins), cast = Object.values(skins) as Skin[];
const walkRun = () => cast.map((s, i) => character(s, {facing: 90, place: {x: 200 + i * 300, y: 900, scale: 60}, seed: i}).at(0).walk({steps: 8}).run({steps: 8}));
const reaches = () => cast.map((s, i) => {
  const place = {x: 200 + i * 300, y: 900, scale: 60}, c = character(s, {facing: 90, place}).at(0), sh = c.frame(0).rig.s.shoulderR;
  return c.at(10).reach('R', [sh[0] + 2.0 * 60, sh[1]], {look: false}).at(120).reach('R', [sh[0] + 0.5 * 60, sh[1] + 3 * 60], {look: false});
});

const hashes: Record<string, string> = {}, counts: Record<string, string> = {};
const scenes: [string, () => ReturnType<typeof walkRun>][] = [['walkrun', walkRun], ['reach', reaches as never]];
for (const [scene, make] of scenes) {
  const sc = make();
  sc.forEach((x, i) => {
    const h = createHash('sha256');
    let bytes = 0, nodes = 0, n = 0;
    for (let f = 0; f < N; f += STEP) {
      const fr = x.frame(f);
      const svg = renderToStaticMarkup(<svg><Character skin={cast[i]} rig={fr.rig} face={fr.face} hairSway={fr.sway} bounce={fr.bounce} /></svg>);
      h.update(svg);
      bytes += svg.length; nodes += (svg.match(/<(path|circle|ellipse|rect|g|polygon|line)\b/g) ?? []).length; n++;
    }
    hashes[`${scene}/${names[i]}`] = h.digest('hex').slice(0, 16);
    counts[`${scene}/${names[i]}`] = `${(bytes / n / 1024).toFixed(1)} KB, ${(nodes / n).toFixed(0)} nodes per character-frame`;
  });
}

if (process.argv[2] === 'accept' || !existsSync(FILE)) {
  writeFileSync(FILE, JSON.stringify(hashes, null, 2) + '\n');
  console.log(`svg golden: saved ${Object.keys(hashes).length} scenes`);
} else {
  const old = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, string>;
  const bad = Object.keys({...old, ...hashes}).filter((k) => old[k] !== hashes[k]);
  for (const k of bad) console.log(`svg golden: ${k} CHANGED`);
  console.log(`svg golden: ${Object.keys(hashes).length - bad.length} of ${Object.keys(hashes).length} scenes identical`);
  if (bad.length) { console.log('If the change is meant to look different: scripts/svgGolden.sh accept (and say why in the commit)'); process.exitCode = 1; }
}
if (process.argv.includes('counts')) for (const k of Object.keys(counts)) console.log(`${k.padEnd(18)} ${counts[k]}`);
