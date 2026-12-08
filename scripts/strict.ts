// Strict and transactional test (agent-interface ticket 06). Two rules:
//   1. A call that cannot do what was asked throws (with the fix in the message) instead of doing something else.
//   2. A call that throws leaves the character exactly as it was: same cursor, same beats, same frames.
// Rule 2 is checked over every public call of Character (read from the prototype, so a new call is covered at once)
// and every shipped move, each given a set of bad arguments. A call that does not throw with an odd argument is
// fine here (rule 1 has its own tests below); one that throws must have changed nothing.
//   run: scripts/strict.sh   (also run by scripts/check.sh)

import {CALLS} from '../src/motion/timeline';
import {character, Timeline as Character, defineMove, moves, camera, block} from '../src/index';
import {kai} from '../characters/kai';
import {mira} from '../characters/mira';
import {things} from '../playground/reachExamples';

const fails: string[] = [];
let passed = 0;
const ok = (name: string, good: boolean, why = '') => { if (good) passed++; else fails.push(`${name}${why ? ': ' + why : ''}`); };

const place = {x: 600, y: 900, scale: 60};
const FRAMES = [0, 30, 75, 120];

/** Every number and name in a frame, as plain data: two equal results are the same picture. */
let nan = false;
const flat = (v: unknown, d = 0): unknown => {
  if (typeof v === 'number') { if (!Number.isFinite(v)) nan = true; return +v.toFixed(5); }
  if (typeof v === 'function' || d > 7) return undefined;
  if (Array.isArray(v)) return v.map((x) => flat(x, d + 1));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, flat(x, d + 1)]));
  return v;
};
const look = (c: Character) => { try { return lookAt(c); } catch (e) { return 'BROKEN ' + (e as Error).message; } };
const lookAt = (c: Character) => JSON.stringify([c.cursor, c.beatFrames(), FRAMES.map((f) => { const fr = c.frame(f); return flat({j: fr.rig.j, pose: fr.pose, face: fr.face, contacts: fr.contacts, held: fr.held, by: fr.by, things: fr.things, sway: fr.sway, bounce: fr.bounce}); })]);

const base = () => character(kai, {facing: 30, place}).things(things).at(4).walk({steps: 4}).at(70).wave('R').at(100).look({yaw: 20, pitch: 5}).face('happy').at(110);
const other = () => character(mira, {facing: -30, place});

// ---- Rule 2: a call that throws changes nothing ----
const BAD: unknown[][] = [
  [], [undefined], [null], ['nope'], [NaN], [-5], [1e9], [{}], [[]], [() => 1],
  ['R', 'nope'], ['R', {dur: -1}], ['R', {dur: NaN}], ['R', {to: 'x'}], ['R', {to: [1e9, 0, 0]}], ['L', {at: NaN}],
  [{to: [1e9, 0]}], [{to: 'x'}], [{steps: -3}], [{steps: NaN}], [{speed: 'zoom'}], [{speed: 99}], [{dur: -4}], [{mood: 'grumpy'}], [{facing: NaN}],
  ['both', 'box'], ['R', 'box', {by: 'nope'}], ['R', 'box', {at: NaN}], ['R', 'nothing'],
  ['R', [1, 0, 0], {hand: 'nope'}], ['R', {x: 1}, {look: 3}],
  ['R', 'box', other(), {at: NaN}], ['R', 'box', other(), {}], ['R', 'box', 7, {at: 30}],
  [other(), {nods: -2}], [other()], [{pose: 'nope'}, {dur: 5}],
];
const proto = Character.prototype as unknown as Record<string, unknown>;
// The calls that build, and the moves installed as methods (pickUp, press, ...): not the ones that only read.
const names = [...CALLS, ...Object.getOwnPropertyNames(proto).filter((n) => (proto[n] as {move?: boolean} | undefined)?.move)];
let threw = 0;
const check = (label: string, run: (c: Character) => unknown) => {
  const c = base();
  const before = look(c);
  if (process.env.STRICT_V) console.error('  ', label.slice(0, 90));
  try { run(c); } catch { threw++; ok(label, look(c) === before, 'a call that threw changed the character'); return; }
  // A call that was accepted must leave a character that still draws: a TypeError or a NaN later is a missing check at the call.
  nan = false;
  try { lookAt(c); ok(label, !nan, 'accepted, then a frame has NaN in it'); } catch (e) { if ((e as Error).constructor !== Error) ok(label, false, `accepted, then frame() broke: ${(e as Error).message}`); }
};
const show = (a: unknown) => (a instanceof Character ? 'a Character' : typeof a === 'object' ? JSON.stringify(a) ?? String(a) : String(a));
for (const n of names) {
  if (process.env.STRICT_V) console.error(n, Date.now() % 1e6);
  for (const args of BAD) check(`${n}(${args.map(show).join(', ')})`, (c) => (c as never as Record<string, (...a: unknown[]) => unknown>)[n](...args));
}
for (const [n, m] of Object.entries(moves)) {
  for (const args of BAD) check(`do(moves.${n}, ${args.map(show).join(', ')})`, (c) => c.do(m as never, ...(args as never[])));
}
// A move that fails half way (calls that worked, then one that throws) leaves nothing behind.
const half = defineMove('strictHalf', (c: Character) => { c.arm('R', {up: 60, bend: 40}); c.at(10).look({yaw: 30, pitch: 0}); c.face('happy'); c.at(15).walk({speed: 'zoom' as never}); }, {length: 30, method: false});
check('a move that throws half way', (c) => c.do(half));
{
  const a = base(), b = other().things(things), was = look(a), wasB = look(b);
  try { a.give('R', 'box', b, {at: 50, side: 'nope' as never}); } catch { /* expected */ }
  ok('give with a bad taker side changes neither character', look(a) === was && look(b) === wasB);
}
ok('the fuzz threw on enough calls to mean something', threw > 100, `only ${threw} calls threw`);

// ---- Rule 1: no silent fallbacks ----
const throws = (name: string, fn: () => unknown, ...inMsg: string[]) => {
  try { fn(); ok(name, false, 'did not throw'); } catch (e) { const m = (e as Error).message; ok(name, inMsg.every((s) => m.includes(s)), `message was: ${m}`); }
};
const built = (c: Character, f = 60) => c.frame(f);

// gait({to}) that he cannot reach
throws('walk to a spot behind him throws', () => built(character(kai, {facing: 90, place}).at(0).walk({to: [300, 0]})), 'walk()', 'behind');
throws('walk with to and travel:false throws', () => built(character(kai, {facing: 90, place}).walk({to: [900, 0], travel: false})), 'travel');
ok('walk to a spot ahead still works', Number.isFinite(character(kai, {facing: 90, place}).at(0).walk({to: [900, 0]}).frame(120).rig.j.hip[0]));
{
  // across a height change: names the change
  const cam = camera({horizon: 300, ground: [block({x: 1.5, z: 2.5, w: 3, d: 2, h: 0.8})]});
  throws('walk over a height change names it', () => built(character(kai, {facing: 90, place: cam.at(kai, [0.2, 3])}).at(0).walk({to: [3, 3]}), 80), 'height change', 'step()');
}
// A long walk still gets its level check after 400 steps (it used to stop looking).
{
  const cam = camera({horizon: 300, ground: [block({x: 340, z: 2.5, w: 3, d: 2, h: 0.8})]});
  throws('the level check goes on past 400 steps', () => character(kai, {facing: 90, place: cam.at(kai, [0.2, 3])}).at(0).walk({steps: 900}).frame(7600), 'height change');
}
// frame(10.5)
ok('frame at a fraction rounds to the nearest frame (ticket 05b)', JSON.stringify(base().frame(10.5)) === JSON.stringify(base().frame(11)));
throws('frame at NaN throws', () => base().frame(NaN), 'frame');
// a mutation after a frame was read shows up (no stale caches), also on the other character of a give
{
  const a = () => character(kai, {facing: 30, place}).things(things).at(0).walk({steps: 6});
  const used = a(); used.frame(20); used.frame(40); used.at(10).arm('R', {up: 70, bend: 50}); used.at(40).look({yaw: 25, pitch: 0});
  const clean = a().at(10).arm('R', {up: 70, bend: 50}).at(40).look({yaw: 25, pitch: 0});
  ok('a call after frame() gives what the same script gives without it', FRAMES.every((f) => JSON.stringify(flat(used.frame(f).pose)) === JSON.stringify(flat(clean.frame(f).pose))));
  const g1 = character(kai, {facing: 30, place}).things(things), g2 = other().things(things);
  g1.frame(30); g2.frame(30); g2.frame(50);
  g1.give('R', 'box', g2, {at: 60});
  const c1 = character(kai, {facing: 30, place}).things(things), c2 = other().things(things);
  c1.give('R', 'box', c2, {at: 60});
  ok('give after frame() on both gives the fresh result', [30, 50, 58, 62, 80].every((f) => JSON.stringify(flat(g2.frame(f).pose)) === JSON.stringify(flat(c2.frame(f).pose)) && JSON.stringify(flat(g1.frame(f).pose)) === JSON.stringify(flat(c1.frame(f).pose))));
}
// numbers outside their range
throws('walk speed 99 throws', () => base().walk({speed: 99}), 'speed', '99', '0.3..2');
throws('walk speed 0 throws', () => base().walk({speed: 0}), 'speed', '0.3..2');
throws('weight 3 throws', () => character(kai, {weight: 3}), 'weight', '0..1');
throws('energy -1 throws', () => character(kai, {energy: -1}), 'energy', '0..1');
throws('a negative dur throws', () => base().arm('R', {up: 40, bend: 30}, {dur: -5}), 'dur', 'arm');
throws('give without at throws', () => base().give('R', 'box', other(), {} as never), 'give', 'at');
throws('give to himself throws', () => { const a = base(); a.give('R', 'box', a, {at: 50}); }, 'give', 'another');
throws('pause(-3) throws', () => base().pause(-3), 'pause', '-3');
// pose takes (values, options): timing in the second argument is right, in the values is the mistake (it used to throw both ways)
ok('pose(fn, {dur}) takes its timing option', (() => { try { base().pose((u, _t, _f) => ({neck: u.neck + 5}), {dur: 4}).frame(60); base().pose({neck: 5}, {dur: 4}).frame(60); return true; } catch { return false; } })());
throws('pose with dur among the values throws', () => base().pose({neck: 5, dur: 4} as never), 'pose', 'dur');
throws('at(NaN) throws', () => base().at(NaN), 'at(', 'frame');
throws('after(NaN) throws', () => base().after(NaN), 'after(');

console.log(`strict: ${passed} passed, ${fails.length} failed`);
// One line per call and reason, with how many argument lists and one example.
const groups = new Map<string, {n: number; first: string}>();
for (const m of fails) {
  const key = m.replace(/\(.*?\): /, ': ').slice(0, 200), g = groups.get(key);
  if (g) g.n++; else groups.set(key, {n: 1, first: m});
}
for (const [, g] of groups) console.log(`FAIL x${g.n} ${g.first.slice(0, 230)}`);
if (fails.length) process.exit(1);
