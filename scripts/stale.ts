// Ticket 05a: a call made late (give) must not leave stale springs or passes behind. Read frames, mutate, read again,
// and compare with the same script built fresh and never read before the call. Only the public API and frame() are used.
//   run: scripts/stale.sh
import {character, Character} from '../src/motion/timeline';
import {kai} from '../characters/kai';
import {mira} from '../characters/mira';
import {frameDiff} from './frameEq';

const mk = () => {
  const a = character(kai, {facing: 90, place: {x: 600, y: 900, scale: 60}}).at(0);
  const b = character(mira, {facing: -90, place: {x: 1100, y: 900, scale: 60}}).at(0);
  return {a, b};
};
const FRAMES = [0, 10, 25, 39, 40, 41, 55, 70, 90];
let bad = 0, n = 0;
const compare = (name: string, got: Character, want: Character) => {
  for (const f of FRAMES) {
    n++;
    const d = frameDiff(got.frame(f), want.frame(f));
    if (d) { bad++; console.log(`FAIL ${name} frame ${f}: ${d}`); }
  }
};

// The scene a hand-over lives in: kai stands, mira waves, then kai gives the cup at 40 (the late call).
const script = (late: boolean, read: (a: Character, b: Character) => void) => {
  const {a, b} = mk();
  a.stand(); b.at(0).stand().at(20).wave('R');
  read(a, b);
  if (late) a.at(0).give('R', 'cup', b, {at: 40});
  return {a, b};
};
const readAll = (a: Character, b: Character) => { for (const f of FRAMES) { a.frame(f); b.frame(f); } };

// Reference: never read before the late call.
const ref = script(true, () => {});
// 1. Read both characters at every frame, then give late.
const r1 = script(true, readAll);
compare('late give, giver (read first)', r1.a, ref.a);
compare('late give, taker (read first)', r1.b, ref.b);
// 2. Read only the taker (the other character handed to give) before.
const r2 = script(true, (_a, b) => { for (const f of FRAMES) b.frame(f); });
compare('late give, giver (taker read first)', r2.a, ref.a);
compare('late give, taker (taker read first)', r2.b, ref.b);
// 3. Read after the late call too, then add a late arm on the giver: same as fresh with both calls.
const r3 = script(true, readAll);
readAll(r3.a, r3.b);
r3.a.at(60).arm('L', {up: 40, bend: 30});
const f3 = script(true, () => {});
f3.a.at(60).arm('L', {up: 40, bend: 30});
compare('late give then late arm, giver', r3.a, f3.a);
compare('late give then late arm, taker', r3.b, f3.b);
// 4. Sanity: the give changes something (else the test proves nothing).
const none = script(false, () => {});
let moved = false;
for (const f of FRAMES) if (frameDiff(none.a.frame(f), ref.a.frame(f))) moved = true;
n++; if (!moved) { bad++; console.log('FAIL the give changes nothing in the giver, so this test proves nothing'); }

if (bad) { console.log(`stale: ${bad} of ${n} checks failed`); process.exit(1); }
console.log(`stale: ${n} checks ok`);
