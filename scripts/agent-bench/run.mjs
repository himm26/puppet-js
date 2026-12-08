// The agent benchmark runner (ticket 01). For each task and condition it gives a fresh Sonnet 5.5 agent the task and only what
// the condition allows, checks the scene it writes with the task's oracle, feeds the oracle's error text back (up to 3 turns in
// all), and records pass at turn 1 and by turn 3, tokens, turns and the files it opened.
//
//   a  the library: a copy of the repo (docs, src, characters, playground; no scripts, no .scratch, no CLAUDE.md), tools Read, Glob,
//      Grep, Write, Edit. The agent cannot run code, so it cannot run the oracle.
//   b  no library: an empty directory; hand-written keyframes of six joints (the reference for what the library saves).
//
// usage: scripts/agent-bench/run.sh [--discover] [--cond a,b] [--tasks 01-walk-sit,...] [--out DIR] [--parallel 4] [--label baseline]
// Output: DIR/raw/<cond>-<task>-t<N>.jsonl (the agent's full stream), DIR/results.json, DIR/<label>.md (the summary table).
import {spawn} from 'child_process';
import {cpSync, symlinkSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync} from 'fs';
import {dirname, join, resolve} from 'path';
import {fileURLToPath} from 'url';
import {tmpdir} from 'os';

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, '../..');
const discover = process.argv.includes('--discover'); // condition a only: the prompt does not name docs/for-agents.md; SKILL.md and llms.txt are in the copy
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const conds = arg('cond', 'a,b').split(','), only = arg('tasks', ''), outDir = resolve(arg('out', join(root, '.scratch/agent-interface/bench'))), par = +arg('parallel', 4), label = arg('label', 'baseline');
const MODEL = 'claude-sonnet-5-5', TURNS = 3;
mkdirSync(join(outDir, 'raw'), {recursive: true});

// The tasks come from the TypeScript sources: bundle a one-line entry that prints them as JSON.
const sandboxRoot = join(root, '.check', 'agent-bench'), sandboxes = process.env.AGENT_BENCH_SANDBOX ?? join(tmpdir(), 'puppet-agent-bench');
mkdirSync(sandboxRoot, {recursive: true});
const {build} = await import('esbuild');
const listEntry = join(sandboxRoot, 'list.ts'), listOut = join(sandboxRoot, 'list.cjs');
writeFileSync(listEntry, `import {tasks} from ${JSON.stringify(join(here, 'tasks/index.ts'))}; console.log(JSON.stringify(tasks.map(({oracle, ...t}) => t)));`);
await build({entryPoints: [listEntry], bundle: true, platform: 'node', format: 'cjs', outfile: listOut, logLevel: 'silent'});
const {execFileSync} = await import('child_process');
const tasks = JSON.parse(execFileSync('node', [listOut], {encoding: 'utf8'})).filter((t) => !only || only.split(',').includes(t.id));

// Conditions (ticket 10): a baseline (names for-agents.md); b no library; c spec only (no for-agents.md); d spec + SKILL.md + the fused
// call (Bash, scripts/); e unnamed docs, CLAUDE.md and AGENTS.md pointer; g unnamed docs, no pointer (control for e).
const LIB = ['a', 'c', 'd', 'e', 'g'];
const helpLine = (cond) => ({
  a: discover ? 'this repo is the only help you have.' : "The library's reference for agents is docs/for-agents.md; this repo is the only help you have.",
  c: "The library's quick reference is docs/spec.md; this repo is the only help you have.",
  d: 'Start with SKILL.md; this repo is the only help you have. You can run code here (Bash): SKILL.md says how to check a scene. To use scripts/scene.sh, register your build in playground/checkScenes.ts (import it from ../scene and add an entry with from: 0 and to: the last frame).',
  e: 'this repo is the only help you have.', g: 'this repo is the only help you have.',
}[cond]);
const POINTER = 'Start with docs/spec.md (the whole vocabulary, about 1,000 tokens) and SKILL.md. docs/for-agents.md is a 100 KB reference: open only the section the spec names for the call you use, never the whole file.\n';
const footerA = (t, cond) => `
Write the scene as \`scene.tsx\` in the current directory (relative imports such as './src/index' and './characters/kai'). It must \`export const build = () => <the character>\`: Kai (\`kai\` from './characters/kai') in a camera scene in metres (\`camera({horizon: 300})\`; X right, Y up, Z away from the camera; \`stage.at(kai, [x, z])\` places him), directed with this library. Do not hand-write joint positions. Time is 30 frames per second; a check looks at frames 0 to ${t.frames}. You cannot run code: a checker runs your scene and, if something is wrong, tells you, up to two more times. ${helpLine(cond)} If the library cannot do what is asked, do not fake it: write only \`export const impossible = '<one sentence: what cannot be done and why>'\` in scene.tsx, with no build. When done, reply with one line.`;
const footerB = (t) => `
There is no library. Write \`scene.ts\` in the current directory exporting \`track = (f: number) => ({hip, head, ankleL, ankleR, wristL, wristR})\`, each an [x, y, z] in metres (X right, Y up from the floor, Z away from the camera), computed by hand from the frame number f. Time is 30 frames per second; a check looks at frames 0 to ${t.frames}. Kai is a person 1.7 m tall. Standing at rest facing +x at (x, z): hip y 0.81, head y 1.56, ankles y 0.05 (z -0.09 for the right, +0.09 for the left), wrists y 0.77 (z -0.2 right, +0.25 left, x +0.1). You cannot run code: a checker runs your file and, if something is wrong, tells you, up to two more times. When done, reply with one line.`;

const prompt = (cond, t) => `${t.prompt}\n${cond === 'b' ? footerB(t) : footerA(t, cond)}`;
const sceneFile = (cond) => (cond === 'b' ? 'scene.ts' : 'scene.tsx');

const claude = (cwd, text, cond, resume, rawFile) => new Promise((done) => {
  const args = ['-p', text, '--model', MODEL, '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--output-format', 'stream-json', '--verbose',
    '--tools', cond === 'd' ? 'Read,Glob,Grep,Write,Edit,Bash' : cond === 'b' ? 'Write,Edit,Read' : 'Read,Glob,Grep,Write,Edit', '--permission-mode', 'bypassPermissions'];
  if (resume) args.push('--resume', resume);
  const p = spawn('claude', args, {cwd, stdio: ['ignore', 'pipe', 'pipe']});
  let out = '', err = '';
  const timer = setTimeout(() => p.kill('SIGKILL'), 25 * 60 * 1000);
  p.stdout.on('data', (d) => { out += d; });
  p.stderr.on('data', (d) => { err += d; });
  p.on('close', () => {
    clearTimeout(timer);
    writeFileSync(rawFile, out + (err ? `\n#stderr ${err}` : ''));
    const info = {bash: 0, session: null, in: 0, fresh: 0, out: 0, internalTurns: 0, files: [], greps: 0, error: null, cost: 0};
    for (const line of out.split('\n')) {
      let o; try { o = JSON.parse(line); } catch { continue; }
      info.session ??= o.session_id ?? null;
      if (o.type === 'assistant') for (const c of o.message?.content ?? []) if (c.type === 'tool_use') {
        if (c.name === 'Read') info.files.push(String(c.input?.file_path ?? '').replace(cwd + '/', '').replace(/^\/private/, ''));
        if (c.name === 'Grep' || c.name === 'Glob') info.greps++;
        if (c.name === 'Bash') info.bash++;
      }
      if (o.type === 'result') {
        const u = o.usage ?? {};
        info.fresh = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
        info.in = info.fresh + (u.cache_read_input_tokens ?? 0);
        info.out = u.output_tokens ?? 0;
        info.internalTurns = o.num_turns ?? 0;
        info.cost = o.total_cost_usd ?? 0;
        if (o.is_error || o.terminal_reason === 'api_error') info.error = String(o.result ?? o.terminal_reason).slice(0, 300);
      }
    }
    if (!info.session) info.error ??= 'no session in output: ' + (err || out).slice(0, 300);
    done(info);
  });
});

const evaluate = (cond, id, dir) => new Promise((done) => {
  const p = spawn('node', [join(here, 'evaluate.mjs'), id, join(dir, sceneFile(cond)), cond === 'b' ? 'raw' : 'lib', dir], {cwd: root});
  let out = '';
  p.stdout.on('data', (d) => { out += d; });
  p.on('close', () => { try { done(JSON.parse(out.trim().split('\n').pop())); } catch { done({pass: false, errors: ['the checker itself failed: ' + out.slice(0, 200)]}); } });
});

const sizeOf = (dir, f) => { try { return statSync(join(dir, f)).size; } catch { return 0; } };

const runOne = async (cond, t) => {
  const dir = join(sandboxes, `${cond}-${t.id}`);
  rmSync(dir, {recursive: true, force: true});
  mkdirSync(dir, {recursive: true});
  if (cond !== 'b') {
    for (const p of ['docs', 'src', 'characters', 'playground', 'README.md', 'GLOSSARY.md', 'SKILL.md', 'llms.txt', 'tsconfig.json', 'package.json', ...(cond === 'd' ? ['scripts'] : [])]) if (existsSync(join(root, p))) cpSync(join(root, p), join(dir, p), {recursive: true});
    if (cond === 'd') rmSync(join(dir, 'scripts/agent-bench'), {recursive: true, force: true}); // no oracles in the sandbox
    if (cond === 'd') symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'));
    if (cond === 'a') for (const f of ['docs/spec.md', 'SKILL.md', 'llms.txt']) rmSync(join(dir, f), {force: true}); // the baseline copy had none of the new files
    if (cond === 'c') for (const f of ['docs/for-agents.md', 'SKILL.md', 'llms.txt']) rmSync(join(dir, f), {force: true});
    if (cond === 'e') for (const f of ['CLAUDE.md', 'AGENTS.md']) writeFileSync(join(dir, f), POINTER);
  }
  const rec = {bash: 0, cond, task: t.id, title: t.title, turns: [], pass1: false, pass3: false, in: 0, fresh: 0, out: 0, internalTurns: 0, files: new Set(), docBytes: 0, cost: 0};
  let text = prompt(cond, t), session = null;
  for (let turn = 1; turn <= TURNS; turn++) {
    const info = await claude(dir, text, cond, session, join(outDir, 'raw', `${cond}-${t.id}-t${turn}.jsonl`));
    session = info.session;
    for (const k of ['in', 'fresh', 'out', 'internalTurns', 'cost', 'bash']) rec[k] += info[k];
    for (const f of info.files) rec.files.add(f);
    const res = info.error ? {pass: false, errors: ['agent run failed: ' + info.error]} : await evaluate(cond, t.id, dir);
    rec.turns.push({turn, pass: res.pass, errors: res.errors, error: info.error});
    console.log(`${cond} ${t.id} turn ${turn}: ${res.pass ? 'PASS' : 'fail'} ${res.errors.join(' | ').slice(0, 160)}`);
    if (res.pass) { rec.pass1 = turn === 1; rec.pass3 = true; break; }
    if (info.error) break;
    text = `The check on your scene found:\n${res.errors.map((e) => '- ' + e).join('\n')}\nFix ${sceneFile(cond)} and reply with one line.`;
  }
  rec.files = [...rec.files];
  rec.docBytes = rec.files.reduce((n, f) => n + sizeOf(dir, f), 0);
  rec.scene = existsSync(join(dir, sceneFile(cond))) ? readFileSync(join(dir, sceneFile(cond)), 'utf8') : null;
  return rec;
};

// A small pool: `par` runs at a time.
const jobs = [];
for (const cond of conds) for (const t of tasks) {
  if (cond === 'b' && t.impossible) continue; // by hand anything can be drawn: the library's limit does not apply
  jobs.push([cond, t]);
}
const results = [];
let next = 0;
await Promise.all(Array.from({length: par}, async () => { while (next < jobs.length) { const [c, t] = jobs[next++]; results.push(await runOne(c, t)); } }));
results.sort((x, y) => x.cond.localeCompare(y.cond) || x.task.localeCompare(y.task));
writeFileSync(join(outDir, 'results.json'), JSON.stringify(results, null, 1));

// ---- the summary table ----
const k = (n) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
const lines = [`# Agent benchmark: ${label}`, '', `Model ${MODEL}, up to ${TURNS} turns, the oracle's error text fed back. Generated by scripts/agent-bench/run.mjs; raw streams in raw/.`, ''];
for (const cond of conds) {
  const rs = results.filter((r) => r.cond === cond);
  lines.push(`## Condition ${cond}: ${{a: 'library with docs/for-agents.md (baseline copy)', b: 'hand-written keyframes, no library', c: 'spec only (docs/spec.md, no for-agents.md)', d: 'spec + SKILL.md + scene.sh (Bash)', e: 'unnamed docs, CLAUDE.md + AGENTS.md pointer', g: 'unnamed docs, no pointer (control for e)'}[cond]}`, '', '| task | pass t1 | pass by t3 | turns used | tokens read | tokens written | files opened | doc bytes | for-agents.md | spec/SKILL | bash |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const r of rs) lines.push(`| ${r.task} | ${r.pass1 ? 'yes' : 'no'} | ${r.pass3 ? 'yes' : 'no'} | ${r.turns.length} | ${k(r.in)} (${k(r.fresh)} new) | ${k(r.out)} | ${r.files.length} | ${k(r.docBytes)} | ${r.files.some((f) => /for-agents/.test(f)) ? 'yes' : 'no'} | ${r.files.filter((f) => /(^|\/)(spec\.md|SKILL\.md)$/.test(f)).length} | ${r.bash} |`);
  const n = rs.length, sum = (f) => rs.reduce((a, r) => a + f(r), 0);
  lines.push(`| **total (${n})** | **${sum((r) => +r.pass1)}/${n}** | **${sum((r) => +r.pass3)}/${n}** | ${sum((r) => r.turns.length)} | ${k(sum((r) => r.in))} (${k(sum((r) => r.fresh))} new) | ${k(sum((r) => r.out))} | ${sum((r) => r.files.length)} | ${k(sum((r) => r.docBytes))} | ${sum((r) => +r.files.some((f) => /for-agents/.test(f)))}/${n} | ${sum((r) => r.files.filter((f) => /(^|\/)(spec\.md|SKILL\.md)$/.test(f)).length)} | ${sum((r) => r.bash)} |`, '');
  const fails = rs.filter((r) => !r.pass3);
  if (fails.length) lines.push('Never passed: ' + fails.map((r) => `${r.task} (last: ${(r.turns.at(-1).errors[0] ?? '').slice(0, 140)})`).join('; '), '');
}
writeFileSync(join(outDir, `${label}.md`), lines.join('\n'));
console.log(lines.join('\n'));
