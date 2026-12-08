// Ticket 06a: both arms reaching the same far point must not double the body's help past what one arm may ask.
// Follow's stages are held to maxOf for one arm; sumFollow adds both arms' plans with no cap. Kai, standing, side view.
// Measured at the frame the hands are there, as what the body added against the same character not reaching.
//   run: scripts/followBothTest.sh   (in scripts/check.sh, passing since the 06a cap)
import {character, Character} from '../src/motion/timeline';
import {kai} from '../characters/kai';

const place = {x: 600, y: 900, scale: 60}, U = 60;
const mk = () => character(kai, {facing: 90, place}).at(0);
const sh = mk().frame(0).rig.s.shoulderR;
const to = (fwd: number, up: number): [number, number] => [sh[0] + fwd * U, sh[1] - up * U];
const FR = 60;
const rest = mk().frame(FR).pose;
const add = (c: Character) => {
  const p = c.frame(FR).pose;
  return {pelvis: p.pelvis - rest.pelvis, chest: p.chest - rest.chest, squat: rest.root[1] - p.root[1], rise: p.footL - rest.footL};
};
const one = (pt: [number, number]) => mk().reach('R', pt, {look: false});
const both = (pt: [number, number]) => mk().reach('R', pt, {look: false}).at(0).reach('L', pt, {look: false});
const scenes: [string, [number, number]][] = [['floor ahead', to(0.7, -3)], ['far forward', to(2.1, 0)], ['high shelf', to(0.9, 1.8)]];
// A body may do at most what one arm's plan may ask (maxOf): hinge 45, chest 24 (push 4 + lean 20), rise 42, squat 0.6 stand heights.
const LIM = {pelvis: 45, chest: 24, rise: 42};
let bad = 0;
const r = (n: number) => +n.toFixed(2);
for (const [name, pt] of scenes) {
  const a = add(one(pt)), b = add(both(pt));
  console.log(`${name}: one ${JSON.stringify({pelvis: r(a.pelvis), chest: r(a.chest), squat: r(a.squat), rise: r(a.rise)})} both ${JSON.stringify({pelvis: r(b.pelvis), chest: r(b.chest), squat: r(b.squat), rise: r(b.rise)})}`);
  for (const k of ['pelvis', 'chest', 'rise'] as const) if (b[k] > LIM[k] + 0.01) { bad++; console.log(`FAIL ${name}: both arms ${k} ${r(b[k])} > one arm's most ${LIM[k]}`); }
}
if (bad) { console.log(`${bad} follow-both checks failed`); process.exit(1); }
console.log('follow both arms: ok');
