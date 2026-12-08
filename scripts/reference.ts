// Generates docs/for-agents.md from the control list, the shipped move list, the doc comments of the built-in moves and
// the real example files (so nothing here can drift from the code). Only the conventions, the notes on how things fit
// together and the known limits are written by hand, below.
//   write:  scripts/reference.sh          (rewrites docs/for-agents.md)
//   check:  scripts/reference.sh check    (exit 1 if the committed file differs or leaves out a control, move or method)

import {readFileSync, writeFileSync} from 'fs';
import ts from 'typescript';
import {listControls} from '../src/motion/controls';
import {moveList} from '../src/moves';
import {listBeats, ValueInfo} from '../src/motion/beats';
import {character, camera, ground, block, ramp, stairs} from '../src/index';
import {standHeight} from '../src/body/skeleton';
import {REACH_LEGS, UP_HIPS, JUMP_CLEAR, JUMP_SIDE, HANDS_DOWN, FULL_DROP, dropShare, jumpTimes} from '../src/motion/actions/jump';
import {REACH as STEP_REACH} from '../src/motion/actions/step';
import {kai} from '../characters/kai';
import {ledgeBoxCurb, flatLedgeDrop, otherShapes} from '../playground/groundExamples';
import {stage, things, shelfBoxTable, writeSeated, unlockDoor, aimedHands} from '../playground/reachExamples';
import {walkAndWave, jumpAcross, holdAndLook} from '../playground/specExamples';
import {llmsTxt, brokenLinks} from './onboarding';
import {checkScenes} from '../playground/checkScenes';
import {checkMove, formatReport, AIM_TOL} from './checkMove';
import {EASY, maxOf, STEADY_TWIST} from '../src/motion/actions/follow';

const OUT = 'docs/for-agents.md';
const SPEC_OUT = 'docs/spec.md';
const SPEC_CAP = 1200; // tokens (estimated, see specTokens); the generator fails above this so the spec cannot creep
const read = (p: string) => readFileSync(p, 'utf8');

// ---- Built-in moves: the public, documented methods of the Character class, read from its source ----
type Method = {name: string; params: string; doc: string};
const methods = (): Method[] => {
  const src = ts.createSourceFile('timeline.ts', read('src/motion/timeline.ts'), ts.ScriptTarget.Latest, true);
  const out: Method[] = [];
  src.forEachChild((n) => {
    if (!ts.isClassDeclaration(n) || n.name?.text !== 'Character') return;
    for (const m of n.members) {
      if (!ts.isMethodDeclaration(m) && !ts.isGetAccessor(m)) continue;
      if (ts.getCombinedModifierFlags(m) & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected)) continue;
      const docs = (m as unknown as {jsDoc?: ts.JSDoc[]}).jsDoc, doc = docs?.[docs.length - 1];
      if (!doc || !m.name || !ts.isIdentifier(m.name)) continue;
      const text = ts.getTextOfJSDocComment(doc.comment) ?? '';
      const params = ts.isMethodDeclaration(m) ? m.parameters.map((p) => p.getText(src).replace(/\s+/g, ' ')).join(', ') : '';
      out.push({name: m.name.text + (ts.isGetAccessor(m) ? ' (getter)' : ''), params: (m.typeParameters ? `<${m.typeParameters.map((t) => t.getText(src)).join(', ')}>` : '') + `(${params})`, doc: text.replace(/\s*\n\s*/g, ' ').trim()});
    }
  });
  return out;
};

// ---- Recipes: the source of a defineMove in a real file, with its doc comment ----
const recipe = (file: string, name: string): string => {
  const text = read(file), src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  for (const st of src.statements) {
    const hit = (ts.isVariableStatement(st) && st.declarationList.declarations.some((d) => d.name.getText(src) === name)) || (ts.isTypeAliasDeclaration(st) && st.name.text === name);
    if (hit) return text.slice(st.getFullStart(), st.end).trim();
  }
  throw new Error(`reference: ${name} not found in ${file}`);
};

const controlSection = () => listControls().map((c) => [
  `### ${c.name}`, '',
  c.info.description, '',
  `- Drives: ${c.part}. Channel: ${c.channel}${c.sided ? ' (one per side)' : ''}.`,
  `- Underneath (when nothing sets it): ${c.underneath}.`,
  `- Blend: ${c.blend}.`,
  `- Units: ${c.info.units}.`,
  `- Range: ${c.info.range}. Out-of-range values throw.`,
  `- Zero: ${c.info.zero}.`,
  `- Extremes: ${c.info.extremes}.`,
  `- Example: \`${c.info.example}\``, '',
].join('\n')).join('\n');

// ---- Beats: the beat list, per move: the beats in order, each value once, then the built-in values ----
const cell = (s: string) => s.replace(/\|/g, '\\|');
const rangeOf = (v: ValueInfo) => (typeof v.range[0] === 'string' ? (v.range as readonly string[]).map((n) => `'${n}'`).join(' or ') : `${v.range[0]}..${v.range[1]}`);
const exampleOf = (v: ValueInfo) => (typeof v.example === 'string' ? `'${v.example}'` : JSON.stringify(v.example));
const table = (head: string[], rows: string[][]) => [`| ${head.join(' | ')} |`, `|${head.map(() => ' --- ').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');

const beatSection = () => listBeats().map((m) => {
  const calls = m.calls.map((c) => `\`${c}\``).join(' and ');
  const out = [`### ${calls}`, '', `Options: ${m.options.map((o) => `\`${o}\``).join(', ')}, and the beats:`, ''];
  const seen = new Set<unknown>(), entries = Object.entries(m.beats);
  entries.forEach(([name, b], i) => out.push(`${i + 1}. \`${name}\`: ${b.description} Length: ${b.length}.`));
  out.push('');
  // Values, each once (beats that share a value share its row); then the built-in values of each beat.
  const rows: string[][] = [];
  for (const [name, b] of entries) for (const [path, v] of Object.entries(b.values)) {
    if (seen.has(v)) continue;
    seen.add(v);
    const takers = entries.filter(([, x]) => x.values[path] === v).map(([n]) => n);
    rows.push([`\`${path}\``, v.description + (v.sided ? ' One number, or `{L, R}`.' : ''), v.units, rangeOf(v), `\`${exampleOf(v)}\``, takers.length === entries.length ? 'all' : takers.join(', ')]);
    void name;
  }
  out.push('Values (set under the beat\'s name, in the units here):', '', table(['value', 'what it does', 'units', 'range', 'example', 'beats'], rows), '');
  // Beats that share values (jump's five, walk's start and stop) share one table of built-in values.
  const groups = new Map<unknown, typeof entries>();
  for (const e of entries) { const k = Object.values(e[1].values)[0]; groups.set(k, [...(groups.get(k) ?? []), e]); }
  for (const g of groups.values()) {
    const cols = g.flatMap(([, b]) => b.columns.map((c) => ({b, c}))), paths = [...new Set(g.flatMap(([, b]) => Object.keys(b.values)))];
    out.push(`Built-in values, ${g.map(([n]) => n).join(', ')}:`, '',
      table(['value', ...cols.map((c) => c.c)], paths.map((p) => [`\`${p}\``, ...cols.map((c) => (c.b.values[p] ? c.b.builtIn(p, c.c) : '-'))])), '');
  }
  return out.join('\n');
}).join('\n');

// ---- Ground: the numbers for kai and every error, taken from the code (so the text cannot drift from it) ----
const groundSection = () => {
  const fence = (code: string) => '```ts\n' + code + '\n```';
  const b = kai.body, mph = camera({horizon: 300}).at(kai, [0, 3]).cam!.mph, r2 = (v: number) => +v.toFixed(2);
  const knee = b.ankle + b.shin, hip = standHeight(b), legs = b.thigh + b.shin;
  // The examples must run: every frame of each, so a stale example fails the generator (and so the check script).
  for (const mk of [ledgeBoxCurb, flatLedgeDrop]) { const c = mk(); for (let f = 0; f < 420; f += 2) c.frame(f); }
  otherShapes().ground.heightAt(5.5, 3);
  const err = (fn: () => unknown): string => { try { fn(); } catch (e) { return (e as Error).message; } throw new Error('reference: an example error did not throw: ' + fn.toString()); };
  const sc = camera({horizon: 300, ground: [block({x: 2.2, w: 2, h: 0.4}), block({x: 6, w: 2, h: 1.2}), ramp({x: 9, w: 3, from: 0, to: 0.6}), stairs({x: 13, w: 1.2, steps: 4, rise: 0.17, run: 0.28})]});
  const at = (x: number, facing = 90) => character(kai, {facing, place: sc.at(kai, [x, 3])});
  const flatG = ground([block({x: 500, w: 300, h: 40})]);
  const errors: [string, string][] = [
    ['A shape with a bad value', err(() => block({x: 0, w: -1, h: 1}))],
    ['A shape with an unknown option', err(() => block({x: 0, w: 1, hh: 1} as never))],
    ['Stairs that do not fit their width', err(() => stairs({x: 0, w: 1, steps: 4, rise: 0.2, run: 0.3}))],
    ['A ramp with a negative height', err(() => ramp({x: 0, w: 1, from: -1, to: 1}))],
    ['Standing with a foot over empty space', err(() => at(7.95, 40).frame(0))],
    ['Standing with the feet too far apart in height', err(() => character(kai, {facing: 40, place: {x: 600, y: 900, scale: 60, ground: ground([block({x: 592, w: 16, h: 70}), block({x: 609, w: 100, h: 140})])}}).frame(0))],
    ['A walk that crosses an edge', err(() => at(1).walk({to: [5, 3]}).frame(0))],
    ['A run that crosses an edge', err(() => at(1).run({to: [5, 3]}).frame(0))],
    ['A walk onto a ramp', err(() => at(8.2).walk({to: [11, 3]}).frame(0))],
    ['A walk in a flat scene', err(() => character(kai, {facing: 90, place: {x: 200, y: 900, scale: 60, ground: flatG}}).walk({to: [700, 900]}).frame(0))],
    ['step: too far for one step', err(() => at(3).step({to: [5, 3]}).frame(0))],
    ['step: more than knee height', err(() => at(5.85).step({to: [6.15, 3]}).frame(0))],
    ['jump: too far for a standing jump', err(() => at(1).jump({to: [6, 3]}).frame(0))],
    ['jump: up past hip height', err(() => at(5).jump({to: [6.4, 3]}).frame(0))],
    ['jump: height too low for the rise', err(() => at(1.5).jump({forward: 1 / mph}).frame(0))],
    ['jump: `to` off to the side', err(() => at(1).jump({to: [2, 4.5]}).frame(0))],
    ['jump: `to` and `forward` together', err(() => at(1).jump({to: [2, 3], forward: 2}).frame(0))],
    ['jump: a shape that is not ahead', err(() => at(8).jump({to: block({x: 0, w: 1, h: 0.2})}).frame(0))],
  ];
  const limits: string[][] = [
    ['Knee height', 'The most a foot or the feet may differ from the level under the hips when standing; the most one `step` rises or drops', `ankle + shin = ${r2(knee)}`, `${r2(knee * mph)} m`],
    ['Hip height', 'The most a `jump` goes up', `${UP_HIPS} x standing hip height = ${r2(hip * UP_HIPS)}`, `${r2(hip * UP_HIPS * mph)} m`],
    ['Standing jump across', 'The farthest a `jump` lands from where he stands', `${REACH_LEGS} leg lengths (thigh + shin = ${r2(legs)}) = ${r2(REACH_LEGS * legs)}`, `${r2(REACH_LEGS * legs * mph)} m`],
    ['One step', 'How far the lead foot of a `step` reaches', `${STEP_REACH}`, `${r2(STEP_REACH * mph)} m`],
    ['Clearance', 'How much higher than a rise a jump\'s `height` must be (a `to` solves it)', `${JUMP_CLEAR} over the rise`, `${r2(JUMP_CLEAR * mph)} m over`],
    ['Sideways', 'How far to the side of the way he faces a `to` may be', `${JUMP_SIDE}`, `${r2(JUMP_SIDE * mph)} m`],
    ['Level patch', 'The level under the hips is the ground averaged over this far each way, so it eases over an edge', '0.15', `${r2(0.15 * mph)} m`],
    ['Stairs', '`steps` is a whole number 1..200 and `steps * run` must fit in `w`', '-', '-'],
  ];
  const drops = [0.5, 1, 1.5].map((m) => {
    const d = m / mph, s = dropShare(d, b), land = jumpTimes({}, undefined, s).T.land - jumpTimes({}, undefined, s).T.push - jumpTimes({}, undefined, s).A, h = d / hip;
    const sm = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
    return [`${m} m`, `${r2(s)}`, `${land}`, `${r2(-0.68 - 0.5 * s)}`, `${r2(sm((h - HANDS_DOWN.L) / HANDS_DOWN.span))} / ${r2(sm((h - HANDS_DOWN.R) / HANDS_DOWN.span))}`];
  });
  return [
    '## Ground',
    '',
    'The scene says where the ground is, once, with plain shapes; every character in it stands on that ground, and the scene draws it (the library only knows heights, and outlines them in the Debug view and the contact sheet). With no ground nothing changes: the floor is one flat line at height 0, exactly as before. Vocabulary: **Ground**, **Level** in GLOSSARY.md.',
    '',
    '### Giving the ground',
    '',
    '- `block({x, z, w, d, h})`: a flat-topped box rising from the floor (cliff, ledge, crate, curb, raised floor). `x`, `z` is its near-left corner, `w`, `d` its size along X and Z, `h` its height. `z` defaults to 0 and `d` to all the way along Z.',
    '- `ramp({x, z, w, d, from, to})`: a slope along X, from height `from` at `x` to `to` at `x + w`.',
    '- `stairs({x, z, w, d, steps, rise, run})`: `steps` treads going up along X, each `rise` high and `run` deep, the first starting at `x`; the top tread runs on to `w`. Tread k (from 0) is `(k + 1) * rise` high.',
    '- A plain function `(x, z) => height` for anything else. It must return a finite number.',
    '- Where shapes overlap, the highest wins. Every shape checks its values and throws with the range (see Errors).',
    '- **Camera scene:** pass them to `camera({horizon, ground: [...]})`. Everything is in metres (X right, Z away from the camera, heights up); `stage.at(skin, [x, z])` gives a placement that carries the ground. `stage.ground.heightAt(x, z)` reads it.',
    '- **Flat scene:** put the same list in the placement, `place: {x, y, scale, ground: ground([...])}`, using one `ground(...)` for every character in the scene. Everything is in px along X (leave `z` and `d` out); a height is px on the screen, so a block `h: 90` lifts him 90 px.',
    '',
    fence(['ledge', 'box', 'curb'].map((n) => recipe('playground/groundExamples.ts', n)).join('\n') + '\n' + recipe('playground/groundExamples.ts', 'stage')),
    '',
    'The other shapes:',
    '',
    fence(recipe('playground/groundExamples.ts', 'otherShapes')),
    '',
    '### Standing on levels',
    '',
    '- A character placed on a block starts standing on it. Every move (walk, run, wave, sit, named moves) works on any level stretch at its height, just as on the floor; a 3D point in a camera scene has `Y` up from the floor, so a seat on a 1 m block is at `Y = 1.45`, not 0.45.',
    '- Each foot stands on the ground under it and the knees take up the difference, so he can stand on a stair edge or a slope. The hips ride the level under them (the ground averaged over a small patch, so it eases over an edge instead of hopping).',
    '- The frame\'s `groundHeight` is the ground height under the hips in scene units (metres with a camera, px without): a camera can follow him up and down. `ground` stays the floor point under the hips on screen.',
    '- Standing with a planted foot over empty space, or against a rise taller than a knee, or with the two feet more than a knee apart in height throws (see Errors). A foot in the air (a jump, a step) is exempt.',
    '',
    '### Walk and run',
    '',
    'A walk or run stays on one level. Its path (the hips every frame, and every footfall) is checked when its frames are asked for, and a height change on it throws with the frame, the spot, the heights and the fix: walk to the edge, then `step` (up to knee height) or `jump`. A ramp is not an edge but walking up and down slopes and stairs is not built yet, so a walk or run onto one throws too, and says so. Starting a walk astride an edge throws as well.',
    '',
    '### `step`',
    '',
    'One step up or down onto the ground at `to` (a scene point, or a shape ahead of him such as a block or the first stair). Up or down comes from the ground; `lead` (`\'L\'` or `\'R\'`) is the foot that goes first (default the one nearer). Beats `lift`, `place`, `settle`, each overridable like a jump\'s (tables under Beats). Limits: one step reaches ' + `${r2(STEP_REACH * mph)} m` + ' and changes height by up to knee height (' + `${r2(knee * mph)} m` + ') either way; for more, jump or use stairs.',
    '',
    '### `jump` on the ground',
    '',
    '- `jump({height, forward})` lands at the height of the ground under the landing spot (`forward` is in head heights along the way he faces).',
    '- `jump({to})` takes a scene point (he lands exactly there, on whatever ground is there) or a block, ramp or stairs (he lands about a foot past its near edge, along the way he faces) and solves `forward` and the arc height: the arc is `max(1.1, 0.18 x distance + 0.6 + rise)` head heights unless you give `height`. `to` and `forward` together throw. The beats (`atBeat`) follow the solved jump.',
    '- Up to hip height, across up to a distance set by leg length, and down any height; past a limit it throws with the limit and what is missing (climbing, a running jump).',
    '',
    '### The landing scales with the drop',
    '',
    'The built-in `land` beat becomes a function of how far he drops: deeper crouch, more squash, a longer `land`, the arms forward and the head up; past about hip height of drop the left hand reaches to the ground in front of him, and from about 1.2 m the right one too (held until a little into the recover). The share of the full landing is a smooth curve of the drop in hip heights over ' + `${FULL_DROP}` + ' (nearly two hip heights, about 1.5 m, is the full landing); a same-height jump is exactly the old landing. Every value is still a beat value you can override: any `land` value, its `dur`, or an arm you give replaces the drop\'s (an arm you give gets no hand to the ground). For kai:',
    '',
    table(['drop', 'share of the full landing', '`land` length (frames)', 'hips `root` at the deepest', 'left / right hand down (0..1)'], drops),
    '',
    '### Limits',
    '',
    'All from his build; for kai (' + `${r2(mph)} m a head, ${r2(hip * mph)} m to the hips` + '). In head heights they are the same for any build; a camera scene gives metres, a flat scene px (head heights x the placement\'s `scale`).',
    '',
    table(['limit', 'what it bounds', 'head heights', 'kai in metres'], limits),
    '',
    'The numbers are the builder\'s call and are checked against photos (docs/adr, plan 3 ticket 10).',
    '',
    '### Errors',
    '',
    'Each says what was asked, where (the frame, the spot), the limit and the fix. These are the real messages (the scenes are ledge-height blocks and a flight of stairs; spots and numbers differ in yours):',
    '',
    ...errors.flatMap(([when, msg]) => [`- ${when}:`, '', '  ```', '  ' + msg, '  ```', '']),
    '### A ledge drop, a box and a curb',
    '',
    'A camera scene: he starts on a 1 m ledge, walks along it, jumps down onto a 0.4 m box (the landing is deeper for the drop, a hand touches down), steps down to the floor, walks to a 0.15 m curb and steps up. Each move starts as the last one ends (`atBeat(\'end\')`). In the Check sheet (`scripts/sheet.sh`) the ground is outlined.',
    '',
    fence(recipe('playground/groundExamples.ts', 'ledgeBoxCurb')),
    '',
    'The same kind of drop in a flat scene (px):',
    '',
    fence(recipe('playground/groundExamples.ts', 'flatLedgeDrop')),
    '',
  ].join('\n');
};

// ---- Reach and hands: the numbers for kai, every error and the example scenes, taken from the code ----
const reachSection = () => {
  const fence = (code: string) => '```ts\n' + code + '\n```';
  const mph = stage.at(kai, [1, 3]).cam!.mph, b = kai.body, r2 = (v: number) => +v.toFixed(2), arm = b.upperArm + b.forearm;
  const err = (fn: () => unknown): string => { try { fn(); } catch (e) { return (e as Error).message; } throw new Error('reference: an example error did not throw: ' + fn.toString()); };
  // The examples must run: every frame of each, so a stale example fails the generator (and so the check script).
  for (const [mk, to] of [[shelfBoxTable, 320], [writeSeated, 200], [unlockDoor, 120], [aimedHands, 120]] as const) { const c = mk(); for (let f = 0; f < to; f += 2) c.frame(f); }
  const place = stage.at(kai, [1, 3]);
  const start = () => character(kai, {facing: 90, place}).things(things);
  const bare = () => character(kai, {facing: 90, place});
  const sofa = {seat: [1.0, 0.45, 3.0] as [number, number, number], back: [0.7, 0.85, 3.0] as [number, number, number], facing: 90};
  const ahead = (c: ReturnType<typeof start>, dx: number) => (f: number): [number, number, number] => { const p = c.point('chest')(f); return [p[0] + dx, p[1], p[2]]; };
  const at10 = () => start().at(10);
  const errors: [string, string][] = [
    ['A reach too far for every stage Follow may use', err(() => { const c = at10(); c.reach('R', ahead(c, 1.2)).frame(40); })],
    ['The same with `follow: 0` (the arm alone)', err(() => { const c = at10(); c.reach('R', ahead(c, 0.5), {follow: 0}).frame(40); })],
    ['A lock that leaves a reach short', err(() => { const c = at10(); c.reach('R', ahead(c, 0.9), {lock: ['hips']}).frame(40); })],
    ['Seated (the seat locks hips and feet)', err(() => { const c = start().sit(sofa); c.at(60).reach('R', ahead(c, 0.7)).frame(110); })],
    ['Walking (the walk locks hips and feet)', err(() => { const c = start().walk({to: [4, 3]}); c.at(30).reach('R', ahead(c, 0.7)).frame(70); })],
    ['A lock that is not one of the four', err(() => start().at(4).reach('R', [1.5, 1, 2.95], {lock: ['knees' as never]}))],
    ['`follow` outside 0..1', err(() => start().at(4).reach('R', [1.5, 1, 2.95], {follow: 2}))],
    ['`with` a point that is not there', err(() => start().at(9).carry('R', 'pen').reach('R', [1.5, 1, 2.95], {with: 'tpi', held: 'pen'}).frame(30))],
    ['`with` a thing\'s point, nothing held', err(() => start().at(9).reach('R', [1.5, 1, 2.95], {with: 'tip'}).frame(30))],
    ['`with` a thing\'s point, the character not told its things', err(() => bare().at(9).reach('R', [1.5, 1, 2.95], {with: 'tip', held: 'pen'}).frame(30))],
    ['`hold(\'both\')`, the character not told its things', err(() => bare().at(5).hold('both', 'box'))],
    ['`hold`, a thing that is not there', err(() => start().at(5).hold('both', 'bxo'))],
    ['`hold(\'both\')`, a thing without grips L and R', err(() => start().at(5).hold('both', 'pen'))],
    ['`pickUp`, a thing he does not know', err(() => start().at(4).pickUp('R', 'mug', {from: [1.5, 0.4, 3]}))],
    ['`pickUp`, no `from`', err(() => start().at(4).pickUp('R', 'pen', {} as never))],
    ['`pickUp`, too far', err(() => start().at(4).pickUp('R', 'pen', {from: [3.5, 0.4, 3]}).frame(40))],
    ['`pickUp`, an option that is not there', err(() => start().at(4).pickUp('R', 'pen', {from: [1.5, 0.4, 3], frob: 1} as never))],
    ['`pickUp`, a beat value out of range', err(() => start().at(4).pickUp('R', 'pen', {from: [1.5, 0.4, 3], reach: {dur: -3}} as never))],
    ['`putDown`, nothing in that hand', err(() => start().at(4).putDown('R', {to: [1.5, 0.4, 3]}))],
    ['`press`, no `at`', err(() => start().at(4).press('R', {} as never))],
    ['`press`, a push too deep', err(() => start().at(4).press('R', {at: [1.5, 1, 2.95], push: {depth: 40}}))],
    ['`write`, the pen not held', err(() => start().at(4).write('R', 'pen', {on: {at: [1.3, 0.8, 2.95]}}))],
    ['`write`, no `on`', err(() => start().at(4).carry('R', 'pen').write('R', 'pen', {} as never))],
    ['`unlock`, the key not held', err(() => start().at(4).unlock('R', 'key', {at: [1.6, 1, 2.95]}))],
  ];
  // The miss report on a good reach and on a deliberate miss (the index finger curled after it landed).
  const reportLines = (name: string) => {
    const sc = checkScenes[name], r = checkMove(sc.build, {from: sc.from, to: sc.to});
    return formatReport(r).split('\n').filter((l) => /^ *hand [LR]|on their targets/.test(l)).map((l) => l.trim()).join('\n');
  };
  const good = reportLines('reachIndex'), bad = reportLines('reachIndexKnocked');
  const M = maxOf(b);
  const stages = [
    ['1 shoulder', 'shrug up, chest pushed forward a little', `shrug ${M.shrug} head heights, push ${M.push} degrees`, 'always first'],
    ['2 chest', 'turns toward the target (either way) and leans (forward or back, whichever closes the gap more)', `turn ${M.twist} degrees, lean ${M.lean} degrees`, 'not for a high point (no lean forward)'],
    ['3 hips', 'a lean from the hips (the hips go back a little to balance), or a squat with the hinge for a low point', `hinge ${M.hinge} degrees, hips back ${M.back} head heights, squat ${r2(M.squat)} head heights (${r2(0.6)} of standing hip height)`, 'not for a high point; a squat only below the knee, or where the hinge cannot do it'],
    ['4 toes', 'up on the toes (the heels come up, the hips rise with them)', `foot pitch ${M.rise} degrees`, 'only for a point at or above about a third of a head below the shoulder'],
  ].map((r) => r.slice());
  const beatRows = listBeats().filter((m) => ['pickUp', 'putDown', 'press', 'write', 'unlock'].includes(m.calls[0])).map((m) => [
    `\`${m.calls[0]}\``, m.options.map((o) => `\`${o}\``).join(', '), Object.entries(m.beats).map(([n, bt]) => `\`${n}\` (${bt.length})`).join(', '),
  ]);
  const limits: string[][] = [
    ['Easy reach', 'Past this, Follow starts: the wrist is farther from the shoulder than this (the point less half a hand)', `${EASY} x arm = ${r2(EASY * arm)}`, `${r2(EASY * arm * mph)} m`],
    ['Farthest the wrist goes', 'Past this after every allowed stage, a reach, a named move or a two-handed grip throws', `0.9 x arm = ${r2(0.9 * arm)}`, `${r2(0.9 * arm * mph)} m`],
    ['Farthest the palm goes (arm control)', 'An `arm` target in `anchor` space past the whole arm after Follow throws', `arm = ${r2(arm)}`, `${r2(arm * mph)} m`],
    ['A hinge alone', 'Between the knee and the shoulder a hinge is taken alone if it brings the point within this share of the arm', '0.85 x arm', `${r2(0.85 * arm * mph)} m`],
    ['Hand on its target', 'The miss report flags a `with` point or a grip farther than this from its target', '-', `${AIM_TOL} cm`],
    ['Steady hand', 'While the other hand holds something steady the chest turns at most this share of its turn', `${STEADY_TWIST}`, '-'],
    ['`angle`', 'Tilt of the held thing', '-180..180 degrees', '-'],
    ['`turn`', 'Roll of the held thing about its own axis (90 is edge-on)', 'degrees', '-'],
  ];
  return [
    '## Reach and hands',
    '',
    `A hand can go to a scene point, aim a fingertip or a pen tip at it, carry a box in both hands, and do five named things (\`pickUp\`, \`putDown\`, \`press\`, \`write\`, \`unlock\`). The body helps a far reach on its own; the library knows only points and the scene draws the shelf, paper, lock and box. Vocabulary: **Follow**, **Easy reach**, **Lock**, **Point**, **Thing**, **Two-handed hold** in GLOSSARY.md. For kai (${r2(mph)} m a head, arm ${r2(arm)} head heights = ${r2(arm * mph)} m).`,
    '',
    '### Follow: the body helps a far reach',
    '',
    `Every hand target brings the body in once it is past easy reach (${EASY} of the arm, measured from the shoulder to the point less half a hand): \`reach\`, an \`arm\` target in \`anchor\` space, a two-handed thing set in the scene (\`space: 'scene'\`), and the named moves (which are built on them). Below easy reach nothing changes: the frames are exactly what the arm alone gives. Targets that move with the body (\`chest\`, \`hip\` and \`head\` space, a one-hand \`hold\`) do no Follow, and \`give\` keeps follow 0 and its own gentle stop (it already leans from the hips and never throws).`,
    '',
    '- **Stages, in order,** each taken only as far as the point needs, then the next; never a step (the feet stay where they are):',
    '',
    table(['stage', 'what moves', 'most (follow 1)', 'when'], stages),
    '',
    '- **`follow: 0..1`** (on `reach`, the `arm` control, `hold(\'both\')` and every named move) scales every maximum above; `follow: 0` is the arm alone, as before Follow existed, and then a point past 0.9 of the arm throws. Outside 0..1 throws.',
    '- **A high point** (more than 0.8 of its distance up from the shoulder) is reached standing tall and up on the toes, with no bend. **A low point** (more than 0.6 of its distance below the shoulder) is a squat with the hinge, below the knee; between the knee and the shoulder a hinge comes first and the squat only if the hinge cannot. **A far level point** is a lean from the hips, then the toes if that is not enough.',
    '- **Timing:** the body leads and the hand lands last. Coming in, the shoulder is in at about 0.55 of the arm\'s blend and each stage a little later, so chest and hips are in a few frames before the hand lands; they hold while the hand stays; going home the shoulder and toes let go first and the hips last. It is a pose offset blended with the arm\'s progress, so the usual smoothing applies.',
    '- The frame says what he did: `Frame.follow.L` / `.R` is `{shrug, push, twist, lean, hinge, squat, back, rise}` (degrees, and head heights for shrug, squat and back), and `Frame.aims` where each hand is meant to be.',
    '',
    '### Locks',
    '',
    '`lock: [\'hips\' | \'chest\' | \'feet\' | \'heels\']` on `reach`, on the `arm` control, on `hold(\'both\')` and on the named moves keeps that part still; the other stages make up what they can. `hips` leaves out the hinge, squat and hips-back; `chest` the turn and lean (the shoulder\'s small push stays); `feet` and `heels` the rising on the toes (they are one stage). Automatic locks, added to yours:',
    '',
    table(['when', 'locked', 'why'], [
      ['seated (the seat\'s contact is pressing)', 'hips, feet', 'the seat carries him; no rising on the toes from a chair'],
      ['walking or running (a gait is driving the body)', 'hips, feet', 'the legs are the walk\'s; Follow adds only shoulder and chest and leaves the legs alone'],
      ['the other hand holds something steady (`carry({steady})`, a cup held level, a hand at level 1 that is not pinned)', 'chest turn limited to a quarter', 'a full cup must not slop; the rest of the body makes up'],
    ]),
    '',
    'A name that is not one of the four throws with the nearest match. Locks show in the Debug view (a grey stage with a bar).',
    '',
    '### Out of reach throws',
    '',
    `A point still out of reach after every allowed stage throws (plan 1 style): what was asked and where (the call, its frame, the point), how far short in the scene's units (m with a camera, px without; \`(seen at frame N)\` when a later frame is the first that fails), what Follow used and what was locked, the farthest the wrist goes, and the fix. The fix is the one that works: unlock the part, raise \`follow\`, reach once he is standing and still, or walk closer by about that much (rounded up) or move the point. It is thrown when the frame is asked for (the first frame after the call that reaches), like the ground errors. Real messages (a camera scene; spots and numbers differ in yours):`,
    '',
    ...errors.slice(0, 7).flatMap(([when, msg]) => [`- ${when}:`, '', '  ```', '  ' + msg, '  ```', '']),
    '### Aiming a point: `with`',
    '',
    '`reach` and the `arm` control take `with`: which point of the hand lands on the target.',
    '',
    '- `\'palm\'` (default, exactly the old reach): the palm centre lands half a hand short of the point on the line from the shoulder, so the end of the hand is at the point.',
    '- `\'index\'`: the fingertip lands on the point and the hand points the finger (a button). `\'pinch\'`: thumb and index tips meet there (a coin). Pass `hand:` to use another hand pose.',
    '- a point name on the held thing (`\'tip\'` on a pen or a key): that spot of the drawing lands on the point, found through the grip, even on a moving target. The thing must be held (`held: \'pen\'`, or already in the hand by `carry`/`hold`) and the character must know it.',
    '- `with` works in every `space` of the arm control and with `lock`, `follow` and `look`; out of reach it throws as above (the shortfall is measured for the target as for a palm).',
    '',
    '#### Things, grips and points',
    '',
    'A **thing** is what `heldIn` draws: `{draw, back?, side?, grips, points?, base?}`. `grips` say where a hand holds it (name them `\'L\'` and `\'R\'` for a two-handed thing); `points` name spots on the drawing in the same units as a grip\'s `at` (`tip` on a pen); `base` is how far below its origin it rests (what `pickUp` and `putDown` set on a surface); `side` is a side drawing used when he is seen side-on (a box front-on would be edge-on). **Tell the character its things once**, with the same objects you give `heldIn`: `kai.things({box, pen, key})`. The timeline only sees names, so everything that needs a grip or a point (`with: \'tip\'`, `hold(\'both\')`, `pickUp`, `write`, `unlock`) looks them up there and throws at the call, naming the nearest thing, grip or point, when it cannot.',
    '',
    fence(recipe('playground/reachExamples.tsx', 'tips') + '\n' + ['pen', 'key'].map((n) => recipe('playground/reachExamples.tsx', n)).join('\n')),
    '',
    '#### `angle` and `turn`',
    '',
    '`angle` tilts the held thing about the held part, relative to him: + leans its tip forward, the way he faces, whichever way that is on screen (the same call works facing left or right); a pen on paper is about 45. `turn` rolls it about its own axis (a key\'s 90; 90 is edge-on and past it the thing\'s `back` shows), the same either way. They come out in `Frame.angle` and `Frame.turn` (`{L, R}`), and `heldIn` takes them from the frame. On the `arm` control `turn` is the held thing\'s roll only with a `to` target; with `up`/`bend` angles it stays the forearm\'s turn.',
    '',
    fence(recipe('playground/reachExamples.tsx', 'aimedHands')),
    '',
    errors.slice(7, 10).map(([when, msg]) => `- ${when}:\n\n  \`\`\`\n  ${msg}\n  \`\`\`\n`).join('\n'),
    '### Where he looks',
    '',
    'During `reach` (and the moves built on it) his head and eyes go to the target and back (a look key at the call, a `look(null)` after the reach plus 20 frames), unless the scene has set a look (any `look(...)` before it that was not handed back, one inside the reach, or one added later, which drops it) or the call says `look: false`. `give` does not look.',
    '',
    '### Two-handed holds',
    '',
    '`hold(\'both\', thing, {by: [gripL, gripR], at, tilt, space, follow, lock})`: the thing is one placed object (its drawing origin and a tilt), drawn once, and each hand goes to its own grip: default the grips named `\'L\'` and `\'R\'` (the left hand is on the drawing\'s right as seen from in front of him). It appears when the hands are on it. By default it is in chest space (`at` default belly to low chest, in front), but it rides on the hips, not the chest: walking, running, a squat or a seat keep it level and there is no arm swing (a tray stays flat). With `space: \'scene\'` it sits at a scene point and Follow treats it as one target: the larger of the two grips\' plans is used (only the left arm carries it), so lifting it off the floor bends the knees and hips once; locks and the seated and walking locks apply. A grip past 0.9 of the arm throws with `hold(\'both\')` and the left or right grip. Each arm is aimed so the grip\'s seat in the hand lands on the grip (within 1 cm, checked by the report). `Frame.pair` is `{thing, at, tilt}` (character space) while he holds it in both hands; a scene draws nothing itself (`heldIn` does).',
    '',
    errors.slice(10, 13).map(([when, msg]) => `- ${when}:\n\n  \`\`\`\n  ${msg}\n  \`\`\`\n`).join('\n'),
    '### pickUp, putDown, press, write, unlock',
    '',
    'Shipped moves (`moves.pickUp` and so on, or `kai.pickUp(...)` once `src/index` is imported), each with beats you can override like any beat (the value tables are under Beats, and `atBeat` lands on every beat and on `end`). All take `follow`, `lock`, `look` and the beat objects; a hand pointing at a thing needs `kai.things({...})` first.',
    '',
    table(['call', 'options', 'beats (length)'], beatRows),
    '',
    '- `pickUp(side | \'both\', thing, {from, by})`: `from` is the surface point the thing lies on (a scene point; `Thing.base` puts its origin that far above it). One hand reaches the grip (a fingertip pinch for a thing held in the tips), closes on the grip frame (what is held changes on the first frame of `grip`, for both hands) and lifts it in to the carry spot, upright; both hands squat for the floor and barely bend for a bench, lifting it as a pair. The lying thing is where the frame says: `Frame.things[name] = {at, held, mirror?}`, `at` in the scene\'s own units [x, y, depth] (its drawing origin on its spot before the pick-up and after the put-down, or where the hands hold it), `held` \'L\' | \'R\' | \'both\' | null, `mirror` true when the hand draws it mirrored (a mug\'s handle on the other side), so draw the lying one `scale(-1 1)` to match. Absent until a pick-up or put-down is called.',
    '- `putDown(side | \'both\', {to, by})`: lowers what is held to the surface point `to` (hinge with the knees straight for a table), lets go on the first frame of `release`, and the arm comes back. The thing must be held, in that hand (or both); `by` names the grips when not the default.',
    '- `press(side, {at})`: the index fingertip to the button, in `push.depth` cm along the line from his shoulder (default 1, 0..5) and out, then home. `write(side, thing, {on: {at, along?, normal?}, point?, angle?})`: the pen\'s `tip` goes to the surface point `on.at` (a tilt of 45, the tip leaning away from him), traces `write.loops` loops (6) of radius `write.size` cm (0.4) along `on.along` (default screen right; `[1,0,0]` with a camera) for `write.width` cm (8), in the plane square to `on.normal` (default up); the hand comes back low in front still holding the pen. `unlock(side, thing, {at, point?, angle?})`: the key tip stops `reach.gap` cm (3) short of the lock along the reach line, goes in, rolls `turn.degrees` (90, or a function of the beat\'s progress) about its own axis and back, comes out. The thing must be held (`carry`, `hold`) and known; the pen or key is drawn by `heldIn` with `Frame.angle` and `Frame.turn`.',
    '- Seated, `write` works: the hips are locked by the seat, so the shoulder and chest do the reaching (the Debug view shows it). No pen lift between words and no hand resting on the paper: the whole hand moves a few cm.',
    '- Errors name the call and frame: nothing held, another thing held, thing not known, unknown option or point (nearest match), a missing `from` / `to` / `at` / `on`, a value out of range, out of reach:',
    '',
    errors.slice(13).map(([when, msg]) => `  - ${when}:\n\n    \`\`\`\n    ${msg}\n    \`\`\`\n`).join('\n'),
    '### Checking a reach',
    '',
    'The miss report (`scripts/report.sh`, `checkMove`) says where each hand was meant to be (`Frame.aims`) and measures it every frame it is pinned there (a reach, a two-handed grip, an arm with `exact`): a `with` point or a grip farther than ' + `${AIM_TOL} cm` + ' from its target is listed with the call, its frame, the point, the frames and the worst distance; an unpinned `arm` is smoothed by design and not reported. On a good reach and on a deliberate miss (a finger curled after it landed):',
    '',
    fence(good + '\n\n' + bad),
    '',
    'The contact sheet (`scripts/sheet.sh reachShelf 10 60 0,16,24,40`) and the Debug view (`<Debug rig={...} frame={fr} />`) ring each target, draw a dashed line from the point to it when off, and per arm a row S C H T (shoulder, chest, hips, toes): filled = the body uses that stage, grey with a bar = locked, outline = not needed. Scenes: `reachShelf`, `reachIndex`, `reachIndexKnocked`, `reachSeated`, `tooFar` in playground/checkScenes.ts.',
    '',
    '### Limits',
    '',
    'All from his build; in head heights they are the same for any build, a camera scene gives metres, a flat scene px (head heights x the placement\'s `scale`).',
    '',
    table(['limit', 'what it bounds', 'head heights', 'kai in metres'], limits),
    '',
    '- A lying thing is drawn upright in the scene, so a two-handed box on a table is front-on to him, not to the camera; a one-hand mug can come out mirrored (see `mirror`). In a true side view a front-drawn box is a sliver unless the thing has a `side` drawing.',
    '- `press` pushes along the shoulder line, not the button\'s own normal; `on.normal` of `write` only sets the plane of the line. A `hand()` change made after a reach (a curled finger) moves the point and is reported.',
    '- Follow is for targets in `anchor` space and scene points; a target in `chest`, `hip` or `head` space moves with the body and gets none. Weight (a heavy box leaning him back), stepping to reach and climbing are not built.',
    '',
    '### A high shelf, a box to a table, writing seated, a key in a lock',
    '',
    'A camera scene (metres; he stands at x 1 facing right): a reach above his head (shoulder, chest, up on the toes), a box off the floor in both hands (a squat), a walk with it, and the put-down on a table; then two short scenes. Each move starts as the last one ends (`atBeat(\'end\')`); a walk is followed by `stand()` before a put-down, because a walking body locks hips and feet. `Frame.things.box.at` says where the box lies at each frame.',
    '',
    fence(['stage', 'at', 'start', 'shelfBoxTable'].map((n) => recipe('playground/reachExamples.tsx', n)).join('\n')),
    '',
    fence(['writeSeated', 'unlockDoor'].map((n) => recipe('playground/reachExamples.tsx', n)).join('\n')),
    '',
  ].join('\n');
};

const build = () => {
  const ms = methods(), shipped = moveList();
  const fence = (code: string) => '```ts\n' + code + '\n```';
  return [
    '# Agent reference',
    '',
    '<!-- Generated by scripts/reference.sh from the control list, the move list, the doc comments in src/motion/timeline.ts and the example files. Do not edit by hand: change the source and re-run. scripts/check.sh fails when this file is stale. -->',
    '',
    'This is the long form (about 25k tokens). Read `docs/spec.md` first (about 1,000 tokens, `scripts/spec.sh`) and open only the section it names. Everything an agent needs to direct a character with this library, in one place. Vocabulary: GLOSSARY.md. Why it is built this way: docs/adr/.',
    '',
    '## Conventions',
    '',
    '- Time is in frames (30 per second). `.at(f)` puts the cursor on frame f; `.after(n)` moves it on; every call starts at the cursor.',
    '- Angles are in degrees. Distances are in head heights (the character\'s own head, so the same numbers fit a tall or a short one).',
    '- Character space: X forward, Y up, Z to the character\'s left. For an arm target `to: [forward, up, toward the arm side]`, relative to its `space` (chest, hip, head...).',
    '- Sides are `\'L\'` and `\'R\'` (the character\'s own left and right).',
    '- A frame is a pure function of its number: `character(skin, opts)...frame(f)` gives the same answer every time, so a scene can be checked without playing it. A fractional frame (10.5) rounds to the nearest frame, halves up; it does not throw.',
    '- Wrong names and out-of-range values throw, with what was given, what is allowed, the nearest match, the call and the frame. Old spellings keep working with a warning that names the new one.',
    '',
    '## How a scene works',
    '',
    'Each call puts a setting on a channel at the cursor; the newest setting on a channel takes over from the previous one, blended. What nothing sets stays Underneath: the built-in move, then the automatic life, then the rest pose. So a stir with one arm does not stop a walk.',
    '',
    '## Controls',
    '',
    'The parts of the body a scene or a named move can set over time. Each takes a fixed value or a function of what is underneath, the time since the call and the frame.',
    '',
    controlSection(),
    '## Built-in moves and calls',
    '',
    'Every public call of the character with a doc comment (read from src/motion/timeline.ts). Most take a timing option `{dur, ease, anticipation, settle}` as their last argument.',
    '',
    ms.map((m) => m.name.includes('getter') ? `- \`${m.name.replace(' (getter)', '')}\` (a property): ${m.doc}` : `- \`${m.name}${m.params}\`: ${m.doc}`).join('\n'),
    '',
    '## Named moves',
    '',
    'A named move is a recipe over the controls and other moves, with its own clock from frame 0. Define it with `defineMove(name, recipe, {length?, keep?})` and call it with `.do(move, ...args)`, which is type checked from the recipe\'s parameters.',
    '',
    '- With a `length`, the scene cursor moves on by it (so `.do(a).do(b)` chains), and at the end every channel the move set blends back to Underneath, unless `keep` is set (`{keep: true}`, or `kai.do(move.keep(), ...)`).',
    '- Without a `length` it holds until something replaces it, and the cursor stays.',
    '- Inside a recipe use only the public calls: controls, built-in moves, `c.do(otherMove, ...)`. `c.at(n)` is relative to the move\'s own start.',
    '- A project may declare a type so the move reads as a method (`kai.stir(...)`): add `declare module \'puppet-js/src/motion/timeline\' { interface Character { stir(side?: SideName, turns?: number): this } }` once; `defineMove` installs the method.',
    '- A control\'s function form must declare all its parameters, `(under, t, f)`; the old arm form `(t, f)` still works but warns.',
    '',
    '### Shipped moves',
    '',
    'Exported from the package as `moves`; call them with `.do`. They are not methods, because `wave()` and `drink()` already exist as built-in moves.',
    '',
    shipped.map((m) => `- \`.do(${m.name}${m.args ? ', ' + m.args : ''})\`: ${m.about}`).join('\n'),
    '',
    'To add one to the library: docs/for-moves.md.',
    '',
    '## Recipes to copy',
    '',
    'Written the simple way (plain `arm` settings with the control\'s normal blend). From playground/simpleMoves.ts.',
    '',
    'They share two helpers, then each move:',
    '',
    fence(['V3', 'sideOf'].map((n) => recipe('playground/simpleMoves.ts', n)).join('\n')),
    '',
    ...['simpleWave', 'simpleDrink', 'stir'].flatMap((n) => [fence(recipe('playground/simpleMoves.ts', n)), '']),
    'The exact versions, which match the built-in `wave()` and `drink()` frame for frame, are `moves.wave` and `moves.drink` (src/moves/wave.ts, src/moves/drink.ts); copy them when the simple ones are not close enough.',
    '',
    groundSection(),
    reachSection(),
    '## Beats',
    '',
    'Inside the built-in moves `jump`, `step`, `walk` and `run` every value of the movement is open to you, by beat. Give the beat an object of values and any value you leave out stays built in (mood and build still shape it); or give a function. Nothing is a hand-picked subset.',
    '',
    '- Values are absolute, in the units of the `pose` control (degrees, head heights), so `pelvis: 45` means 45 degrees wherever you write it. A jump beat\'s values are the body at the beat\'s end; the arms and head look ahead a little, so a change in one beat shows slightly before it.',
    '- `dur` sets a beat\'s length in frames; later beats move with it and the move ends later or sooner (the jump and the step do not move the scene cursor).',
    '- A beat may also be a function `(underneath, t, f, {dur, u}) => partial pose` (merged over underneath), alone or with values as `pose`. For a walk\'s `stride` the last argument also has `L` and `R`, each leg\'s phase 0..1 from touchdown.',
    '- Built-in gait values change with speed, mood and build. The tables below give them at the three speeds of each gait (linear between and beyond); a value you set replaces it at every speed. Lengths scale with the body\'s leg.',
    '- A name that is not in the list throws with the nearest match; a number outside its range throws with the range, naming the call and the frame. `undefined` clears a stride value back to the speed\'s.',
    '',
    beatSection(),
    '### Examples to copy',
    '',
    'From playground/beatExamples.ts (type checked). A calmer jump:',
    '',
    fence(recipe('playground/beatExamples.ts', 'calmJump')),
    '',
    'A heavy tired walk, by stride values, a start and a favoured leg:',
    '',
    fence(recipe('playground/beatExamples.ts', 'heavyWalk')),
    '',
    'A stride change partway through (blends over `dur`, feet stay planted):',
    '',
    fence(recipe('playground/beatExamples.ts', 'tiresMidWalk')),
    '',
    '## Checking a move',
    '',
    'You cannot watch the video, so check a move from pictures and numbers. Add the scene to `checkScenes` in playground/checkScenes.ts (a function that builds the character with the move in it, and the frames to look at), then:',
    '',
    '- `scripts/sheet.sh <scene> [from] [to] [N | f1,f2,...]`: a contact sheet of stills with frame numbers, `out/sheet-<scene>.png`.',
    '- `scripts/report.sh <scene> [from] [to] [threshold]`: the numbers: where each target was missed (and by how much, in head heights), the channels the move held, and when each handed back.',
    '- With scene ground (a camera\'s `ground` or a flat scene\'s `place.ground`) the sheet and the Debug view (`<Debug rig={...} />`) draw its outlines (side-on in a flat scene, in perspective with a camera), and the report adds a line for each foot that is through the ground or floating over it, with the frames and the size (head heights and scene units). Through: the sole under the ankle is more than 0.02 head heights below the ground, or the heel or toe more than 0.15 (a toe in a riser or the face of a block; a flat foot on a 1:5 slope stays under it). Floating: the move says the foot is down (its contact) and the whole foot is more than 0.02 head heights above the ground; a foot the move lifts is never floating. With no ground the sheet and report are as before.',
    '',
    'Ship a move only after both are clean and the human has approved its renders (docs/for-moves.md).',
    '',
    '## Known limits',
    '',
    '- The simple recipes still differ from the built-in `wave()` and `drink()` at their fastest frames (the palm is up to about a third of a head height away, a third of a frame off). The exact versions match; the gap is a default-ease question tracked in TODO.md.',
    '- A control\'s function form must declare all its parameters (`(under, t, f)`), with no default values or rest parameter: the two forms are told apart by the function\'s parameter count, which JavaScript counts only up to the first default. An arm function that declares fewer than three is read as the old `(t, f)` form (with a warning that says so).',
    '- Pose has no hard range limits (only rough ranges); a hand shape\'s `turn` of +-180 is a chosen limit, not a measured one.',
    '- The miss report (`checkMove`) checks arm targets only; look targets are not reported. Poles the scene sets are checked; the library\'s own blend and smoothing targets are skipped.',
    '- Walking and running up and down stairs and slopes (the stride following the ground), running jumps, rolls, climbing, falling off an edge and moving ground are not built; the Ground section says what throws instead. Following a moving thing is a later plan.',
    '- Body moves (walk, sit...) are not handed back when a named move ends; only the arm, hand, pose, look and face channels it set are.',
    '',
  ].join('\n');
};

// ---- The spec: names and signatures only, about 1,000 tokens, from the same sources as the reference ----
// No tokenizer is installed; tokens are estimated as characters / 3.6 (a little high for code, so the cap is safe).
const specTokens = (s: string) => Math.ceil(s.length / 3.6);
const specDoc = () => {
  const ms = methods(), shipped = moveList(), fence = (code: string) => '```ts\n' + code + '\n```';
  // The examples must run (every few frames), so a stale one fails the generator.
  const sc = camera({horizon: 300});
  const examples = [['walkAndWave', walkAndWave], ['jumpAcross', jumpAcross], ['holdAndLook', holdAndLook]] as const;
  for (const [, fn] of examples) { const c = fn(character(kai, {facing: 90, place: sc.at(kai, [0, 3])})); for (let f = 0; f < 150; f += 3) c.frame(f); }
  // A call as its parameter names, `?` where optional (a default or `?:`); option names are listed with the beats below.
  const sig = (p: string) => {
    const parts: string[] = [];
    let depth = 0, cur = '';
    for (const ch of p.slice(1, -1)) {
      if ('<([{'.includes(ch)) depth++;
      if (')]}'.includes(ch) || (ch === '>' && !cur.endsWith('='))) depth--;
      if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; } else cur += ch;
    }
    if (cur.trim()) parts.push(cur);
    return '(' + parts.map((x) => x.trim().match(/^(\.\.\.)?\w+/)![0] + (/\?:|\s=\s/.test(x) ? '?' : '')).join(', ') + ')';
  };
  const calls = ms.filter((m) => !m.name.includes('getter')).map((m) => `${m.name}${sig(m.params.replace(/^<.*?>(?=\()/, ''))}`);
  const timing = new Set(['dur', 'ease', 'anticipation', 'settle']);
  const beats = listBeats().map((b) => `${b.calls.join('/')} {${b.options.filter((o) => !timing.has(o)).join(', ')}}: ${Object.keys(b.beats).join(', ')}`);
  const out = [
    '# puppet-js spec',
    '',
    '<!-- Generated by scripts/reference.sh (docs/spec.md; scripts/spec.sh prints it). Do not edit by hand. Prose, ranges, tables, ground, reach and limits: docs/for-agents.md, the section named in [brackets]. -->',
    '',
    '## Conventions',
    '- Frames, 30/s. `.at(f)` sets the cursor, `.after(n)` moves it; each call starts at the cursor. A frame is pure: same number, same answer.',
    '- Degrees. Distances in head heights. Character space: X forward, Y up, Z to his left. Arm `to: [forward, up, toward arm side]` in `space` (chest, hip, head...).',
    '- Sides `\'L\'`, `\'R\'`. Scene points: camera({horizon}).at(skin, [x, depth]); `walk`, `run`, `jump`, `step` need a camera scene.',
    '- A call blends from the last setting on its channel; unset channels stay Underneath (built-in move, life, rest pose).',
    '- Errors: a wrong name or out-of-range value throws, naming the call and frame, the allowed values and the nearest match. Nothing is silently clamped. [Conventions]',
    '',
    '## Controls: a value, or `(under, t, f) => partial` [Controls]',
    ...listControls().map((c) => `- ${c.info.example.split('   or   ')[0]}: ${c.info.description.replace(/\.$/, '').split(':')[0].toLowerCase()}`),
    '',
    '## Calls [Built-in moves and calls]. Last argument of most: timing `{dur, ease, anticipation, settle}`',
    '- ' + calls.join('\n- '),
    '',
    '## Shipped moves, `.do(moves.X, ...)` [Named moves]. Your own: `defineMove(name, (c, ...args) => c.arm(...), {length?, keep?})`',
    ...shipped.map((m) => `- ${m.name}(${m.args})`),
    '',
    '## Call options {...} and beats; each beat takes values or a length; `atBeat(name)` finds it [Beats]',
    '- ' + beats.join('\n- '),
    '',
    '## Examples (scene: camera, kai placed at [0, 3], facing 90)',
    ...examples.map(([n]) => fence(recipe('playground/specExamples.ts', n).replace(/^export const /, 'const '))),
    '',
  ].join('\n');
  const tokens = specTokens(out);
  if (tokens > SPEC_CAP) throw new Error(`reference: the spec is ~${tokens} tokens, over its cap of ${SPEC_CAP}; shorten it or raise SPEC_CAP on purpose`);
  return out;
};

const LLMS_OUT = 'llms.txt';
const doc = build(), spec = specDoc(), llms = llmsTxt();
if (process.argv[2] === 'check') {
  const problems: string[] = [];
  let have = '';
  try { have = read(OUT); } catch { problems.push(`${OUT} is missing`); }
  if (have && have !== doc) problems.push(`${OUT} is stale (run scripts/reference.sh and commit it)`);
  let haveSpec = '';
  try { haveSpec = read(SPEC_OUT); } catch { problems.push(`${SPEC_OUT} is missing`); }
  if (haveSpec && haveSpec !== spec) problems.push(`${SPEC_OUT} is stale (run scripts/reference.sh and commit it)`);
  let haveLlms = '';
  try { haveLlms = read(LLMS_OUT); } catch { problems.push(`${LLMS_OUT} is missing`); }
  if (haveLlms && haveLlms !== llms) problems.push(`${LLMS_OUT} is stale (run scripts/reference.sh and commit it)`);
  for (const f of [LLMS_OUT, 'SKILL.md']) { let t = ''; try { t = read(f); } catch { problems.push(`${f} is missing`); } for (const p of brokenLinks(t)) problems.push(`${f} names ${p}, which does not exist`); }
  for (const c of listControls()) if (!spec.includes(`- .${c.name}(`)) problems.push(`control ${c.name} is not in the spec`);
  for (const m of moveList()) if (!spec.includes(`- ${m.name}(`)) problems.push(`shipped move ${m.name} is not in the spec`);
  for (const m of methods().filter((x) => !x.name.includes('getter'))) if (!spec.includes(`- ${m.name}(`) && !spec.includes(`\n- ${m.name}(`)) problems.push(`call ${m.name} is not in the spec`);
  for (const m of listBeats()) for (const b of Object.keys(m.beats)) if (!spec.includes(b)) problems.push(`beat ${b} is not in the spec`);
  for (const c of listControls()) if (!doc.includes(`### ${c.name}\n`)) problems.push(`control ${c.name} is not in the reference`);
  for (const m of listBeats()) for (const [b, i] of Object.entries(m.beats)) for (const p of Object.keys(i.values)) if (!doc.includes(`\`${p}\``)) problems.push(`beat ${b} value ${p} is not in the reference`);
  for (const m of moveList()) if (!doc.includes(m.name)) problems.push(`shipped move ${m.name} is not in the reference`);
  const names = methods();
  if (names.length < 15) problems.push(`only ${names.length} built-in calls found; the doc-comment reader is broken`);
  for (const m of names) if (!doc.includes('`' + m.name.replace(' (getter)', ''))) problems.push(`built-in ${m.name} is not in the reference`);
  for (const p of problems) console.log('FAIL ' + p);
  console.log(problems.length ? 'reference: stale' : `reference: up to date (${listControls().length} controls, ${names.length} calls, ${moveList().length} shipped moves)`);
  if (problems.length) process.exit(1);
} else {
  writeFileSync(OUT, doc);
  writeFileSync(SPEC_OUT, spec);
  writeFileSync(LLMS_OUT, llms);
  console.log(`wrote ${OUT} and ${SPEC_OUT} (spec ~${specTokens(spec)} tokens, cap ${SPEC_CAP})`);
}
