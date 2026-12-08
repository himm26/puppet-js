// Ticket 06b: a wave or a drink straight after a far reach must not pop. Follow rides the arm's output; when a new act
// blends from the reach (blendFrom / underAt) the body's help could be dropped in one frame. Frame by frame, the pelvis,
// chest (spine) and root height must not jump between consecutive frames by more than the limits below.
//   run: scripts/followBlendTest.sh   (in scripts/check.sh, passing since the 06b fix)
import {character} from '../src/motion/timeline';
import {kai} from '../characters/kai';
import {things} from '../playground/reachExamples';

const place = {x: 600, y: 900, scale: 60}, U = 60;
const mk = () => character(kai, {facing: 90, place}).things(things).at(0);
const sh = mk().frame(0).rig.s.shoulderR;
const to = (fwd: number, up: number): [number, number] => [sh[0] + fwd * U, sh[1] - up * U];
// Limits per frame (30 fps): a deliberate lean moves a few degrees a frame; a pop is a step well beyond that.
const LIM = {pelvis: 3, chest: 3, root: 0.04};
const T = 40; // the reach has arrived (its own approach is over by about frame 20); the next act begins here
const scenes: [string, () => ReturnType<typeof mk>][] = [
  ['floor then wave', () => mk().reach('R', to(0.7, -3), {look: false}).at(T).wave('R')],
  ['far forward then wave', () => mk().reach('R', to(2.1, 0), {look: false}).at(T).wave('R')],
  ['far forward then drink', () => mk().reach('R', to(2.1, 0), {look: false}).at(T).drink('R', 'cup')],
  ['floor then rest', () => mk().reach('R', to(0.7, -3), {look: false}).at(T).rest('R')],
];
let bad = 0;
for (const [name, build] of scenes) {
  const c = build();
  let prev = c.frame(0).pose, worst = {pelvis: 0, chest: 0, root: 0, at: 0};
  for (let f = 1; f <= 140; f++) {
    if (f < T - 1) { prev = c.frame(f).pose; continue; } // only the change of act, not the reach's own approach
    const p = c.frame(f).pose;
    const d = {pelvis: Math.abs(p.pelvis - prev.pelvis), chest: Math.abs(p.chest - prev.chest), root: Math.hypot(p.root[0] - prev.root[0], p.root[1] - prev.root[1])};
    for (const k of ['pelvis', 'chest', 'root'] as const) if (d[k] > worst[k]) { worst[k] = d[k]; if (d[k] > LIM[k]) worst.at = f; }
    prev = p;
  }
  const r = (n: number) => +n.toFixed(3);
  console.log(`${name}: biggest frame-to-frame jump pelvis ${r(worst.pelvis)} (limit ${LIM.pelvis}), chest ${r(worst.chest)} (${LIM.chest}), root ${r(worst.root)} (${LIM.root})${worst.at ? `, over at frame ${worst.at}` : ''}`);
  for (const k of ['pelvis', 'chest', 'root'] as const) if (worst[k] > LIM[k]) { bad++; console.log(`FAIL ${name}: ${k} jumps ${r(worst[k])} in one frame, limit ${LIM[k]}`); }
}
if (bad) { console.log(`${bad} follow-blend checks failed`); process.exit(1); }
console.log('follow across a blend: ok');
