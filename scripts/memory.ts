// Ticket 05c: the per-place springs cache (c.out and friends in timeline.ts smoothed()) must not grow with the
// number of frames asked. 5 characters, 8000 frames in order, then random access; heap (after GC) is compared at
// frame 2000 and at frame 8000 and again after the random pass.
//   run: scripts/memory.sh   (needs --expose-gc, the .sh passes it)
import {character, Character} from '../src/motion/timeline';
import {kai} from '../characters/kai';
import {mira} from '../characters/mira';
import {leela} from '../characters/leela';
import {dev} from '../characters/dev';
import {him} from '../characters/him';
import {frameDiff} from './frameEq';

const gc = (globalThis as unknown as {gc?: () => void}).gc;
if (!gc) { console.log('run with node --expose-gc (scripts/memory.sh)'); process.exit(2); }
const heapMB = () => { gc!(); gc!(); return process.memoryUsage().heapUsed / 1048576; };

const skins = [kai, mira, leela, dev, him];
const chars: Character[] = skins.map((s, i) =>
  character(s, {facing: 30 + 10 * i, place: {x: 300 + 200 * i, y: 900, scale: 60}}).at(0).walk({steps: 12}).at(400).stand().at(600).wave('R').at(900).mood('tired'));
const N = 8000, MARGIN_MB = 10; // flat = heap at 8000 within 10 MB of heap at 2000
const sample: number[] = [0, 7, 100, 450, 1234, 4999];
const early = chars.map((c) => sample.map((f) => c.frame(f)));

const base = heapMB();
const heap: Record<number, number> = {};
for (let f = 0; f <= N; f++) {
  for (const c of chars) c.frame(f);
  if (f === 2000 || f === 4000 || f === N) heap[f] = heapMB();
}
// random access (seeded, so every run asks the same frames)
let s = 12345;
const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
for (let i = 0; i < 250; i++) chars[i % 5].frame(Math.floor(rnd() * N));
const afterRandom = heapMB();

let bad = 0;
const report = (name: string, ok: boolean, detail: string) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); };
console.log(`heap MB: start ${base.toFixed(1)}, @2000 ${heap[2000].toFixed(1)}, @4000 ${heap[4000].toFixed(1)}, @${N} ${heap[N].toFixed(1)}, after random ${afterRandom.toFixed(1)}`);
report('in order: heap flat from 2000 to 8000', heap[N] - heap[2000] <= MARGIN_MB, `grew ${(heap[N] - heap[2000]).toFixed(1)} MB (margin ${MARGIN_MB})`);
report('random access: heap flat after', afterRandom - heap[N] <= 2 * MARGIN_MB, `grew ${(afterRandom - heap[N]).toFixed(1)} MB (margin ${2 * MARGIN_MB}: 250 rewinds leave caches warm)`);
// Values must not move because of the bound: early frames read again after 8000 equal what was read at the start.
let moved: string | null = null;
chars.forEach((c, i) => sample.forEach((f, j) => { moved ??= frameDiff(c.frame(f), early[i][j]); }));
report('frame(f) after 8000 frames equals frame(f) read at the start', moved === null, moved ?? 'identical');

if (bad) { console.log(`memory: ${bad} checks failed`); process.exit(1); }
console.log('memory: ok');
