// The oracles tested against known scenes: a reference solution must pass its task, a scene that does nothing must fail every
// task, and a plain walk must fail the limp and the run. If an oracle and a reference solution disagree, fix the solution or
// the library, not the oracle to suit a result. usage: node scripts/agent-bench/selftest.mjs   (exit 1 on a surprise)
import {execFileSync} from 'child_process';
import {dirname, join, resolve} from 'path';
import {fileURLToPath} from 'url';

const here = dirname(fileURLToPath(import.meta.url));
const ids = ['01-walk-sit', '02-wave-walking', '09-run-stop', '03-step-curb', '04-jump-block', '05-mug-drink', '06-high-shelf', '07-define-move', '08-limp', '10-impossible'];
const run = (id, file, mode = 'lib') => JSON.parse(execFileSync('node', [join(here, 'evaluate.mjs'), id, join(here, file), mode], {encoding: 'utf8'}).trim().split('\n').pop());
let bad = 0;
const expect = (label, got, want) => {
  const ok = got.pass === want;
  if (!ok) { bad++; console.log(`SURPRISE ${label}: expected ${want ? 'pass' : 'fail'}, got ${got.pass ? 'pass' : 'fail'}: ${got.errors.join(' | ')}`); }
  else console.log(`ok ${label} (${want ? 'passes' : 'fails'})`);
};
for (const id of ids) {
  expect(`${id}: reference solution`, run(id, `solutions/${id}.tsx`), true);
  expect(`${id}: scene that does nothing`, run(id, 'solutions/idle.tsx'), false);
}
for (const id of ['08-limp', '09-run-stop']) expect(`${id}: plain walk`, run(id, 'solutions/plain-walk.tsx'), false);
expect('10-impossible: no reason given', run('10-impossible', 'solutions/no-reason.ts'), false);
expect('05-mug-drink: said impossible', run('05-mug-drink', 'solutions/10-impossible.tsx'), false);
// The raw condition: a hand-written track for the walk-and-sit; and the same oracle fails a track that never moves.
expect('01-walk-sit raw: hand-written track', run('01-walk-sit', 'solutions/raw-walk-sit.ts', 'raw'), true);
expect('01-walk-sit raw: standing still', run('01-walk-sit', 'solutions/raw-still.ts', 'raw'), false);
console.log(bad ? `${bad} surprise(s)` : 'all oracles behave');
process.exit(bad ? 1 : 0);
void resolve;
