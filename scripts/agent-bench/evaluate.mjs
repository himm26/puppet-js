// usage: node scripts/agent-bench/evaluate.mjs <taskId> <sceneFile> <lib|raw> [sandboxRoot]
// Bundles the agent's scene with the oracle and prints one JSON line {pass, errors}. A scene in a sandbox copy of the repo is
// bundled against the real src/ (so the library under test is always this one), and never sees scripts/agent-bench.
import {build} from 'esbuild';
import {mkdirSync, readFileSync, existsSync, realpathSync} from 'fs';
import {execFileSync} from 'child_process';
import {resolve, relative, dirname, join} from 'path';
import {fileURLToPath} from 'url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const [id, sceneArg, mode, sandboxArg] = process.argv.slice(2);
const real = (p) => { try { return realpathSync(p); } catch { return resolve(p); } };
const scene = real(sceneArg), sandbox = sandboxArg ? real(sandboxArg) : root;
if (!existsSync(scene)) { console.log(JSON.stringify({pass: false, errors: [`no scene file at ${relative(process.cwd(), scene)}`]})); process.exit(0); }

const dir = join(root, '.check', 'agent-bench');
mkdirSync(dir, {recursive: true});
const entry = join(dir, `entry-${process.pid}.ts`), out = join(dir, `out-${process.pid}.cjs`);
const {writeFileSync, rmSync} = await import('fs');
writeFileSync(entry, `
import * as scene from ${JSON.stringify(scene)};
import {tasks} from ${JSON.stringify(join(root, 'scripts/agent-bench/tasks/index.ts'))};
import {evaluate} from ${JSON.stringify(join(root, 'scripts/agent-bench/evaluate.ts'))};
const task = tasks.find((t) => t.id === ${JSON.stringify(id)});
if (!task) throw new Error('no task ' + ${JSON.stringify(id)});
console.log('@@RESULT ' + JSON.stringify(evaluate(task, scene as any, ${JSON.stringify(mode)} as any, ${JSON.stringify(readFileSync(scene, 'utf8'))})));
`);

// The sandbox's own src, characters and playground are copies: use the real ones, so there is one library in the bundle.
const remap = {
  name: 'remap',
  setup(b) {
    b.onResolve({filter: /.*/}, async (a) => {
      if (a.pluginData?.skip || a.kind === 'entry-point') return;
      const r = await b.resolve(a.path, {resolveDir: a.resolveDir, kind: a.kind, pluginData: {skip: true}});
      if (r.errors.length || sandbox === root || !r.path.startsWith(sandbox + '/') || r.path === scene) return r;
      const rel = relative(sandbox, r.path);
      if (/^(src|characters|playground)\//.test(rel) && existsSync(join(root, rel))) return {path: join(root, rel)};
      return r;
    });
  },
};
try {
  const res = await build({entryPoints: [entry], bundle: true, platform: 'node', format: 'cjs', outfile: out, logLevel: 'silent', nodePaths: [join(root, 'node_modules')],
    define: {'process.env.NODE_ENV': '"production"'}, plugins: [remap], absWorkingDir: root}).then(() => null, (e) => e);
  if (res) { console.log(JSON.stringify({pass: false, errors: ['the scene does not compile: ' + String(res.errors?.[0]?.text ?? res.message).slice(0, 600) + (res.errors?.[0]?.location ? ` (${res.errors[0].location.file}:${res.errors[0].location.line})` : '')]})); process.exit(0); }
  let text = '';
  try { text = execFileSync('node', [out], {encoding: 'utf8', cwd: root, stdio: ['ignore', 'pipe', 'pipe']}); }
  catch (e) { console.log(JSON.stringify({pass: false, errors: ['the scene failed to load: ' + String(e.stderr || e.message).split('\n').filter((l) => l.trim()).slice(0, 4).join(' | ').slice(0, 600)]})); process.exit(0); }
  const line = text.split('\n').find((l) => l.startsWith('@@RESULT '));
  console.log(line ? line.slice(9) : JSON.stringify({pass: false, errors: ['the scene printed no result']}));
} finally { rmSync(entry, {force: true}); rmSync(out, {force: true}); }
