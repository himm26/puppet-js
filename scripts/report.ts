// Numbers report for a scene in playground/checkScenes.ts.
// usage: scripts/report.sh <scene> [from] [to] [threshold] [--full | --all | --fresh]
//   default: one line when clean, else one fact per line worst first (at most 10; --all for every fact). Exit 1 when not clean.
//   after the first run, only what changed since the last run of the scene (snapshot in .check/last/, not committed; --fresh ignores it).
//   a scene that throws prints one ERROR line and exits 2 (1 means facts). --frames-out=<file> writes the frames with facts, comma separated.
//   --full: the long report (misses, reach points, feet, every named move, beats).
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {checkMove, formatReport, formatBeats, quietReport, quietFacts, deltaReport, factFrames, Fact} from './checkMove';
import {checkScenes} from '../playground/checkScenes';

const args = process.argv.slice(2), framesOut = args.find((a) => a.startsWith('--frames-out='))?.slice(13), full = args.includes('--full'), all = args.includes('--all'), fresh = args.includes('--fresh');
const [name, from, to, tol] = args.filter((a) => !a.startsWith('--'));
const s = checkScenes[name];
if (!s) { console.error(`no scene '${name}'. Known: ${Object.keys(checkScenes).join(', ')}`); process.exit(2); }
let r: ReturnType<typeof checkMove>, b: ReturnType<NonNullable<typeof s.beatCheck>> | undefined;
try {
  r = checkMove(s.build, {from: from ? +from : s.from, to: to ? +to : s.to, tol: tol ? +tol : undefined});
  b = s.beatCheck?.();
} catch (e) { console.error(`ERROR: scene '${name}' threw: ${e instanceof Error ? e.message : e}`); process.exit(2); }
if (framesOut) writeFileSync(framesOut, [...(s.beats ? ['beats'] : []), ...factFrames(quietFacts(r, b))].join(','));
const q = quietReport(r, b, all);
if (full) {
  console.log(`scene ${name}: ${formatReport(r)}`);
  if (b) console.log(formatBeats(b));
} else {
  // The snapshot only changes what is printed, never the exit code.
  const file = `.check/last/${name}.json`;
  let last: Fact[] | undefined;
  try { if (!fresh) last = JSON.parse(readFileSync(file, 'utf8')); } catch { /* first run */ }
  console.log(deltaReport(r, b, last, all));
  try { mkdirSync('.check/last', {recursive: true}); writeFileSync(file, JSON.stringify(quietFacts(r, b))); } catch { /* read-only: no snapshot */ }
}
process.exit(q.clean ? 0 : 1);
