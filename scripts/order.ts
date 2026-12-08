// Ticket 05d: a frame is a pure function of its number. Every scene is read in order, backwards, in a seeded random
// order, each frame twice in a row, and from a freshly built character; all must equal the in-order reference
// (whole Frame: rig, pose, face, contacts, sway, bounce ...) within 1e-9.
//   run: scripts/order.sh   (also run by scripts/check.sh)
import {character, Character} from '../src/motion/timeline';
import {kai} from '../characters/kai';
import {mira} from '../characters/mira';
import {leela} from '../characters/leela';
import {frameDiff} from './frameEq';

const at = (skin = kai, x = 600) => character(skin, {facing: 30, place: {x, y: 900, scale: 60}}).at(0);
const pair = () => { const a = at(kai, 600), b = character(mira, {facing: -90, place: {x: 1100, y: 900, scale: 60}}).at(0); a.give('R', 'cup', b, {at: 40}); return a; };
const pairTaker = () => { const a = at(kai, 600), b = character(mira, {facing: -90, place: {x: 1100, y: 900, scale: 60}}).at(0); a.give('R', 'cup', b, {at: 40}); return b; };

const scenes: Record<string, [() => Character, number]> = {
  'walk, stand': [() => at().walk({steps: 6}).at(60).stand(), 110],
  'walk brisk turning': [() => at().walk({speed: 'brisk', facing: 80, to: [300, 0]}), 140],
  'run brake': [() => at().run({speed: 'sprint'}).at(40).stand(), 90],
  'pose on a walk': [() => at().walk({steps: 6}).at(20).pose({spine: 12}).at(30).every((p, f) => ({...p, chest: p.chest + (f - 30) / 4})), 90],
  'arm by function': [() => at().at(10).arm('R', (_u, t, _f) => ({to: [0.62 + 0.08 * Math.cos(t / 5), -0.55, -0.18 + 0.08 * Math.sin(t / 5)], space: 'chest', hand: 'grip', exact: true})), 60],
  'wave, mood, face': [() => at(mira).wave('R').at(30).mood('tired').at(50).face('happy'), 100],
  'jump': [() => at(leela).stand().at(10).jump({height: 1}), 70],
  'hand-over, giver': [pair, 80],
  'hand-over, taker': [pairTaker, 80],
};

// A small seeded generator so the "random" order is the same every run.
const shuffled = (a: number[], seed: number) => { const r = [...a]; let s = seed; for (let i = r.length - 1; i > 0; i--) { s = (s * 1664525 + 1013904223) >>> 0; const j = s % (i + 1); [r[i], r[j]] = [r[j], r[i]]; } return r; };

let bad = 0, n = 0;
for (const [name, [make, last]] of Object.entries(scenes)) {
  const frames = Array.from({length: last + 1}, (_, i) => i);
  const ref = frames.map((f) => make().frame(f)); // reference: a fresh character asked only for f
  const inOrder = make(); const orders: [string, number[], Character][] = [
    ['in order', frames, inOrder],
    ['backwards', [...frames].reverse(), make()],
    ['random', shuffled(frames, 7), make()],
    ['each twice', frames.flatMap((f) => [f, f]), make()],
    ['evens then odds', [...frames.filter((f) => f % 2 === 0), ...frames.filter((f) => f % 2)], make()],
  ];
  for (const [how, order, c] of orders) {
    for (const f of order) {
      n++;
      const d = frameDiff(c.frame(f), ref[f]);
      if (d) { bad++; if (bad <= 30) console.log(`FAIL ${name}, ${how}, frame ${f}: ${d}`); }
    }
  }
  // A second, fresh character after the first was fully read, in order again.
  for (const f of frames) { n++; const d = frameDiff(make().frame(f), ref[f]); if (d) { bad++; if (bad <= 30) console.log(`FAIL ${name}, fresh character, frame ${f}: ${d}`); } }
}
// A fractional frame rounds to the nearest frame (halves up) and is smoothed like it: it never throws and never draws a different pose.
for (const [name, [make]] of Object.entries(scenes)) {
  const c = make();
  for (const [x, f] of [[10.4, 10], [10.5, 11], [10.6, 11], [30.49, 30], [-0.4, 0]] as [number, number][]) {
    n++;
    let d: string | null;
    try { d = frameDiff(c.frame(x), make().frame(f)); } catch (e) { d = `threw: ${(e as Error).message.slice(0, 60)}`; }
    if (d) { bad++; if (bad <= 30) console.log(`FAIL ${name}, frame(${x}) should equal frame(${f}): ${d}`); }
  }
}
if (bad) { console.log(`order: ${bad} of ${n} checks failed`); process.exit(1); }
console.log(`order: ${n} checks ok`);
