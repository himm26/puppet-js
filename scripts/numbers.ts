// Numbers test: drives characters the way a scene does and checks what the per-frame function returns (joint
// positions, pose angles, hand shape, contacts, held things). Only the public scene API and frame() are used.
//   run:        scripts/numbers.sh            (also run by scripts/check.sh; exits 1 when a test fails)
//   re-record:  scripts/numbers.sh record     (after a change that is meant to move the numbers; commit the JSON)
// Add a test: write a scene in `scenes` (name -> script, plus the frames to record) to pin today's numbers, or call
// `same(name, scriptA, scriptB, frames, tol)` in `checks` to assert two scripts give the same frames within a
// tolerance. A failure names the scene, the frame and the number (e.g. "wristR.s[0]") that moved.

import {readFileSync, writeFileSync, existsSync} from 'fs';
import {character, Character, Frame, defineMove, JOIN_FIELDS, STRIDE_SIDED} from '../src/motion/timeline';
import {listBeats} from '../src/motion/beats';
import {calmJump, heavyWalk, tiresMidWalk} from '../playground/beatExamples';
import {ledgeBoxCurb, flatLedgeDrop, otherShapes} from '../playground/groundExamples';
import {JUMP_BEATS} from '../src/motion/actions/jump';
import type {StrideTime} from '../src/motion/timeline';
import type {Pose} from '../src/body/pose';
import {stir} from '../playground/stirMove';
import {simpleWave, simpleDrink} from '../playground/simpleMoves';
import {moves, moveList, ground, block, ramp, stairs, camera} from '../src/index';
import type {Ground} from '../src/index';
const namedWave = moves.wave, namedDrink = moves.drink;
import {kai} from '../characters/kai';
import {stage, things as reachThings, shelfBoxTable} from '../playground/reachExamples';
import {leela} from '../characters/leela';
import {mira} from '../characters/mira';
import {neck} from '../src/draw/clothes/torso';
import {shoe} from '../src/draw/clothes/shoes';
import {craniumR} from '../src/types';
import {personHeight} from '../src/body/skeleton';
import {listControls, controls} from '../src/motion/controls';
import {brokenLinks, llmsTxt} from './onboarding';
import {gripOf, heldIn, gripHand, Grip, Thing, placeHolding} from '../src/draw/grips';
import {pointIn, shapeOf} from '../src/draw/points';
import {handFrame} from '../src/draw/hand';
import {Character as Drawn} from '../src/draw/Character';
import {onThing} from '../src/motion/actions/pair';
import {box, tray} from '../playground/twoHandedThings';
import {cup as realCup} from '../playground/Reel';

import {forgetWarnings} from '../src/motion/spellings';
import {proofCharacters as followProofs} from '../playground/FollowProof';
import {proofCharacters as withProofs} from '../playground/WithProof';
import {proofCharacters as pairProofs} from '../playground/TwoHandedProof';
import {checkMove, checkJump, checkGait, formatBeats, formatReport, footError, FOOT_TOL, quietReport, quietFacts, deltaReport, factFrames} from './checkMove';
import {checkScenes} from '../playground/checkScenes';
import {SCENES as reachScenes, things as proofThings} from '../playground/ReachProof';
import {GroundOutline, profile, edges3} from '../src/draw/GroundOutline';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {JumpOpts, GaitOpts} from '../src/motion/timeline';

type Flat = Record<string, number | string>;
const DATA = 'scripts/numbers.frames.json', DIGITS = 4;
const kaiAt = (f = 0) => character(kai, {facing: 30, place: {x: 600, y: 900, scale: 60}}).at(f);

/** Every number in a frame, by path: rig.j.wristR.0, pose.armR.to.1, held.R, contacts.0.press ... */
export const flatten = (fr: Frame): Flat => {
  const out: Flat = {};
  const walk = (v: unknown, path: string) => {
    if (typeof v === 'number') out[path] = +v.toFixed(DIGITS);
    else if (typeof v === 'string') out[path] = v;
    else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}.${i}`));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  const {rig, pose, face, contacts, held, by, level, ground, sway, bounce} = fr;
  walk({j: rig.j, s: rig.s}, 'rig'); walk(pose, 'pose'); walk(face, 'face'); walk(contacts, 'contacts');
  walk({held, by, level, ground, sway, bounce}, 'misc');
  return out;
};

/** The first differences between two flat frames beyond tol: [path, a, b]. */
const diff = (a: Flat, b: Flat, tol: number) => {
  const bad: [string, unknown, unknown][] = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k], y = b[k];
    if (typeof x === 'number' && typeof y === 'number' ? Math.abs(x - y) > tol : x !== y) bad.push([k, x, y]);
  }
  return bad;
};
const fmt = (name: string, f: number, bad: [string, unknown, unknown][]) =>
  `${name} frame ${f}: ${bad.length} numbers moved, first: ${bad.slice(0, 3).map(([k, a, b]) => `${k} ${a} -> ${b}`).join('; ')}`;

const fails: string[] = [];
let passed = 0;
const report = (msg: string | null) => { if (msg) fails.push(msg); else passed++; };

/** Assert two scripts give the same frames within tol (numbers, same held things). */
export const same = (name: string, a: Character, b: Character, frames: number[], tol = 1e-3) => {
  for (const f of frames) {
    const bad = diff(flatten(a.frame(f)), flatten(b.frame(f)), tol);
    report(bad.length ? fmt(name, f, bad) : null);
  }
};

// Scenes whose frames are recorded: name -> [script, frames to record].
const scenes: Record<string, [Character, number[]]> = {
  'arm by target': [kaiAt().arm('R', {to: [0.9, 0.1, 0.4], space: 'chest'}).arm('L', {to: [0.5, -0.4, -0.2], space: 'hip'}), [0, 10, 20, 40]],
  'arm by angles': [kaiAt().arm('R', {up: 80, bend: 60, out: 15}).arm('L', {up: 30, bend: 20}), [0, 10, 20, 40]],
  'arm as a function of time': [kaiAt(10).arm('R', (t) => ({to: [0.62 + 0.08 * Math.cos(t / 5), -0.55, -0.18 + 0.08 * Math.sin(t / 5)], space: 'chest', hand: 'grip', exact: true})), [5, 12, 20, 33, 50]],
  'arm holding a thing': [kaiAt().arm('R', {to: [0.7, -0.2, 0.2], space: 'chest', hand: 'hold', held: 'cup', by: 'handle', level: 1}), [0, 20, 40]],
  'hand shape changes': [kaiAt().arm('L', {to: [0.9, 0.15, 0.35], space: 'chest'}).at(10).hand('L', {shape: {curl: {index: [0, 2, 0], middle: [90, 95, 60]}, thumb: {opp: 0.8, bend: [30, 30]}}}).at(40).hand('L', {pose: 'fist', wrist: 20}), [0, 12, 20, 45, 60]],
  'pose on top of a walk': [kaiAt().walk({steps: 6}).at(20).pose({spine: 12}).at(30).every((p, f) => ({...p, chest: p.chest + (f - 30) / 4})), [0, 15, 25, 35, 60]],
  // Plan 2: built-in moves split into beats must keep these frames exactly when nothing is overridden.
  'jump': [kaiAt(5).jump(), [0, 8, 14, 18, 24, 30, 36, 44, 60, 80]],
  'jump high and forward, light': [character(kai, {facing: 30, weight: 0.1, place: {x: 600, y: 900, scale: 60}}).at(5).jump({height: 1.8, forward: 1.2}), [0, 8, 14, 20, 28, 36, 44, 60, 80]],
  'jump heavy': [character(kai, {facing: 30, weight: 0.9, place: {x: 600, y: 900, scale: 60}}).at(5).jump({height: 0.6}), [0, 10, 18, 26, 34, 44, 60, 80]],
  'walk start, stride, stop': [kaiAt().walk({steps: 6}), [0, 6, 12, 25, 40, 55, 70, 90, 110, 130]],
  'walk brisk turning to a spot': [kaiAt().walk({speed: 'brisk', facing: 80, to: [300, 0]}), [0, 10, 30, 50, 80, 110, 140]],
  'run, change pace, stop': [kaiAt().run({steps: 8}).at(30).run({speed: 'sprint', steps: 6}), [0, 8, 20, 35, 50, 65, 80, 100, 120]],
  'run brake': [kaiAt().run({speed: 'sprint'}).at(40).stand(), [0, 20, 40, 45, 50, 60, 75, 90]],
  'look': [kaiAt().look({yaw: 25, pitch: 10}, {head: 0.5, dur: 20}).at(40).look('camera').at(80).look(null), [0, 10, 25, 50, 90]],
};

const record = process.argv[2] === 'record';
const saved: Record<string, Record<number, Flat>> = existsSync(DATA) ? JSON.parse(readFileSync(DATA, 'utf8')) : {};
const fresh: typeof saved = {};
for (const [name, [script, frames]] of Object.entries(scenes)) {
  fresh[name] = {};
  for (const f of frames) {
    const now = fresh[name][f] = flatten(script.frame(f));
    if (record) continue;
    const was = saved[name]?.[f];
    report(!was ? `${name} frame ${f}: nothing recorded (run: scripts/numbers.sh record)` : (bad => bad.length ? fmt(name, f, bad) : null)(diff(was, now, 1e-3)));
  }
}

// Checks between two scripts (later tickets add theirs here).
const checks = () => {
  same('arm fixed = arm function', kaiAt().arm('R', {to: [0.9, 0.1, 0.4], space: 'chest'}), kaiAt().arm('R', () => ({to: [0.9, 0.1, 0.4], space: 'chest'})), [0, 8, 20, 40]);
};
checks();

// ---- Control list (ticket 02) ----
const controlListChecks = () => {
  const up = () => kaiAt().arm('R', {up: 80, bend: 60});
  // A function form that hands back what is underneath continues exactly from the move before it.
  same('arm function gets underneath', up().at(60).arm('R', {up: 80, bend: 60}), up().at(60).arm('R', (u, _t, _f) => u), [50, 60, 61, 75, 100]);
  // Pose and hand functions get what the body does underneath (not an earlier pose call, which a new one replaces).
  same('hand function gets underneath', kaiAt().arm('R', {up: 40, bend: 30, hand: 'fist'}).at(60).hand('R', {pose: 'fist', wrist: 0}), kaiAt().arm('R', {up: 40, bend: 30, hand: 'fist'}).at(60).hand('R', (h, _t, _f) => ({pose: h.pose, wrist: h.wrist})), [50, 60, 75, 100]);
  same('pose function gets underneath', kaiAt().pose({spine: 12}), kaiAt().pose((p, _t, _f) => ({spine: p.spine + 12 - p.spine})), [5, 20, 40, 60]);
  same('look function = fixed look', kaiAt().look({yaw: 25, pitch: 10}), kaiAt().look((_u, _t, _f) => ({yaw: 25, pitch: 10})), [0, 10, 25, 50]);
  // Starting from underneath and adding to it moves smoothly: no jump across the call.
  const sm = up().at(60).arm('R', (u, t, _f) => ({...u, bend: (u as {bend: number}).bend + t}));
  const step = (f: number) => { const a = flatten(sm.frame(f)), b = flatten(sm.frame(f + 1)); return Math.max(...Object.keys(a).filter((k) => typeof a[k] === 'number').map((k) => Math.abs((b[k] as number) - (a[k] as number)))); };
  report(Math.max(...[58, 59, 60, 61, 62].map(step)) < 8 ? null : 'arm function from underneath jumps at its call');
  // The old arm form (time, frame) gives the frames it always gave, and warns once.
  const said: string[] = [], log = console.warn;
  console.warn = (m: string) => { said.push(m); };
  forgetWarnings();
  const old = (t: number) => ({to: [0.6, -0.4 + 0.05 * Math.sin(t / 6), -0.2] as [number, number, number], space: 'chest' as const});
  same('old arm form = new arm form', kaiAt().arm('R', old), kaiAt().arm('R', (_u, t, _f) => old(t)), [0, 10, 20, 40]);
  console.warn = log;
  report(said.length === 1 && /deprecated/.test(said[0]) && /underneath, t, f/.test(said[0]) ? null : `old arm form should warn once naming the new form, got ${said.length}`);
  // The list can be read at run time, every entry complete.
  const list = listControls();
  report(['arm', 'hand', 'pose', 'look'].every((n) => list.some((c) => c.name === n)) && list.every((c) => Object.values(c.info).every((v) => v.length > 0)) ? null : 'control list incomplete');
};
controlListChecks();

// ---- Named moves (defineMove, .do) ----
{
  const armPt = [0.9, 0.1, 0.4] as [number, number, number];
  const reach = defineMove('t04reach', (c, side: 'L' | 'R') => { c.arm(side, {to: armPt, space: 'chest'}); }, {length: 40});
  const holdUp = defineMove('t04holdUp', (c) => { c.arm('R', {to: armPt, space: 'chest'}); });
  const lowL = defineMove('t04lowL', (c) => { c.arm('L', {to: [0.5, -0.4, -0.2], space: 'hip'}); }, {length: 30});
  const both = defineMove('t04both', (c) => { c.do(reach, 'R').do(lowL); }, {length: 70});
  const legs = (fr: Frame): Flat => Object.fromEntries(Object.entries(flatten(fr)).filter(([k]) => /^rig\.j\.(hip|knee|ankle|heel|toe|foot)/.test(k)));
  const at = (g: Character, f: number) => flatten(g.frame(f));
  const frames = [0, 10, 25, 40, 55, 70, 90, 120];
  // A recipe writes the same keys as the scene would, at the call's frame.
  same('named move = the calls by hand', kaiAt(10).do(reach, 'R'), kaiAt(10).arm('R', {to: armPt, space: 'chest'}).at(50).rest('R'), frames);
  // A move with a length moves the cursor by it, so b starts where a ends.
  same('do(a).do(b) chains at the length', kaiAt(0).do(reach, 'R').do(lowL), kaiAt(0).arm('R', {to: armPt, space: 'chest'}).at(40).rest('R').arm('L', {to: [0.5, -0.4, -0.2], space: 'hip'}).at(70).rest('L'), frames);
  same('a move inside a move', kaiAt(0).do(both), kaiAt(0).do(reach, 'R').do(lowL), frames);
  report(kaiAt(5).do(reach, 'L').cursor === 45 ? null : 'a move with a length leaves the cursor at its end');
  // Without a length: holds until replaced, the cursor stays.
  same('no length holds', kaiAt(0).do(holdUp), kaiAt(0).arm('R', {to: armPt, space: 'chest'}), [0, 20, 60, 200]);
  report(kaiAt(5).do(holdUp).cursor === 5 ? null : 'a move without a length leaves the cursor where it was');
  same('no length: replaced by rest', kaiAt(0).do(holdUp).at(50).rest('R'), kaiAt(0).arm('R', {to: armPt, space: 'chest'}).at(50).rest('R'), [20, 60, 90]);
  // The end blends back to Underneath: after the blend the body is what it would have been without the move.
  same('end hands back to Underneath', kaiAt(0).do(reach, 'R'), kaiAt(0), [80, 120]);
  // keep holds the last pose.
  same('keep holds the last pose', kaiAt(0).do(reach.keep(), 'R'), kaiAt(0).arm('R', {to: armPt, space: 'chest'}), [20, 60, 100, 200]);
  report(at(kaiAt(0).do(reach.keep(), 'R'), 100)['pose.armR.to.0'] !== at(kaiAt(0), 100)['pose.armR.to.0'] ? null : 'keep: the arm should not go back');
  // Parts a move did not set stay Underneath: a stir during a walk leaves the legs as the walk alone.
  const walk = () => kaiAt(0).walk({steps: 8});
  for (const f of [10, 30, 60, 90]) {
    const bad = diff(legs(walk().do(stir, 'R', 2).frame(f)), legs(walk().frame(f)), 1e-6);
    report(bad.length ? `a stir during a walk moved the legs at frame ${f}` : null);
  }
  // The method form (type declaration in playground/stirMove.ts) is the same call.
  same('method form = do', kaiAt(0).stir('R', 2), kaiAt(0).do(stir, 'R', 2), frames);
  // Newest wins on a channel, named and built-in alike, blended.
  same('built-in after named takes over', kaiAt(0).do(holdUp).at(60).wave('R'), kaiAt(0).arm('R', {to: armPt, space: 'chest'}).at(60).wave('R'), [30, 62, 75, 100, 130]);
  same('named after built-in takes over', kaiAt(0).wave('R').at(60).do(holdUp), kaiAt(0).wave('R').at(60).arm('R', {to: armPt, space: 'chest'}), [30, 62, 75, 100, 130]);
  report(at(kaiAt(0).wave('R').at(30).do(holdUp), 120)['pose.armR.to.0'] === at(kaiAt(0).arm('R', {to: armPt, space: 'chest'}), 120)['pose.armR.to.0'] ? null : 'a later named move should take over the arm from a wave');
  // Wrong arguments are rejected by the type check (never run).
  const typed = () => {
    // @ts-expect-error side must be 'L' | 'R'
    kaiAt().do(reach, 'up');
    // @ts-expect-error missing the side
    kaiAt().do(reach);
    kaiAt().do(stir, 'L', 4);
  };
  void typed;
}

// ---- Checking a move (ticket 08): the report over frame() ----
{
  const near = [0.9, 0.1, 0.4] as [number, number, number], far = [3, 0.1, 0.4] as [number, number, number];
  const reachNear = defineMove('t08near', (c) => { c.arm('R', {to: near, space: 'chest', exact: true}); }, {length: 60});
  const reachFar = defineMove('t08far', (c) => { c.arm('R', {to: far, space: 'chest', exact: true}); }, {length: 60});
  const keeper = defineMove('t08keeper', (c) => { c.arm('L', {up: 40, bend: 30}); }, {length: 30, keep: true});
  const opts = {from: 0, to: 100, tol: 0.05};
  // A target the arm can reach is not missed; the report still says what the move held and when it handed back.
  const ok = checkMove(() => kaiAt(0).do(reachNear), opts);
  report(ok.misses.length === 0 ? null : `reachable target reported as missed: ${JSON.stringify(ok.misses)}`);
  report(ok.moves.length === 1 && ok.moves[0].name === 't08near' && ok.moves[0].channels.join() === 'armR' && ok.moves[0].handedBack === 60 ? null : `move record wrong: ${JSON.stringify(ok.moves)}`);
  // An unreachable target is missed by about the distance the arm falls short, from the frame it is meant to be there.
  const bad = checkMove(() => kaiAt(0).do(reachFar), opts);
  const m = bad.misses[0];
  report(m && m.side === 'R' && m.worst > 1 && m.worst < 3 && m.worstFrame >= 20 && m.worstFrame <= 60 ? null : `unreachable target not reported: ${JSON.stringify(bad.misses)}`);
  // A kept move is never handed back; a built-in move reports its misses too (a wave aims at nothing it can miss).
  report(checkMove(() => kaiAt(0).do(keeper), opts).moves[0].handedBack === null ? null : 'a kept move should not report a hand-back');
  report(checkMove(() => kaiAt(0).wave('R'), opts).misses.length === 0 ? null : 'a wave has no target to miss');
  report(checkMove(() => kaiAt(0).arm('R', {to: far, space: 'chest', exact: true}), opts).misses.length === 1 ? null : 'a built-in arm call is checked like a named move');
  // A pole the scene set is the scene's own aim: it is still checked. Only the solver's blend-time poles are skipped.
  report(checkMove(() => kaiAt(0).arm('R', {to: far, space: 'chest', pole: [-0.4, -1, -1], exact: true}), opts).misses.length === 1 ? null : 'a target with a pole the scene set is checked too');
  report(checkMove(() => kaiAt(0).do(namedDrink, 'R'), {from: 0, to: 120, tol: 0.05}).misses.length === 0 ? null : 'the blend of a named drink is not a miss');
}
// ---- Unknown names throw (ticket 03): the message holds the given value, the allowed list, the nearest match, the call and frame.
const throws = (name: string, fn: () => unknown, parts: string[]) => {
  try { fn(); report(`${name}: did not throw`); } catch (e) {
    const m = (e as Error).message, missing = parts.filter((p) => !m.includes(p));
    report(missing.length ? `${name}: message "${m}" lacks ${missing.map((x) => JSON.stringify(x)).join(', ')}` : null);
  }
};
throws('unknown face', () => kaiAt(25).face('hapy'), ["face() at frame 25", '"hapy"', "Did you mean 'happy'?", "'tired'", "'neutral'"]);
throws('unknown mood', () => kaiAt(7).mood('tird' as 'tired'), ['mood() at frame 7', '"tird"', "Did you mean 'tired'?", "'alert'", "'heavy'"]);
throws('unknown mood on a walk', () => kaiAt().walk({steps: 2, mood: 'sleepy' as 'tired'}), ['mood()', '"sleepy"', "'heavy'"]);
throws('unknown side in hold', () => kaiAt(12).hold('Q' as 'L', 'phone'), ['hold() at frame 12', '"Q"', "Allowed sides: 'L', 'R'."]);
throws('unknown side in arm', () => kaiAt().arm('righ' as 'R', {up: 10, bend: 10}), ['arm()', '"righ"', "Did you mean 'R'?"]);
throws('unknown side in rest', () => kaiAt().rest('lefft' as 'L'), ['rest()', "Did you mean 'L'?"]);
throws('unknown side in shipped wave', () => kaiAt(5).do(namedWave, 'Q' as 'L'), ['wave()', '"Q"']);
throws('unknown side in shipped drink', () => kaiAt(5).do(namedDrink, 'Q' as 'L'), ['drink()', '"Q"']);
const cup = {draw: null, grips: {handle: {} as Grip, rim: {} as Grip}};
throws('unknown grip', () => gripOf({thing: cup, by: 'hndle'}, 1), ['hold()', '"hndle"', "Did you mean 'handle'?", "'rim'"]);
throws('unknown speed', () => kaiAt().walk({steps: 2, speed: 'swift' as 'walk'}), ['walk()', '"swift"', "'brisk'"]);
report(kaiAt().face('happy').frame(30).face.smile > 0.5 ? null : 'known face still works');
{
  const said: string[] = [], log = console.warn;
  console.warn = (m: string) => { said.push(m); };
  forgetWarnings();
  kaiAt().arm('R', ((t: number) => ({up: t})) as never).frame(20);
  console.warn = log;
  report(said.some((m) => /declares all three parameters, with no defaults or rest/.test(m)) ? null : 'the old-form warning states the rule for telling the two function forms apart');
}
// ---- Review fixes: held things, grips, hand poses and speeds name the call and its scene frame ----
throws('unknown held thing', () => heldIn(kaiAt(0).hold('R', 'cupp').frame(40), {cup}), ['heldIn()', '"cupp"', "Did you mean 'cup'?", "Allowed things: 'cup'"]);
throws('unknown grip names the hold call and frame', () => gripOf(heldIn(kaiAt(12).hold('R', 'cup', {by: 'hndle'}).frame(40), {cup}).R!, 1), ['hold() at frame 12', '"hndle"', "Did you mean 'handle'?"]);
throws('unknown grip through drink', () => gripOf(heldIn(kaiAt(8).drink('R', 'cup', {by: 'rimm'}).frame(40), {cup}).R!, 1), ['drink() at frame 8', '"rimm"', "Did you mean 'rim'?"]);
throws('unknown hand pose', () => kaiAt(14).hand('R', {pose: 'fisst' as 'fist'}), ['hand() at frame 14', '"fisst"', "Did you mean 'fist'?", "'point'"]);
throws('unknown hand pose in arm', () => kaiAt(6).arm('R', {up: 10, bend: 10, hand: 'opn' as 'open'}), ['arm() at frame 6', '"opn"', "Did you mean 'open'?"]);
throws('unknown speed names the frame', () => kaiAt(30).walk({steps: 2, speed: 'swift' as 'walk'}), ['walk() at frame 30', '"swift"']);
throws('unknown run speed', () => kaiAt(31).run({steps: 2, speed: 'swift' as 'jog'}), ['run() at frame 31', '"swift"']);

// ---- One word per idea (ticket 05): old spellings give the same frames and warn once, naming the new one ----
const spellings = () => {
  const said: string[] = [], log = console.warn;
  console.warn = (m: string) => { said.push(m); };
  forgetWarnings();
  const spot: [number, number] = [640, 900];
  const pairs: [string, () => Character, () => Character][] = [
    ['side right', () => kaiAt().wave('right'), () => kaiAt().wave('R')],
    ['side left on arm', () => kaiAt().arm('left', {up: 60, bend: 30}), () => kaiAt().arm('L', {up: 60, bend: 30})],
    ['look right', () => kaiAt().look('right'), () => kaiAt().look('R')],
    ['stand at', () => kaiAt().stand({at: spot} as never), () => kaiAt().stand({to: spot})],
  ];
  for (const [name, old, now] of pairs) same(`spelling: ${name}`, old(), now(), [0, 10, 25, 45]);
  console.warn = log;
  const mentions = (re: RegExp) => said.filter((m) => re.test(m)).length;
  for (const [what, re] of [['right', /'right' is now 'R'/], ['left', /'left' is now 'L'/], ['stand at', /stand\(\{at\}\) is now stand\(\{to\}\)/]] as const)
    report(mentions(re) === 1 ? null : `spelling: '${what}' warned ${mentions(re)} times, expected once naming the new spelling`);
};
spellings();

// ---- Quality proof (ticket 07): named wave and drink match the built-in ones, over the move and its hand-back ----
{
  const dev = process.env.PROOF_DEV; // PROOF_DEV=1 prints how far each pair is
  /** The biggest difference over frames in a joint's position (head heights) and in a pose angle (degrees). */
  const worst = (name: string, a: Character, b: Character, frames: number[], tolJ: number, tolA: number) => {
    let wj = 0, wa = 0, at = '', ata = '';
    for (const f of frames) {
      const x = flatten(a.frame(f)), y = flatten(b.frame(f));
      for (const k of Object.keys(x)) {
        // A number missing on one side counts as 0 (a hand's `face` is left out when unset).
        const d = typeof x[k] === 'string' || typeof y[k] === 'string' ? (x[k] === y[k] ? 0 : 99) : Math.abs(((x[k] as number) ?? 0) - ((y[k] as number) ?? 0));
        if (k.startsWith('rig.j.')) { if (d > wj) { wj = d; at = `${k}@${f}`; } } else if (k.startsWith('pose.') && d > wa) { wa = d; ata = `${k}@${f}`; }
      }
    }
    if (dev) console.log(`${name}: joints ${wj.toFixed(4)} (${at}), angles ${wa.toFixed(3)} (${ata})`);
    report(wj <= tolJ && wa <= tolA ? null : `${name}: joints off by ${wj.toFixed(4)} at ${at} (allowed ${tolJ}), angles by ${wa.toFixed(3)} at ${ata} (allowed ${tolA})`);
  };
  const span = (a: number, b: number, n = 2) => Array.from({length: Math.floor((b - a) / n) + 1}, (_, i) => a + i * n);
  // A function form gets what is underneath at each frame, not just at the call: handing it back rides a walk's swing.
  const w1 = () => kaiAt(0).walk({steps: 14});
  worst('function form gets underneath at each frame', w1(), w1().at(20).arm('R', (u, _t, _f, _at) => u), [10, 30, 45, 60, 80, 100], 0.01, 0.1);
  const wave = (name: string, a: Character, b: Character, call: number, upto: number, rise: [number, number]) => {
    worst(name + ' (rise)', a, b, span(call - 4, call + 14), ...rise);
    worst(name + ' (wave and hand-back)', a, b, span(call + 14, upto), 0.002, 0.1);
  };
  wave('wave standing', kaiAt(10).wave('R'), kaiAt(10).do(namedWave, 'R'), 10, 120, [0.002, 0.1]);
  wave('wave left, 2 times', kaiAt(10).wave('L', {times: 2}), kaiAt(10).do(namedWave, 'L', 2), 10, 120, [0.002, 0.1]);
  // The drink ends holding the cup low, as the built-in one does; handing the arm back is a rest.
  const drink = (name: string, a: Character, b: Character, call: number, upto: number, rise: [number, number]) => {
    worst(name + ' (rise)', a, b, span(call - 4, call + 14), ...rise);
    worst(name + ' (drink and hand-back)', a, b, span(call + 14, upto), 0.002, 0.1);
  };
  drink('drink standing', kaiAt(10).drink('R').at(120).rest('R'), kaiAt(10).do(namedDrink, 'R').at(120).rest('R'), 10, 200, [0.002, 0.1]);
  drink('drink left, by the handle', kaiAt(10).drink('L', 'cup', {by: 'handle'}), kaiAt(10).do(namedDrink, 'L', 'cup', {by: 'handle'}), 10, 200, [0.002, 0.1]);
  drink('drink at a different spot', kaiAt(10).drink('R', 'cup', {at: [0.5, -0.4, 0.1]}), kaiAt(10).do(namedDrink, 'R', 'cup', {at: [0.5, -0.4, 0.1]}), 10, 140, [0.002, 0.1]);
  drink('drink during a walk', kaiAt(0).walk({steps: 14}).at(20).drink('R').at(150).rest('R'), kaiAt(0).walk({steps: 14}).at(20).do(namedDrink, 'R').at(150).rest('R'), 20, 220, [0.002, 0.1]);
  wave('wave during a walk', kaiAt(0).walk({steps: 14}).at(20).wave('R'), kaiAt(0).walk({steps: 14}).at(20).do(namedWave, 'R'), 20, 160, [0.002, 0.1]);
}

// ---- Good blending by default (ticket 10): the simple versions keep the palm near the built-in's, move and hand-back ----
{
  /** The worst distance between the two scripts' hands over frames (head heights), printed. */
  const palmGap = (name: string, side: 'L' | 'R', a: Character, b: Character, frames: number[], tol: number) => {
    const key = side === 'L' ? 'handL' : 'handR';
    let worst = 0, at = 0;
    for (const f of frames) {
      const p = a.frame(f).rig.j[key], q = b.frame(f).rig.j[key];
      const d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      if (d > worst) { worst = d; at = f; }
    }
    console.log(`palm gap ${name}: ${worst.toFixed(3)} at frame ${at}`);
    report(worst <= tol ? null : `${name}: palm ${worst.toFixed(3)} head heights from the built-in at frame ${at} (allowed ${tol})`);
  };
  // The aim is 0.05. The worst gaps (printed above) are 0.2 to 0.35 at the fastest frames of the rise and the return,
  // where the hand moves about a head height a frame, so a third of a frame off; this guards against getting worse.
  const GAP = 0.4;
  const upto = (a: number, b: number) => Array.from({length: b - a + 1}, (_, i) => a + i);
  const walk = () => kaiAt(0).walk({steps: 14});
  palmGap('simple wave standing', 'R', kaiAt(10).wave('R'), kaiAt(10).do(simpleWave, 'R'), upto(10, 120), GAP);
  palmGap('simple wave during a walk', 'R', walk().at(20).wave('R'), walk().at(20).do(simpleWave, 'R'), upto(20, 160), GAP);
  palmGap('simple drink standing', 'R', kaiAt(10).drink('R').at(120).rest('R'), kaiAt(10).do(simpleDrink, 'R').at(120).rest('R'), upto(10, 200), GAP);
  palmGap('simple drink during a walk', 'R', walk().at(20).drink('R').at(150).rest('R'), walk().at(20).do(simpleDrink, 'R').at(150).rest('R'), upto(20, 220), GAP);
}

// ---- Shipped moves (ticket 11): promoted into the library, listed with arguments and a description, no clash with wave()/drink() ----
{
  const list = moveList();
  report(list.map((m) => m.name).join() === 'moves.wave,moves.drink,moves.pickUp,moves.putDown,moves.press,moves.write,moves.unlock' ? null : `shipped move list is ${list.map((m) => m.name).join()}`);
  report(list.every((m) => m.args && m.about) ? null : 'every shipped move lists its arguments and a description');
}

// ---- Range errors (ticket 06): out-of-range values throw with control, value, range, call and frame; in-range frames unchanged ----
{
  throws('arm up too big', () => kaiAt(25).arm('R', {up: 200, bend: 10}), ['arm() at frame 25', 'up', '200', '-30..180']);
  throws('arm bend negative', () => kaiAt().arm('L', {up: 10, bend: -5}), ['arm()', 'bend', '-5', '0..150']);
  throws('arm level', () => kaiAt().arm('R', {up: 10, bend: 10, level: 2}), ['arm()', 'level', '2', '0..1']);
  throws('arm function names the frame', () => kaiAt(10).arm('R', (_u, t, _f) => ({up: 10 * t, bend: 10})).frame(40), ['arm() at frame', 'up', '-30..180']);
  throws('hand wrist', () => kaiAt(3).hand('R', {wrist: 90}), ['hand() at frame 3', 'wrist', '90', '-60..60']);
  throws('hand finger curl', () => kaiAt().hand('R', {shape: {curl: {index: [0, 0, 200]}}}), ['hand()', 'curl', '200', '0..110']);
  throws('hand function', () => kaiAt().hand('R', (_h, t, _f) => ({wrist: t})).frame(100), ['hand() at frame', 'wrist', '-60..60']);
  throws('look head share', () => kaiAt().look('camera', {head: 3}), ['look()', 'head', '3', '0..1']);
  same('in range = as before', kaiAt().arm('R', {up: 180, bend: 150, out: -30}).hand('R', {wrist: 60}), kaiAt().arm('R', () => ({up: 180, bend: 150, out: -30})).hand('R', () => ({wrist: 60})), [0, 10, 30]);
}

// ---- Review fixes: one channel map (a named move reads it), the face goes back to what was under the move ----
{
  // A throwaway control with only its entry (methods + release) is seen by a named move and handed back, with no edits in moves.ts.
  const proto = Character.prototype as unknown as Record<string, unknown>, reg = controls as unknown as Record<string, unknown>;
  const handed: string[] = [];
  reg.zap = {methods: {zap: 'none'}, sided: false, release: (_c: unknown, _s: unknown, start: number) => { handed.push('zap@' + start); }};
  proto.zap = function (this: Character) { return this; };
  const zapper = defineMove('zapper', (c) => { (c as unknown as {zap(): void}).zap(); }, {length: 20, method: false});
  kaiAt(10).do(zapper);
  delete reg.zap; delete proto.zap;
  report(handed.join() === 'zap@10' ? null : `a control added by its entry alone is handed back by a named move: got ${handed.join() || 'nothing'}`);
  // The face a timed move sets goes back to what the face was before it, not to neutral.
  const tiredFor = defineMove('tiredFor', (c) => { c.face('tired'); }, {length: 40, method: false});
  const smile = (ch: Character, f: number) => ch.frame(f).face.smile;
  report(smile(kaiAt(0).face('happy').at(60).do(tiredFor), 220) > 0.5 ? null : 'the face goes back to the one before the named move (happy), not neutral');
  report(Math.abs(smile(kaiAt(0).at(60).do(tiredFor), 220) - smile(kaiAt(0), 220)) < 1e-6 ? null : 'with no face before, the move hands back to the default face');
}

// ---- Beats in built-in moves (plan 2, ticket 02): jump beat values and lengths ----
{
  // smooth: 0, no life, no automatic anticipation or settle: a key value shows at its beat's frame (over a small
  // constant from the posture, so each value is checked as its change from the plain jump).
  const bare = () => character(kai, {facing: 30, smooth: 0, life: false, place: {x: 600, y: 900, scale: 60}}).at(5);
  const lens = {anticipation: 0, settle: 0, crouch: {dur: 12}, push: {dur: 4}, air: {dur: 20}, land: {dur: 4}, recover: {dur: 18}};
  const plain = () => bare().jump(lens);
  const pose = (g: Character, f: number) => g.frame(f).pose;
  const moved = (g: Character, f: number, k: 'pelvis' | 'spine' | 'chest') => pose(g, f)[k] - pose(plain(), f)[k];
  // A value set on a beat is reached as the beat ends (crouch ends at 5 + 12, land at 5 + 40; built in 38 and 16).
  const tuned = bare().jump({...lens, crouch: {dur: 12, pelvis: 50}, land: {dur: 4, spine: 30}});
  report(Math.abs(moved(tuned, 17, 'pelvis') - 12) < 0.05 ? null : `jump crouch pelvis moved ${moved(tuned, 17, 'pelvis')}, wanted 12 (38 -> 50)`);
  report(Math.abs(moved(tuned, 45, 'spine') - 14) < 0.05 ? null : `jump land spine moved ${moved(tuned, 45, 'spine')}, wanted 14 (16 -> 30)`);
  // Parts not set stay built in: a left-arm value leaves everything but the left arm as the plain jump.
  for (const f of [10, 17, 25, 35, 45, 60]) {
    const a = flatten(bare().jump({...lens, crouch: {dur: 12, armL: {up: -20}}}).frame(f)), b = flatten(plain().frame(f));
    const bad = Object.keys(a).filter((k) => !/armL|wristL|elbowL|shoulderL|handL|fingL|thumbL/.test(k) && typeof a[k] === 'number' && Math.abs((a[k] as number) - (b[k] as number)) > 1e-6);
    report(bad.length ? `a left-arm value moved other parts at frame ${f}: ${bad.slice(0, 3).join(', ')}` : null);
  }
  report(flatten(bare().jump({...lens, crouch: {dur: 12, armL: {up: -20}}}).frame(17))['pose.armL.to.1'] !== flatten(plain().frame(17))['pose.armL.to.1'] ? null : 'a left-arm value did not move the left arm');
  // The built-in lengths given explicitly give the plain jump.
  const flight = (g: Character) => {
    const off: number[] = [];
    for (let f = 0; f < 120; f++) if (g.frame(f).contacts.filter((c) => c.name.startsWith('foot')).every((c) => c.press === 0)) off.push(f);
    return off.length ? [off[0], off[off.length - 1]] : [-1, -1];
  };
  // A longer crouch shifts the push, the flight and the landing by the same frames.
  const [a0, a1] = flight(plain()), [b0, b1] = flight(bare().jump({...lens, crouch: {dur: 16}}));
  report(b0 - a0 === 4 && b1 - a1 === 4 ? null : `a 4-frame longer crouch moved the flight by ${b0 - a0}, ${b1 - a1}`);
  // air: {dur} sets the flight time and keeps the height.
  const [c0, c1] = flight(bare().jump({...lens, air: {dur: 30}}));
  report(c1 - c0 === a1 - a0 + 10 ? null : `air dur 30 flew ${c1 - c0 + 1} frames, wanted ${a1 - a0 + 11}`);
  const top = (g: Character) => Math.max(...Array.from({length: 100}, (_, f) => g.frame(f).pose.root[1]));
  report(Math.abs(top(bare().jump({...lens, air: {dur: 30}})) - top(plain())) < 0.01 ? null : 'air dur changed the height');
  // The peak and the tuck.
  const peak = 5 + 16 + 10;
  // (the chest trails the hips by a frame)
  report(Math.abs(moved(bare().jump({...lens, air: {dur: 20, peak: {chest: 20}}}), peak + 1, 'chest') - 16) < 0.05 ? null : 'air peak chest (4 -> 20) not reached at the top');
  report((pose(bare().jump({...lens, air: {dur: 20, peak: {tuck: 0.1}}}), peak).legL as {to: number[]}).to[1] < (pose(plain(), peak).legL as {to: number[]}).to[1] ? null : 'a smaller tuck should hang the feet lower');
}

// ---- Beats in built-in moves (plan 2, ticket 03): a beat's function form ----
{
  const bare = () => character(kai, {facing: 30, smooth: 0, life: false, place: {x: 600, y: 900, scale: 60}}).at(5);
  const lens = {anticipation: 0, settle: 0, crouch: {dur: 12}, push: {dur: 4}, air: {dur: 20}, land: {dur: 4}, recover: {dur: 18}};
  const frames = [6, 12, 16, 17, 20, 30, 45, 60];
  // Returning nothing new gives the beat as built, values and all.
  same('jump beat function returning {} = the values alone', bare().jump({...lens, crouch: {dur: 12, pelvis: 50, pose: () => ({})}}), bare().jump({...lens, crouch: {dur: 12, pelvis: 50}}), frames, 1e-9);
  // It is called with the beat's own clock, the scene frame and {dur, u}, and underneath holds the values.
  const seen: [number, number, number, number, number][] = [];
  bare().jump({...lens, crouch: {dur: 12, pelvis: 50, pose: (p, t, f, b) => (seen.push([t, f, b.dur, b.u, p.pelvis]), {})}}).frame(16);
  const [t, f, dur, u, pelvis] = seen.find((c) => c[1] === 16) ?? [NaN, NaN, NaN, NaN, NaN];
  report(t === 11 && f === 16 && dur === 12 && Math.abs(u - 11 / 12) < 1e-9 ? null : `beat function got t ${t}, f ${f}, dur ${dur}, u ${u}; wanted 11, 16, 12, ${11 / 12}`);
  report(pelvis > 45 ? null : `beat function underneath pelvis ${pelvis}: the beat's values should be in it (50 at the crouch's end)`);
  // A partial return changes only what it names, and only in its beat.
  const tilted = () => bare().jump({...lens, air: {dur: 20, pose: (p) => ({chest: p.chest + 15})}});
  const plain = () => bare().jump(lens);
  const chest = (g: Character, f: number) => g.frame(f).pose.chest;
  report(Math.abs(chest(tilted(), 31) - chest(plain(), 31) - 15) < 0.05 ? null : 'air function: chest not 15 more in the air');
  // (The arms look ahead at the body to anticipate it, so the frames just before the air may move a little.)
  same('air function leaves the other beats alone', tilted(), plain(), [8, 12, 60, 70], 1e-9);
  report(Math.abs(tilted().frame(31).pose.pelvis - plain().frame(31).pose.pelvis) < 1e-9 ? null : 'air function moved the pelvis');
  // A bare function keeps the built-in length; values and a function together take the given length.
  same('a bare beat function keeps the built-in length', bare().jump({air: () => ({})}), bare().jump(), [10, 20, 30, 40, 60], 1e-9);
  const flightEnd = (g: Character) => { let e = -1; for (let f = 0; f < 120; f++) if (g.frame(f).contacts.every((c) => c.press === 0)) e = f; return e; };
  report(flightEnd(bare().jump({...lens, air: {dur: 30, pose: () => ({})}})) - flightEnd(plain()) === 10 ? null : 'air {dur, pose} should fly 10 frames longer');
}
// ---- Stride values (ticket 04): gait numbers by name, per side, blended mid-walk ----
{
  const plain = () => kaiAt().walk({steps: 12}), frames = [10, 30, 50, 70, 90];
  /** The foot contact track (scene px) of one side over frames. */
  const track = (c: Character, name: string, fs: number[]) => fs.map((f) => c.frame(f).contacts.find((x) => x.name === name)!.at);
  const moved = (a: number[][], b: number[][]) => a.some((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) > 1e-3);
  const fs = Array.from({length: 100}, (_, i) => 10 + i);
  // A set value changes the frames; the same value as the table's own does not.
  const bad = diff(flatten(plain().frame(50)), flatten(kaiAt().walk({steps: 12, stride: {armSwing: 40}}).frame(50)), 1e-3);
  report(bad.length ? null : 'stride armSwing changes the walk frames');
  const rb = diff(flatten(kaiAt().run({steps: 12}).frame(50)), flatten(kaiAt().run({steps: 12, stride: {lean: 30}}).frame(50)), 1e-3);
  report(rb.some(([k]) => k.startsWith('pose.')) ? null : 'stride lean changes the run frames');
  // A per-side value moves only that side: the right foot's track stays the plain walk's, the left one's does not.
  const one = kaiAt().walk({steps: 12, stride: {kneeLift: {L: 0.5, R: 0.11}}});
  report(!moved(track(one, 'footR', fs), track(plain(), 'footR', fs)) ? null : 'kneeLift {L} moved the right foot');
  const lw = fs.map((f) => one.frame(f).rig.j.ankleL[1]), lp = fs.map((f) => plain().frame(f).rig.j.ankleL[1]);
  report(lw.some((y, i) => Math.abs(y - lp[i]) > 1e-3) ? null : 'kneeLift {L} did not lift the left foot');
  // Arms: the left arm only.
  const arm = kaiAt().walk({steps: 12, stride: {armSwing: {L: 40, R: 18}}});
  const wr = (c: Character, k: 'wristL' | 'wristR') => fs.map((f) => c.frame(f).rig.j[k]);
  report(!wr(arm, 'wristR').some((p, i) => p.some((v, j) => Math.abs(v - wr(plain(), 'wristR')[i][j]) > 1e-3)) ? null : 'armSwing {L} moved the right arm');
  report(wr(arm, 'wristL').some((p, i) => p.some((v, j) => Math.abs(v - wr(plain(), 'wristL')[i][j]) > 1e-3)) ? null : 'armSwing {L} did not move the left arm');
  // Changing it mid-walk: planted feet do not slide across the change, and the new value is reached after dur.
  for (const [kind, mid] of [['walk', {contact: 2.6, cadence: 2.4, kneeLift: {L: 0.4, R: 0.2}, footLand: -10}], ['run', {contact: 1.2, cadence: 3.1, heelKick: 0.5}]] as const) {
    const sc = () => (kind === 'walk' ? kaiAt().walk() : kaiAt().run()).at(40);
    const c = kind === 'walk' ? sc().walk({stride: mid as never}) : sc().run({stride: mid as never});
    for (const name of ['footL', 'footR']) {
      let slid = 0;
      for (let f = 20; f < 120; f++) {
        const a = c.frame(f).contacts.find((x) => x.name === name)!, b = c.frame(f + 1).contacts.find((x) => x.name === name)!;
        if (a.press === 1 && b.press === 1) slid = Math.max(slid, Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]));
      }
      report(slid < 0.01 ? null : `${kind} stride change slid the ${name} planted foot by ${slid.toFixed(3)} px`);
    }
  }
  // After dur the blend is done: the arms (which only depend on the phase and the swing) match a walk that had it from the start.
  {
    const mid = kaiAt().walk().at(40).walk({stride: {armSwing: 40, elbow: {L: 50, R: 20}}, dur: 15});
    const from0 = kaiAt().walk({stride: {armSwing: 40, elbow: {L: 50, R: 20}}});
    const arms = (c: Character, f: number) => { const j = c.frame(f).rig.j; return [j.wristL, j.wristR, j.elbowL, j.elbowR].flat().map((v) => +v.toFixed(3)); };
    for (const f of [64, 70, 90]) report(JSON.stringify(arms(mid, f)) === JSON.stringify(arms(from0, f)) ? null : `mid-walk stride not reached after dur at frame ${f}`);
    report(JSON.stringify(arms(mid, 48)) !== JSON.stringify(arms(from0, 48)) ? null : 'mid-walk stride is not blended over dur');
  }
  // The reach: contact length sets how far the hips travel over a planted foot, so a longer contact lengthens each step.
  const stepLen = (c: Character) => { const p = track(c, 'footL', [20, 80, 140]); return Math.hypot(p[2][0] - p[0][0], p[2][1] - p[0][1]); };
  report(stepLen(kaiAt().walk({steps: 30, stride: {contact: 2.6}})) > stepLen(kaiAt().walk({steps: 30})) ? null : 'contact 2.6 gives longer steps than the table');
  // No stride: as before (the pinned scenes above), and a call without one keeps the one set.
  const kept = kaiAt().walk({stride: {armSwing: 40}}).at(40).walk({speed: 'brisk'});
  const lost = kaiAt().walk().at(40).walk({speed: 'brisk'});
  report(diff(flatten(kept.frame(100)), flatten(lost.frame(100)), 1e-3).length ? null : 'a walk call without a stride keeps the earlier stride');
}
// ---- Favour (ticket 05): a shorter stance on one leg ----
{
  const down = (c: Character, name: string, f: number) => c.frame(f).contacts.find((x) => x.name === name)!.press === 1;
  /** Mean frames the foot stays down per step over a stretch. */
  const stance = (c: Character, name: string, a: number, b: number) => {
    let n = 0, run = 0, sum = 0;
    for (let f = a; f < b; f++) {
      if (down(c, name, f)) run++;
      else if (run) { sum += run; n++; run = 0; }
    }
    return n ? sum / n : 0;
  };
  for (const kind of ['walk', 'run'] as const) {
    const mk = (fav?: {side: 'L' | 'R'; amount: number}) => (kind === 'walk' ? kaiAt().walk({favour: fav}) : kaiAt().run({favour: fav}));
    const plain = mk(), l5 = mk({side: 'L', amount: 0.5}), l1 = mk({side: 'L', amount: 1});
    const [p, a5, a1] = [plain, l5, l1].map((c) => stance(c, 'footL', 60, 260));
    report(a5 < p - 0.5 && a1 < a5 - 0.5 ? null : `${kind} favour L: stance ${p.toFixed(1)} -> ${a5.toFixed(1)} -> ${a1.toFixed(1)} should shorten with amount`);
    const pr = stance(plain, 'footR', 60, 260), r5 = stance(l5, 'footR', 60, 260);
    report(Math.abs(pr - r5) < 1.5 ? null : `${kind} favour L changed the right stance (${pr.toFixed(1)} -> ${r5.toFixed(1)})`);
    const mr = mk({side: 'R', amount: 1});
    report(stance(mr, 'footR', 60, 260) < stance(plain, 'footR', 60, 260) - 0.5 ? null : `${kind} favour R did not shorten the right stance`);
    // amount 0 is no favour.
    same(`${kind} favour amount 0 equals none`, mk({side: 'L', amount: 0}), plain, [0, 10, 30, 60, 100, 150], 1e-9);
    // Feet do not slide while planted, favoured or not.
    for (const name of ['footL', 'footR']) {
      let slid = 0;
      for (let f = 0; f < 200; f++) {
        const a = l1.frame(f).contacts.find((x) => x.name === name)!, b = l1.frame(f + 1).contacts.find((x) => x.name === name)!;
        if (a.press === 1 && b.press === 1) slid = Math.max(slid, Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]));
      }
      report(slid < 0.01 ? null : `${kind} favour slid the ${name} planted foot by ${slid.toFixed(3)} px`);
    }
  }
  // Mid-walk it blends over dur without sliding, and reaches the same stance as having it from the start; a call without one keeps it.
  {
    const mid = kaiAt().walk().at(60).walk({favour: {side: 'L', amount: 1}, dur: 30});
    const from0 = kaiAt().walk({favour: {side: 'L', amount: 1}});
    const before = stance(mid, 'footL', 20, 60), after = stance(mid, 'footL', 160, 320);
    report(before > after + 2 && Math.abs(after - stance(from0, 'footL', 160, 320)) < 1 ? null : `mid-walk favour: stance ${before.toFixed(1)} -> ${after.toFixed(1)}`);
    for (const name of ['footL', 'footR']) {
      let slid = 0;
      for (let f = 20; f < 200; f++) {
        const a = mid.frame(f).contacts.find((x) => x.name === name)!, b = mid.frame(f + 1).contacts.find((x) => x.name === name)!;
        if (a.press === 1 && b.press === 1) slid = Math.max(slid, Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]));
      }
      report(slid < 0.01 ? null : `mid-walk favour slid the ${name} planted foot by ${slid.toFixed(3)} px`);
    }
    const kept = kaiAt().walk({favour: {side: 'L', amount: 1}}).at(40).walk({speed: 'brisk'});
    report(stance(kept, 'footL', 140, 300) < stance(kaiAt().walk().at(40).walk({speed: 'brisk'}), 'footL', 140, 300) - 0.5 ? null : 'a call without favour keeps the earlier one');
    // And it goes through the stride's contact: favour on top of a stride contact is shorter than the stride alone.
    const sc = kaiAt().walk({stride: {contact: 2.4}}), sf = kaiAt().walk({stride: {contact: 2.4}, favour: {side: 'L', amount: 1}});
    report(stance(sf, 'footL', 60, 260) < stance(sc, 'footL', 60, 260) - 0.5 ? null : 'favour does not act on the stride contact');
  }
}

// ---- Start and stop beats (ticket 06): the join clips' values and length, and the function form on start, stride, stop ----
{
  const pel = (c: Character, f: number) => c.frame(f).pose.pelvis;
  const maxDiff = (a: Character, b: Character, f0: number, f1: number) => {
    let m = 0, at = -1;
    for (let f = f0; f <= f1; f++) { const d = Math.abs(pel(a, f) - pel(b, f)); if (d > m) [m, at] = [d, f]; }
    return [m, at] as const;
  };
  const diffFrames = (a: Character, b: Character, f0: number, f1: number) => { const o: number[] = []; for (let f = f0; f <= f1; f++) if (Math.abs(pel(a, f) - pel(b, f)) > 1e-3) o.push(f); return o; };
  const same2 = (a: unknown, b: unknown) => JSON.stringify(a, (_k, v) => (typeof v === 'number' ? +v.toFixed(6) : v)) === JSON.stringify(b, (_k, v) => (typeof v === 'number' ? +v.toFixed(6) : v));
  const kinds = {walk: (o: object) => kaiAt().walk({...o}), run: (o: object) => kaiAt().run({...o})};
  // Empty overrides give today's frames.
  for (const kind of ['walk', 'run'] as const) {
    const mk = kinds[kind], fs = [0, 5, 10, 20, 40, 80, 120, 160, 200];
    same(`${kind} start {} / stop {} equal none`, mk({steps: 8, start: {}, stop: {}}), mk({steps: 8}), fs, 1e-9);
    same(`${kind} start at its own length equals none`, mk({steps: 8, start: {dur: kind === 'walk' ? 17 : 21}}), mk({steps: 8}), kind === 'walk' ? [0, 5, 10, 20, 40] : [0, 5, 10], 1e-9);
  }
  // A start value is absolute: reached at its key; untouched values stay as built.
  for (const [kind, key] of [['walk', 9], ['run', 11]] as const) {
    const mk = kinds[kind];
    const a = mk({start: {lean: [undefined, 10]}}), b = mk({start: {lean: [undefined, 0]}}), plain = mk({});
    report(Math.abs(pel(a, key) - pel(b, key) - 6) < 0.3 ? null : `${kind} start lean 10 vs 0 at its key: ${(pel(a, key) - pel(b, key)).toFixed(3)}, want 6`);
    const rest = (c: Character, f: number) => { const p = c.frame(f).pose; return JSON.stringify([p.armL, p.armR, p.pelvis, p.spine, p.head], (_k, v) => (typeof v === 'number' ? +v.toFixed(6) : v)); };
    const drop = mk({start: {hipDrop: [-0.1, -0.1]}});
    report([3, 6, 10, 14].every((f) => rest(drop, f) === rest(plain, f)) ? null : `${kind} start hipDrop moved more than the hips`);
    report(diffFrames(a, plain, 0, 30).length ? null : `${kind} start lean 10 did not change the start`);
    report(diffFrames(a, plain, 40, 80).length === 0 ? null : `${kind} start lean changed frames after the clip`);
    // The first key by a plain number.
    const first = mk({start: {lean: 15}}), first0 = mk({start: {lean: 0}});
    report(Math.abs(pel(first, key - 5) - pel(first0, key - 5)) > 2 ? null : `${kind} start lean as a number did not set the first key`);
  }
  // Every start name moves something.
  for (const name of Object.keys(JOIN_FIELDS)) {
    const v = ({hipDrop: -0.2, hipForward: 0.1, squash: 0.1, stretch: 0.1} as Record<string, number>)[name] ?? 20;
    const c = kaiAt().run({start: {[name]: [v, v]}}), plain = kaiAt().run();
    const moved = [4, 6, 8, 11].some((f) => diff(flatten(c.frame(f)), flatten(plain.frame(f)), 1e-3).length > 0);
    report(moved ? null : `start ${name} moved nothing`);
  }
  // The length: keys scale with it; a longer clip is still going where the plain one is done.
  {
    const long = kaiAt().walk({start: {dur: 60, lean: [10, 10]}}), norm = kaiAt().walk({start: {lean: [10, 10]}});
    report(diffFrames(long, norm, 25, 40).length ? null : 'start dur 60 is not still going at frame 25');
    const a = kaiAt().walk({start: {dur: 34, lean: [undefined, 10]}}), b = kaiAt().walk({start: {dur: 34, lean: [undefined, 0]}});
    report(Math.abs(pel(a, 18) - pel(b, 18) - 6) < 0.05 ? null : 'start dur 34 did not move the second key to frame 18');
  }
  // Stop values: walk stop, run stop and brake each take the same names; the peak is the value set; before the stop nothing changes.
  const stops: [string, (o: object) => Character][] = [
    ['walk stop', (o) => kaiAt().walk({steps: 7, stop: o})],
    ['run stop', (o) => kaiAt().run({steps: 9, stop: o})],
    ['brake', (o) => kaiAt().run({stop: o}).at(100).stand({brake: true})],
  ];
  for (const [name, mk] of stops) {
    const a = mk({lean: 20}), b = mk({lean: 0}), plain = mk({});
    const [m, at] = maxDiff(a, b, 40, 300);
    report(m > 10.5 && m < 13.5 ? null : `${name}: lean 20 vs 0 peaked at ${m.toFixed(2)} (frame ${at}), want about 12`);
    report(diffFrames(a, b, 0, 25).length === 0 ? null : `${name}: a stop value moved the start`);
    report(diffFrames(a, plain, 40, 300).length ? null : `${name}: lean 20 did not change the stop`);
    // A longer stop is still going where the built-in one is done.
    const long = mk({dur: 90, lean: [10, 10]}), norm = mk({lean: [10, 10]});
    const d = diffFrames(long, norm, 40, 300);
    report(d.length && d[d.length - 1] - d[0] > 50 ? null : `${name}: stop dur 90 not longer than the built-in one`);
  }
  // Function forms.
  {
    const seen: {t: number; f: number; dur: number; u: number; pel: number}[] = [];
    const rec = (u: Pose, t: number, f: number, b: {dur: number; u: number}) => { seen.push({t, f, dur: b.dur, u: b.u, pel: u.pelvis}); return {pelvis: 33}; };
    const plain = kaiAt().walk({steps: 7});
    const fnc = kaiAt().walk({steps: 7, start: rec});
    report(fnc.frame(5).pose.pelvis > 30 && fnc.frame(40).pose.pelvis < 10 ? null : 'start function applies for the clip only');
    const s5 = seen.find((x) => x.t === 5)!;
    report(s5 && s5.dur === 17 && Math.abs(s5.u - 5 / 17) < 1e-9 && s5.f === 5 ? null : `start beat info ${JSON.stringify(s5)}`);
    // A bare function keeps the built-in clip; values with a function take the given length and apply under it.
    same('a bare start function keeps the clip as built', kaiAt().walk({steps: 7, start: () => ({})}), plain, [3, 9, 15, 30, 60], 1e-9);
    seen.length = 0;
    const at9 = (v: object) => { seen.length = 0; kaiAt().walk({steps: 7, start: {dur: 40, ...v, pose: rec}}).frame(9); return seen.find((x) => x.t === 9)!; };
    const hi = at9({lean: [20, 20]}), lo = at9({lean: [0, 0]});
    report(hi && hi.dur === 40 ? null : `start {dur, pose} beat dur ${hi?.dur}`);
    report(hi && lo && hi.pel - lo.pel > 11 && hi.pel - lo.pel < 12.5 ? null : `start function underneath: lean 20 vs 0 gave ${(hi.pel - lo.pel).toFixed(2)}, want about 12`);
    const vo = kaiAt().walk({steps: 7, start: {dur: 40, lean: [20, 20], pose: rec}}), pl0 = kaiAt().walk({steps: 7, start: {dur: 40, lean: [20, 20]}});
    report(same2(vo.frame(12).pose.legL, pl0.frame(12).pose.legL) ? null : 'a partial start function return moved the legs');
    // Stop.
    seen.length = 0;
    const st = kaiAt().walk({steps: 7, stop: rec});
    for (let f = 0; f < 260; f++) st.frame(f);
    const inWin = seen.filter((x) => x.f >= 0 && x.t >= 0);
    const us = inWin.map((x) => x.u);
    report(inWin.length > 20 && Math.min(...us) < 0.05 && Math.max(...us) > 0.95 ? null : `stop beat u ran ${Math.min(...us).toFixed(2)}..${Math.max(...us).toFixed(2)} over ${inWin.length} frames`);
    report(st.frame(5).pose.pelvis < 10 && st.frame(inWin[Math.floor(inWin.length / 2)].f).pose.pelvis > 30 ? null : 'stop function applies only during the stop');
    seen.length = 0;
    const st2 = kaiAt().walk({steps: 7, stop: {dur: 50, pose: rec}});
    for (let f = 0; f < 260; f++) st2.frame(f);
    report(seen.length && seen.every((x) => x.dur >= 50) ? null : 'stop {dur: 50, pose} beat dur should be at least 50');
    // Stride: dur is one step cycle, L and R are half a cycle apart and u is L's.
    const cyc: {L: number; R: number; u: number; dur: number}[] = [];
    const sf = kaiAt().walk({stride: (u: Pose, t: number, f: number, b: StrideTime) => { cyc.push({L: b.L, R: b.R, u: b.u, dur: b.dur}); return {pelvis: 11}; }});
    for (let f = 40; f < 90; f++) sf.frame(f);
    const half = cyc.every((c) => { const d = (((c.L - c.R) % 1) + 1) % 1; return Math.abs(d - 0.5) < 0.03 && c.u === c.L && c.L >= 0 && c.L < 1 && c.R >= 0 && c.R < 1; });
    report(half ? null : 'stride beat: L and R half a cycle apart, u = L, both in 0..1');
    // dur is the length of one cycle: L runs 0..1 over about that many frames.
    const wrap = cyc.map((c, i) => (i && c.L < cyc[i - 1].L ? i : -1)).filter((i) => i >= 0);
    report(wrap.length >= 1 && cyc.every((c) => Math.abs(c.dur - 38) < 6) ? null : `stride beat dur ${cyc[0]?.dur.toFixed(1)}`);
    report(Math.abs(sf.frame(60).pose.pelvis - 11) < 1e-6 ? null : 'stride function did not apply');
    // Untouched parts equal the plain walk; values with a function do both.
    const pl = kaiAt().walk();
    report(same2(sf.frame(60).pose.legL, pl.frame(60).pose.legL) ? null : 'a partial stride function return moved the legs');
    const both = kaiAt().walk({stride: {armSwing: 40, pose: () => ({pelvis: 11})}});
    report(Math.abs(both.frame(60).pose.pelvis - 11) < 1e-6 && !same2(both.frame(60).pose.armL, pl.frame(60).pose.armL) ? null : 'stride values with a pose function did both');
    same('a bare stride function returning nothing equals none', kaiAt().walk({stride: () => ({})}), pl, [10, 40, 80], 1e-9);
    // A stride function set mid-walk starts at the call.
    const midf = kaiAt().walk().at(60).walk({stride: () => ({pelvis: 11})});
    report(Math.abs(midf.frame(50).pose.pelvis - 11) > 1 && Math.abs(midf.frame(80).pose.pelvis - 11) < 1e-6 ? null : 'a mid-walk stride function starts at the call');
    // And run.
    const rr = kaiAt().run({start: (u: Pose) => ({pelvis: 33}), stride: () => ({}), stop: () => ({})});
    report(rr.frame(5).pose.pelvis > 30 ? null : 'run start function applies');
  }
}

// ---- Beats in built-in moves (ticket 07): atBeat ----
{
  const bare = (o: Record<string, unknown> = {}) => character(kai, {facing: 30, smooth: 0, life: false, place: {x: 600, y: 900, scale: 60}, ...o}).at(5);
  const rootY = (c: Character, f: number) => c.frame(f).pose.root[1];
  // The land beat ends at the deepest squash: the hips are lowest on that frame.
  const lowest = (c: Character, f: number) => rootY(c, f) <= rootY(c, f - 2) && rootY(c, f) <= rootY(c, f + 2) && rootY(c, f) < rootY(c, f - 6);
  const lands = (name: string, c: Character, o: object, want?: number) => {
    const f = c.jump(o).atBeat('land').cursor;
    report(want === undefined || f === want ? null : `${name}: land at ${f}, wanted ${want}`);
    const d = c.atBeat("recover").cursor; report(lowest(c, d) ? null : `${name}: hips are not lowest as the land beat ends (frame ${d})`);
  };
  const lens = {anticipation: 0, settle: 0};
  lands('atBeat land', bare(), lens, 5 + 10 + 4 + 9 + Math.round(7 * Math.sqrt(1.1)));
  lands('atBeat land, crouch dur 20', bare(), {...lens, crouch: {dur: 20}}, 5 + 20 + 4 + 9 + Math.round(7 * Math.sqrt(1.1)));
  lands('atBeat land, heavy', bare({weight: 0.9}), lens);
  report(bare({weight: 0.9}).jump(lens).atBeat('land').cursor > bare({weight: 0.1}).jump(lens).atBeat('land').cursor ? null : 'a heavy build should land later than a light one');
  lands('atBeat land, after a walk', bare().walk({steps: 4}), lens);
  // After a walk the beats count from the real start of the jump, not from the call.
  const afterWalk = bare().walk({steps: 4}).at(30).jump(lens);
  report(afterWalk.atBeat('crouch').cursor > 35 ? null : 'atBeat crouch after a walk should wait for the closing foot');
  // The end form: the cursor is at the end of the jump, and a following move starts there.
  const end = bare().jump(lens).atBeat('end').cursor, rec = bare().jump(lens).atBeat('recover').cursor;
  report(end > rec && bare().jump(lens).atBeat('land', 3).cursor === bare().jump(lens).atBeat('land').cursor + 3 ? null : 'atBeat end/offset');
  report(bare().jump(lens).atBeat('end').cursor === 5 + 10 + 4 + 9 + Math.round(7 * Math.sqrt(1.1)) + 4 + 18 ? null : 'atBeat end is not the end of the jump');
  report(bare().jump(lens).atBeat('end').arm('R', {up: 60, bend: 20}).cursor === end ? null : 'a call after atBeat end did not start at the end');
  // Walk: stop is the first frame of the stop (the walk matches an open one until then), start is the call.
  const walk = bare().walk({steps: 6}), open = bare().walk();
  const stop = bare().walk({steps: 6}).atBeat('stop').cursor;
  report(bare().walk({steps: 6}).atBeat('start').cursor === 5 ? null : 'atBeat start is not the call frame');
  report(bare().walk({steps: 6}).atBeat('stride').cursor > 5 ? null : 'atBeat stride is not after the start');
  const rootOf = (c: Character, f: number) => c.frame(f).pose.root;
  report(rootOf(walk, stop - 1).every((v, i) => Math.abs(v - rootOf(open, stop - 1)[i]) < 1e-3) ? null : `walk hips differ from an open walk before the stop frame ${stop}`);
  report(diff(flatten(walk.frame(stop + 2)), flatten(open.frame(stop + 2)), 1e-3).length > 0 ? null : `walk does not stop at the stop frame ${stop}`);
  // The start clip's length moves stride.
  report(bare().walk({steps: 6, start: {dur: 30}}).atBeat('stride').cursor === 35 ? null : 'atBeat stride ignores start.dur');
  // After a later stand().
  const st = bare().walk().at(60).stand().atBeat('stop').cursor;
  report(st === 60 ? null : `atBeat stop after stand() at 60 gave ${st}`);
  // A named move: its declared beats and end.
  const nm = defineMove('t07nm', (c) => { c.arm('R', {up: 60, bend: 20}); }, {length: 40, beats: {raise: 10}});
  report(bare().do(nm).atBeat('raise').cursor === 15 && bare().do(nm).atBeat('end').cursor === 45 ? null : 'named move beats');
  // Errors name the given name, the beats, the nearest, the call and the frame.
  let msg = '';
  try { bare().jump().atBeat('lnad'); } catch (e) { msg = (e as Error).message; }
  report(/jump\(\)\.atBeat\(\) at frame \d+: unknown beat "lnad"\. Did you mean 'land'\? Allowed beats: 'crouch', 'push', 'air', 'land', 'recover', 'end'/.test(msg) ? null : `atBeat error: ${msg}`);
}
// ---- Beat list (ticket 08): unknown beats and values, out-of-range values, and the list itself ----
{
  type Any = never;
  const j = (o: object, at = 9) => () => kaiAt(at).jump(o as Any);
  throws('jump unknown beat', j({crouh: {pelvis: 40}}), ['jump() at frame 9', '"crouh"', "Did you mean 'crouch'?", "'recover'", "'height'"]);
  throws('jump unknown value', j({crouch: {pelvs: 40}}), ['jump() at frame 9', 'unknown crouch value "pelvs"', "Did you mean 'pelvis'?", "'armL'", "'dur'"]);
  throws('jump unknown arm part', j({land: {armL: {upp: 10}}}), ['jump()', '"upp"', "Did you mean 'up'?", "'bend'"]);
  throws('jump unknown peak value', j({air: {peak: {root: 1}}}), ['jump()', 'air value "root"', "'tuck'"]);
  throws('jump value out of range', j({crouch: {pelvis: 200}}, 4), ['jump() at frame 4', 'crouch.pelvis', '200', '-45..90']);
  throws('jump arm out of range', j({push: {armR: {up: 300}}}), ['jump()', 'push.armR.up', '300', '-30..180']);
  throws('jump dur out of range', j({air: {dur: 0}}), ['jump()', 'air.dur', '1..120']);
  throws('jump peak tuck out of range', j({air: {peak: {tuck: 2}}}), ['jump()', 'air.peak.tuck', '0..1']);
  const w = (o: object, at = 6) => () => kaiAt(at).walk({steps: 2, ...o} as Any);
  throws('walk unknown option', w({strid: {armSwing: 5}}), ['walk() at frame 6', '"strid"', "Did you mean 'stride'?", "'favour'"]);
  throws('walk unknown stride value', w({stride: {armswing: 5}}), ['walk() at frame 6', 'unknown stride value "armswing"', "Did you mean 'armSwing'?", "'cadence'"]);
  throws('run unknown stride value', () => kaiAt(8).run({steps: 2, stride: {kneelift: 1}} as Any), ['run() at frame 8', '"kneelift"', "Did you mean 'kneeLift'?"]);
  throws('stride out of range', w({stride: {armSwing: 200}}), ['walk() at frame 6', 'stride.armSwing', '200', '0..90']);
  throws('stride per side out of range', w({stride: {contact: {L: 1.5, R: 9}}}), ['walk()', 'stride.contact.R', '9', '0.3..3.5']);
  throws('stride unknown side', w({stride: {contact: {L: 1.5, X: 2}}}), ['walk()', '"X"', "'L', 'R'"]);
  throws('stride not a number', w({stride: {lean: NaN}}), ['walk()', 'stride.lean', 'NaN', '-20..45']);
  throws('start unknown value', w({start: {hipdrop: -0.1}}), ['walk()', 'unknown start value "hipdrop"', "Did you mean 'hipDrop'?", "'leadArm'"]);
  throws('start out of range', w({start: {lean: 90}}), ['walk()', 'start.lean', '90', '-30..45']);
  throws('stop list out of range', () => kaiAt(2).run({stop: {lean: [4, 99]}} as Any), ['run() at frame 2', 'stop.lean', '99']);
  throws('favour unknown value', w({favour: {sid: 'L', amount: 0.5}}), ['walk()', 'favour value "sid"', "Did you mean 'side'?"]);
  throws('favour amount out of range', w({favour: {side: 'L', amount: 2}}), ['walk()', 'favour.amount', '2', '0..1']);
  throws('favour unknown side', w({favour: {side: 'Q', amount: 0.5}}), ['walk()', '"Q"', "'L', 'R'"]);
  throws('mid-walk stride value is checked too', () => kaiAt().walk().at(40).walk({stride: {armSwing: -5}}), ['walk() at frame 40', 'stride.armSwing']);
  // Valid input: the edges of a range, an undefined (clears a value) and a list with a gap all run.
  const edge = kaiAt().walk({stride: {armSwing: 0, lean: -20, contact: {L: 0.3, R: 3.5}, hipRoll: undefined}, start: {dur: 4, lean: [undefined, 3]}, favour: {side: 'R', amount: 1}});
  report(Number.isFinite(edge.frame(40).pose.pelvis) ? null : 'range edges give a body');
  // Every value of the list: its example runs, it has a built-in value and words, and the sided ones are the ones gait.ts takes {L, R} for.
  const lm = listBeats(), sided: string[] = [];
  for (const m of lm) for (const [beat, b] of Object.entries(m.beats)) for (const [path, v] of Object.entries(b.values)) {
    const nest = path.split('.').reduceRight<unknown>((a, k) => ({[k]: a}), v.example);
    try {
      if (m.calls[0] === 'pickUp') {
        const c = kaiAt(3).things({mug: {...realCup, base: 15}}).pickUp('R', 'mug', {from: [640, 810], [beat]: nest} as Any);
        for (const f of [5, 15, 30, 60]) c.frame(f);
      } else if (m.calls[0] === 'putDown') {
        const c = kaiAt(3).things({mug: {...realCup, base: 15}}).carry('R', 'mug').at(30).putDown('R', {to: [560, 810], [beat]: nest} as Any);
        for (const f of [30, 40, 60, 90]) c.frame(f);
      } else if (m.calls[0] === 'press' || m.calls[0] === 'write' || m.calls[0] === 'unlock') {
        const pen: Thing = {draw: null, grips: {hold: {shape: 'bar', size: 6, at: [0, 0], in: 'tips', axis: -90, thumb: 'tip'} as Grip}, points: {tip: [0, 40]}};
        const base = kaiAt(3).things({pen}), s0 = base.frame(3).rig.s.shoulderR, spot: [number, number] = [s0[0] + 50, s0[1] + 20];
        const c = m.calls[0] === 'press' ? base.press('R', {at: spot, [beat]: nest} as Any)
          : base.carry('R', 'pen').at(20)[m.calls[0]]('R', 'pen', (m.calls[0] === 'write' ? {on: {at: spot}, [beat]: nest} : {at: spot, [beat]: nest}) as Any);
        for (const f of [10, 30, 50, 80, 120]) c.frame(f);
      } else if (m.calls[0] === 'jump') kaiAt(3).jump({[beat]: nest} as Any);
      else if (m.calls[0] === 'step') {
        const curb = block({x: 2, w: 2, h: 0.15});
        const c = character(kai, {facing: 90, place: camera({horizon: 300, ground: [curb]}).at(kai, [1.75, 3])}).step({to: curb, [beat]: nest} as Any);
        for (const f of [5, 12, 20, 40]) c.frame(f);
      } else kaiAt(3).walk({steps: 2, [beat]: nest} as Any);
      report(null);
    } catch (e) { report(`beat list: ${beat}.${path} example ${JSON.stringify(v.example)}: ${(e as Error).message}`); }
    report(b.columns.length > 0 && b.columns.every((c) => b.builtIn(path, c) !== undefined) ? null : `beat list: ${beat}.${path} has no built-in value`);
    report(v.description.length > 3 && v.units.length > 3 ? null : `beat list: ${beat}.${path} is missing words`);
    if (v.sided) sided.push(path);
  }
  report(JSON.stringify(sided.sort()) === JSON.stringify([...STRIDE_SIDED].sort()) ? null : `beat list sided values ${sided} differ from STRIDE_SIDED`);
  report(Object.keys(lm[0].beats).join() === JUMP_BEATS.join() ? null : 'the jump beats in the list are not JUMP_BEATS in order');
  // The examples in docs/for-agents.md run, and change the plain move.
  const calm = calmJump(kaiAt(5)), plainJ = kaiAt(5).jump();
  report(JSON.stringify(calm.frame(30).pose.armL) !== JSON.stringify(plainJ.frame(30).pose.armL) ? null : 'calm jump example changes nothing');
  for (const [n, sc] of [['heavy walk', heavyWalk(kaiAt())], ['tires mid-walk', tiresMidWalk(kaiAt())]] as const)
    report(diff(flatten(sc.frame(100)), flatten(kaiAt().walk().frame(100)), 1e-3).length ? null : `${n} example changes nothing`);
}

// ---- Check by beat (ticket 09): beat frames for the sheet, per-beat misses for the report ----
{
  const mk = () => character(kai, {facing: 30, smooth: 0, life: false, place: {x: 600, y: 900, scale: 60}}).at(5);
  const noAuto = {anticipation: 0, settle: 0};
  const jmp = (o: JumpOpts) => mk().jump({...noAuto, ...o});
  // The sheet's frames are the ones atBeat finds.
  const j = jmp({crouch: {dur: 14}});
  const bf = j.beatFrames();
  report(bf.map(([n]) => n).join() === 'crouch,push,air,land,recover,end' && bf.every(([n, f]) => jmp({crouch: {dur: 14}}).atBeat(n).cursor === f) ? null : `beatFrames differ from atBeat: ${JSON.stringify(bf)}`);
  report(mk().beatFrames().length === 0 ? null : 'beatFrames before any move should be empty');
  // A tuned jump: every value set lands near what was asked.
  const opts: JumpOpts = {crouch: {dur: 14, pelvis: 55, spine: 25}, air: {dur: 18, peak: {chest: 20}}, land: {pelvis: 45}};
  const rep = checkJump(jmp, opts);
  report(rep.values.length === 4 ? null : `jump report has ${rep.values.length} values, wanted 4`);
  report(rep.values.every((v) => !v.missed) ? null : `jump report flags a miss: ${formatBeats(rep)}`);
  report(rep.values.find((v) => v.beat === 'air peak')?.frame === Math.round((rep.beats[2][1] + rep.beats[3][1]) / 2) ? null : 'air peak values are not read at the middle of the air');
  // A value the body cannot reach is reported as missed, in the value's units.
  const far = checkJump((o) => jmp({...o, crouch: {pelvis: 20}}), {crouch: {pelvis: 50, root: -0.5}});
  report(far.values.find((v) => v.part === 'pelvis')?.missed ? null : 'a value that did not take (the body ignored it) should be reported as missed');
  report(far.values.find((v) => v.part === 'root')?.unit === 'head heights' ? null : 'miss unit');
  report(formatBeats(far).includes('MISSED') && formatBeats(far).includes('held body') ? null : 'beat report text');
  // A tuned walk start.
  const walkIt = (o: GaitOpts) => mk().walk({steps: 4, ...o});
  const wr = checkGait('walk', walkIt, {start: {dur: 24, hipDrop: [-0.08], lean: 12, neck: 5}});
  report(wr.values.length === 2 && wr.values.every((v) => !v.missed) ? null : `walk report: ${formatBeats(wr)}`);
  report(wr.unchecked.includes('start.neck') ? null : 'walk start neck should be listed as not read');
}

// ---- Head view at the poles: the head drawing is steady when the face points up or down, and through a whole turn.
{
  const wrapD = (a: number) => a - 360 * Math.round(a / 360);
  const hv = (c: Character, f: number) => { const h = c.frame(f).rig.headView; return {yaw: h.yaw * 180 / Math.PI, pitch: h.pitch * 180 / Math.PI, roll: h.roll * 180 / Math.PI}; };
  const place = {x: 600, y: 900, scale: 60};
  // Sweep one number a degree a frame and report the biggest frame-to-frame jump of yaw, pitch and roll (mod 360).
  const sweep = (name: string, facing: number, from: number, to: number, set: (p: Pose, v: number) => Pose, maxJump: number) => {
    const c = character(kai, {facing, place}).at(0).every((p, f) => set(p, from + f));
    let worst = 0, bad = false, at = 0, prev = hv(c, 0);
    for (let f = 1; f <= to - from; f++) {
      const h = hv(c, f);
      if (![h.yaw, h.pitch, h.roll].every(Number.isFinite)) bad = true;
      const j = Math.max(Math.abs(wrapD(h.yaw - prev.yaw)), Math.abs(wrapD(h.pitch - prev.pitch)), Math.abs(wrapD(h.roll - prev.roll)));
      if (j > worst) { worst = j; at = f; }
      prev = h;
    }
    report(!bad && worst <= maxJump ? null : `head view ${name}: ${bad ? 'not finite' : `jumps ${worst.toFixed(1)} degrees in one frame at step ${at}`} (limit ${maxJump})`);
  };
  // The pose is pinned (idle sway and the springs would move the chest while the sweep runs): only the swept number moves.
  const fixed = (p: Pose): Pose => ({...p, pelvis: 0, spine: 0, chest: 0, neck: 0, head: {yaw: 0, pitch: 0, roll: 0}});
  const nod = (p: Pose, v: number): Pose => ({...fixed(p), head: {yaw: 0, pitch: v, roll: 0}});
  const flip = (p: Pose, v: number): Pose => ({...fixed(p), pelvis: v});
  for (const facing of [0, 90, 45, -135, 180]) {
    sweep(`head pitch -120..120, facing ${facing}`, facing, -120, 120, nod, 2);
    sweep(`whole-body flip 0..360, facing ${facing}`, facing, 0, 360, flip, 3);
    sweep(`whole-body flip back 360..0, facing ${facing}`, facing, 360, 0 + 360, flip, 3);
  }
  sweep('head pitch full turn -180..180, facing 90', 90, -180, 180, nod, 2);
  // Straight up and straight down: the face is up (pitch about +-90), the yaw is the way the body faces, no roll flip.
  const at90 = (name: string, facing: number, pitchSet: number, wantYaw: number) => {
    const c = character(kai, {facing, place}).at(0).every((p) => nod(p, pitchSet));
    const h = hv(c, 0);
    report(Math.abs(wrapD(h.yaw - wantYaw)) < 12 && Math.abs(h.roll) < 6 && Math.abs(Math.abs(h.pitch) - 90) < 25
      ? null : `head view ${name}: yaw ${h.yaw.toFixed(1)} pitch ${h.pitch.toFixed(1)} roll ${h.roll.toFixed(1)}`);
  };
  at90('face straight down, front view', 0, 82, 0);
  at90('face straight up, front view', 0, -98, 0);
  at90('face straight down, side view', 90, 82, 90);
  at90('face straight up, side view', 90, -98, 90);
}

// ---- Neck under a tipped head: the neck's top end runs up into the skull instead of ending in the open.
{
  const place = {x: 600, y: 900, scale: 60};
  for (const [who, skin] of [['kai', kai], ['leela', leela], ['mira', mira]] as const) for (const facing of [0, 45, 90]) {
    const c = character(skin, {facing, place}).at(0).every((p, f) => ({...p, pelvis: 0, spine: 0, chest: 0, neck: 0, head: {yaw: 0, pitch: -120 + f, roll: 0}}));
    let worst = 0, jump = 0, prev: [number, number, number] | null = null, at = -1;
    for (let f = 0; f <= 160; f++) {
      const rig = c.frame(f).rig, rings = neck({rig, L: null, L2: [0, -1], B: [0, 0, 1]});
      const end = rings[rings.length - 1][1].c, hc = rig.j.head;
      const dist = Math.hypot(end[0] - hc[0], end[1] - hc[1], end[2] - hc[2]) / craniumR(skin.head);
      if (dist > worst) { worst = dist; at = f; }
      if (prev) jump = Math.max(jump, Math.hypot(end[0] - prev[0], end[1] - prev[1], end[2] - prev[2]));
      prev = end as [number, number, number];
    }
    // The neck's end stays well inside the cranium (radius 1) and moves smoothly with the head (heads per degree).
    report(worst < 0.9 ? null : `neck end of ${who} facing ${facing} is ${worst.toFixed(2)} cranium radii from the head centre at pitch ${-120 + at}`);
    report(jump < 0.05 ? null : `neck end of ${who} facing ${facing} jumps ${jump.toFixed(3)} heads in one degree of head pitch`);
  }
}

// ---- Ground shapes (plan 3, ticket 01): one heightAt(x, z) with edges, highest wins, loud errors. Nothing reads it yet.
{
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
  const hts = (g: Ground, pts: [number, number][]) => pts.map(([x, z]) => g.heightAt(x, z));
  const same = (got: number[], want: number[]) => got.length === want.length && got.every((v, i) => near(v, want[i]));
  const g = ground([block({x: 0, w: 2, h: 1}), ramp({x: 2, w: 2, from: 1, to: 0}), stairs({x: 5, w: 1.2, steps: 4, rise: 0.17, run: 0.28})]);
  report(same(hts(g, [[-1, 0], [0, 0], [1, 5], [2, 0], [3, 0], [4, 0], [4.5, 0]]), [0, 1, 1, 1, 0.5, 0, 0]) ? null : 'block and ramp heights');
  report(same(hts(g, [[5, 0], [5.3, 0], [5.6, 0], [5.9, 0], [6.1, 0], [6.2, 0], [6.3, 0]]), [0.17, 0.34, 0.51, 0.68, 0.68, 0.68, 0]) ? null : 'stairs heights');
  report(ground().heightAt(3, 4) === 0 && ground().empty && ground().edges([0, 0], [9, 0]).length === 0 ? null : 'no ground is flat at 0');
  // A box with a depth and a z only covers that strip; without them it runs all along Z.
  const strip = ground([block({x: 0, z: 1, w: 2, d: 1, h: 0.4})]);
  report(same(hts(strip, [[1, 0.5], [1, 1.5], [1, 2.5], [3, 1.5]]), [0, 0.4, 0, 0]) ? null : 'block depth and z');
  // Overlaps: the highest wins, in either order.
  const hi = block({x: 0, w: 2, h: 1}), lo = block({x: 0, w: 4, h: 0.3}), rp = ramp({x: 1, w: 2, from: 0, to: 2});
  report(ground([hi, lo]).heightAt(1) === 1 && ground([lo, hi]).heightAt(1) === 1 && ground([lo, hi]).heightAt(3) === 0.3 ? null : 'overlap: highest wins');
  report(near(ground([hi, rp]).heightAt(2.5), 1.5) && near(ground([hi, rp]).heightAt(1.2), 1) ? null : 'overlap of a block and a ramp');
  // A plain function, alone and with a shape.
  const fn = ground([(x) => 0.1 * x, block({x: 0, w: 1, h: 0.5})]);
  report(near(fn.heightAt(3), 0.3) && near(fn.heightAt(0.2), 0.5) ? null : 'function ground');
  // Edges along a path, in order, with the height before and after; a slope is not an edge.
  const e = g.edges([-1, 0], [7, 0]);
  report(e.length === 6 && near(e[0].x, 0) && e[0].from === 0 && e[0].to === 1 ? null : `edges at the block: ${JSON.stringify(e.slice(0, 2))}`);
  report(!e.some((q) => q.x > 2.01 && q.x < 3.99) ? null : 'a ramp slope is not an edge');
  report(g.edges([6.5, 0], [0, 0])[0].to === 0.68 ? null : 'edges walked backwards');
  report(strip.edges([1, 0], [1, 3]).length === 2 ? null : 'edges across Z');
  report(ground([(x) => (x < 1 ? 0 : 1)]).edges([0, 0], [2, 0]).length === 1 ? null : 'function edge by sampling');
  // The same shapes with no z and no d read the same at any z (a flat scene).
  report(g.heightAt(1) === g.heightAt(1, 99) ? null : 'flat scene ignores z');
  // The camera carries it, in metres.
  const cam = camera({horizon: 300, ground: [block({x: 0, w: 2, h: 1})]});
  report(cam.ground.heightAt(1, 3) === 1 && camera({horizon: 300}).ground.empty ? null : 'camera ground');
  // Bad values throw with the range and the call.
  throws('block width', () => block({x: 0, w: -1, h: 1}), ['block()', 'w -1', 'above 0']);
  throws('block height', () => block({x: 0, w: 1, h: 0}), ['block()', 'h 0', 'above 0']);
  throws('block NaN', () => block({x: NaN, w: 1, h: 1}), ['block()', 'x null', 'not a number']);
  throws('block unknown option', () => block({x: 0, w: 1, hh: 1} as never), ['block()', '"hh"', "Allowed options", "'h'"]);
  throws('ramp negative', () => ramp({x: 0, w: 1, from: -1, to: 1}), ['ramp()', 'from -1', '0..Infinity']);
  throws('stairs steps', () => stairs({x: 0, w: 5, steps: 2.5, rise: 0.2, run: 0.3}), ['stairs()', 'steps 2.5', '1..200']);
  throws('stairs too long', () => stairs({x: 0, w: 1, steps: 4, rise: 0.2, run: 0.3}), ['stairs()', '4 steps', '1.2', 'Raise w']);
  throws('stairs rise', () => stairs({x: 0, w: 2, steps: 4, rise: 0, run: 0.3}), ['stairs()', 'rise 0']);
  throws('ground not a list', () => ground(block({x: 0, w: 1, h: 1}) as never), ['ground()', 'list of shapes']);
  throws('ground bad shape', () => ground([42 as never]), ['ground()', 'shape 0', 'block(), ramp(), stairs()']);
  throws('ground function bad value', () => ground([() => NaN]).heightAt(1), ['ground function', 'finite number']);
}

// ---- Standing on the ground (plan 3, ticket 02): the floor clamps read the ground under each foot.
{
  const pt = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  const st = camera({horizon: 300, ground: [block({x: 0, w: 2, h: 1}), stairs({x: 3, w: 1.2, steps: 4, rise: 0.17, run: 0.28}), ramp({x: 5, w: 3, from: 0, to: 0.6})]});
  const flat = camera({horizon: 300});
  const mph = st.at(kai, [0, 3]).cam!.mph;
  const camAt = (g: typeof st, x: number, z = 3, facing = 40) => character(kai, {facing, place: g.at(kai, [x, z])});
  // Placed on a block he stands on it: hips one block higher than on the floor, ankles on the top.
  {
    const on = camAt(st, 1).frame(0), off = camAt(flat, 1).frame(0);
    const w = (fr: Frame, j: 'hip' | 'ankleL') => fr.rig.toWorld(fr.rig.j[j]);
    report(Math.abs(w(on, 'hip')[1] - w(off, 'hip')[1] - 1) < 1e-9 && Math.abs(w(on, 'ankleL')[1] - w(off, 'ankleL')[1] - 1) < 1e-9 ? null : 'placed on a block he stands on it');
    report(on.groundHeight === 1 && off.groundHeight === 0 ? null : 'timeline groundHeight on a block and the floor');
    report(Math.abs(on.ground[1] - off.ground[1] + 1400 / 3) < 5 ? null : `block lift ${on.ground[1] - off.ground[1]}`);
  }
  // Wave, walk and a quick turn on the block top look as on the floor (character space is the same, only lifted).
  for (const [name, script] of [['wave', (c: Character) => c.wave('R')], ['walk', (c: Character) => c.walk({steps: 3})], ['look', (c: Character) => c.look({yaw: 20, pitch: 5})]] as [string, (c: Character) => Character][]) {
    const a = script(camAt(st, 0.6)), b = script(camAt(flat, 0.6));
    let worst = 0;
    for (const f of [5, 20, 40]) { const ra = a.frame(f).rig, rb = b.frame(f).rig; for (const k of Object.keys(ra.j) as (keyof typeof ra.j)[]) worst = Math.max(worst, pt(ra.j[k], rb.j[k])); }
    report(worst < 1e-9 ? null : `${name} on a block top differs from the floor by ${worst}`);
  }
  // Soles meet the ground under each foot across a stair edge and along a ramp (metres).
  let worst = 0, n = 0;
  for (const x of [...Array.from({length: 115}, (_, i) => 2.9 + i * 0.01), ...Array.from({length: 40}, (_, i) => 5 + i * 0.07)]) {
    const fr = camAt(st, x).frame(0), r = fr.rig;
    for (const a of ['ankleL', 'ankleR'] as const) {
      const w = r.toWorld(r.j[a]);
      worst = Math.max(worst, Math.abs(w[1] - kai.body.ankle * mph - st.ground.heightAt(w[0], w[2]))); n++;
    }
  }
  report(worst < 0.004 ? null : `soles on stairs and a ramp: worst ${worst.toFixed(4)} m over ${n} feet`);
  // A foot over the lower step: the hips sink and the knee bends (the leg is shorter than straight).
  {
    const edge = camAt(st, 3.0).frame(0).rig, flatR = camAt(flat, 3.0).frame(0).rig;
    report(edge.toWorld(edge.j.hip)[1] < 0.17 + flatR.toWorld(flatR.j.hip)[1] - 0.05 && edge.j.kneeR[1] < flatR.j.kneeR[1] ? null : 'knees take up the difference');
  }
  // Timeline ground height follows the level up a flight of stairs; across an edge it eases (no jump in one step of 1 cm).
  {
    const xs = Array.from({length: 130}, (_, i) => 2.8 + i * 0.01), hs = xs.map((x) => camAt(st, x).frame(0).groundHeight);
    const jump = Math.max(...hs.slice(1).map((h, i) => Math.abs(h - hs[i])));
    report(hs.every((h, i) => i === 0 || h >= hs[i - 1] - 1e-9) && hs[0] === 0 && hs[hs.length - 1] > 0.5 && jump < 0.1 ? null : `groundHeight up the stairs: biggest step ${jump}`);
  }
  // No hop at an edge: the soles still meet the ground in the window the level eases over (done by the sweep above).

  // Walk and run along a block top: feet planted on the top, no slide, in a camera scene and a flat one.
  {
    // Feet on the top: the ankle sits an ankle height above the top in every frame of a walk and a run (planted or swinging).
    const wide = camera({horizon: 300, ground: [block({x: 0, w: 12, h: 0.8})]});
    for (const kind of ['walk', 'run'] as const) {
      const c = camAt(wide, 1, 3, 90)[kind]({to: [8, 3]});
      let low = Infinity;
      for (let f = 0; f < 160; f += 2) { const r = c.frame(f).rig; for (const a of ['ankleL', 'ankleR'] as const) low = Math.min(low, r.toWorld(r.j[a])[1] - kai.body.ankle * mph); }
      report(Math.abs(low - 0.8) < 0.003 ? null : `${kind} on a block top: lowest ankle ${low} m (want 0.8)`);
    }
    // No slide: the plan's planted foot keeps its ground position over its stance, the same as on the floor.
    for (const kind of ['walk', 'run'] as const) {
      const a = camAt(wide, 1, 3, 90)[kind]({to: [8, 3]}), b = camAt(flat, 1, 3, 90)[kind]({to: [8, 3]});
      let worst = 0;
      for (const f of [20, 45, 70, 95, 120]) { const ra = a.frame(f).rig, rb = b.frame(f).rig; for (const j of ['ankleL', 'ankleR', 'toeL', 'heelR', 'hip'] as const) { const wa = ra.toWorld(ra.j[j]), wb = rb.toWorld(rb.j[j]); worst = Math.max(worst, Math.abs(wa[0] - wb[0]), Math.abs(wa[2] - wb[2]), Math.abs(wa[1] - 0.8 - wb[1])); } }
      report(worst < 1e-6 ? null : `${kind} on a block top moves differently from the floor: ${worst}`);
    }
    // A flat scene.
    const fg = ground([block({x: 0, w: 2000, h: 40})]);
    const fc = (g?: Ground) => character(kai, {facing: 90, place: {x: 200, y: 900, scale: 60, ground: g}});
    const fa = fc(fg).walk({steps: 6}), fb = fc().walk({steps: 6});
    let fw = 0;
    for (const f of [10, 30, 50, 70, 90]) { const A = fa.frame(f).rig, B = fb.frame(f).rig; for (const j of ['ankleL', 'ankleR', 'hip', 'toeL'] as const) fw = Math.max(fw, Math.abs(A.s[j][0] - B.s[j][0]), Math.abs(A.s[j][1] - (B.s[j][1] - 40))); }
    report(fw < 1e-6 ? null : `flat walk on a block top moves differently from the floor: ${fw}`);
  }
  // Walks and runs that cross a height change throw, up and down, with the frame, the spot, the heights and the fix.
  {
    const blk = camera({horizon: 300, ground: [block({x: 4, w: 3, h: 0.8})]});
    throws('walk up onto a block', () => camAt(blk, 1, 3, 90).walk({to: [6, 3]}).frame(0), ['walk() at frame', 'crosses a height change at x 4', 'goes from 0 to 0.8 m', 'Fix: walk to the edge, then use step() or jump()']);
    throws('walk off a block', () => camAt(blk, 5.5, 3, 90).walk({to: [9, 3]}).frame(0), ['walk() at frame', 'x 7', 'from 0.8 to 0 m', 'Fix: walk to the edge']);
    throws('run onto a block', () => camAt(blk, 1, 3, 90).run({to: [6, 3]}).frame(0), ['run() at frame', 'height change at x 4', 'Fix: run to the edge, then use step() or jump()']);
    throws('walk up stairs', () => camAt(st, 2.5, 3, 90).walk({to: [4, 3]}).frame(0), ['walk() at frame', 'height change at x 3', 'from 0 to 0.17 m']);
    throws('walk onto a ramp', () => camAt(st, 4.7, 3, 90).walk({to: [7, 3]}).frame(0), ['walk() at frame', 'slope near x 5', 'not built yet', 'stairs']);
    throws('open walk reaches an edge', () => camAt(blk, 1, 3, 90).walk().frame(200), ['walk() at frame', 'height change at x 4']);
    // A walk that stays on its level is fine, even right beside an edge.
    camAt(blk, 4.8, 3, 90).walk({to: [6, 3]}).frame(40);
    const f = character(kai, {facing: 90, place: {x: 200, y: 900, scale: 60, ground: ground([block({x: 500, w: 300, h: 40})])}});
    throws('flat walk onto a block', () => f.walk({to: [700, 900]}).frame(0), ['walk() at frame', 'height change at x 500', 'from 0 to 40 px']);
  }
  // Sit on a block top looks as on the floor (character space is the same, only lifted).
  {
    const top = camera({horizon: 300, ground: [block({x: 0, w: 4, h: 0.8})]});
    const sofa = (y: number) => ({seat: [1.6, y, 2.9] as [number, number, number], back: [1.6, y + 0.4, 3.2] as [number, number, number], facing: 90});
    const a = camAt(top, 1, 3).sit(sofa(0.8 + 0.45)), b = camAt(flat, 1, 3).sit(sofa(0.45));
    let worst = 0;
    for (const f of [5, 20, 40, 60, 90]) { const ra = a.frame(f).rig, rb = b.frame(f).rig; for (const k of Object.keys(ra.j) as (keyof typeof ra.j)[]) worst = Math.max(worst, pt(ra.j[k], rb.j[k])); }
    report(worst < 1e-9 ? null : `sit on a block top differs from the floor by ${worst}`);
    report(a.frame(90).rig.toWorld(a.frame(90).rig.j.hip)[1] > 0.8 + 0.3 ? null : 'seated hips are on the block top');
  }
  // Contact shadows lie on the ground under each foot: the box top while he stands on it, the ground below as he jumps off.
  {
    const sh = (fr: Frame, side: 'L' | 'R') => shoe({rig: fr.rig, L: null, L2: [0, 0], B: [0, 0, 0]} as never, kai, side);
    const spot = (fr: Frame, side: 'L' | 'R') => fr.rig.toWorld(sh(fr, side).contact.c);
    const on = camAt(st, 1).frame(0), off = camAt(flat, 1).frame(0);
    report(Math.abs(spot(on, 'L')[1] - 1) < 1e-9 && Math.abs(spot(on, 'R')[1] - 1) < 1e-9 && Math.abs(spot(off, 'L')[1]) < 1e-9 ? null : 'contact shadow on the box top');
    report(sh(on, 'L').lift === sh(off, 'L').lift ? null : 'contact shadow strength standing on a block');
    const bx = camera({horizon: 300, ground: [block({x: 0, w: 2, h: 1})]});
    const hop = camAt(bx, 0.8, 3, 90).jump({height: 0.5, forward: 6});
    let worst = 0, maxAir = 0, lo = 9, hi = -9;
    for (let f = 0; f < 90; f++) {
      const fr = hop.frame(f), a = fr.rig.toWorld(fr.rig.j.ankleL), c = spot(fr, 'L');
      worst = Math.max(worst, Math.abs(c[1] - bx.ground.heightAt(c[0], c[2])));
      maxAir = Math.max(maxAir, a[1] - c[1]); lo = Math.min(lo, c[1]); hi = Math.max(hi, c[1]);
    }
    report(worst < 1e-9 ? null : `jumping off a block: shadow off the ground by ${worst}`);
    report(hi > 0.99 && lo < 0.01 && maxAir > kai.body.ankle * mph + 0.1 ? null : `jump off a block: shadow ${lo}..${hi}, foot up to ${maxAir} over it`);
    // A flat scene: the shadow is at the ground height in px.
    const g = ground([block({x: 560, w: 200, h: 50})]);
    const fl = character(kai, {facing: 40, place: {x: 650, y: 900, scale: 60, ground: g}}).frame(0);
    const fo = character(kai, {facing: 40, place: {x: 650, y: 900, scale: 60}}).frame(0);
    report(Math.abs(fl.rig.toScene(sh(fl, 'L').contact.c)[1] - fo.rig.toScene(sh(fo, 'L').contact.c)[1] + 50) < 0.5 ? null : 'flat scene contact shadow on the block');
  }
  // A flat scene: px along X, the placement carries the ground; lifts by px on a block, soles on a ramp.
  {
    const g = ground([block({x: 560, w: 200, h: 50}), ramp({x: 800, w: 300, from: 0, to: 60})]);
    const at = (x: number, gr?: Ground) => character(kai, {facing: 40, place: {x, y: 900, scale: 60, ground: gr}}).frame(0);
    const a = at(650, g), b = at(650);
    report(Math.abs(a.rig.s.hip[1] - (b.rig.s.hip[1] - 50)) < 1e-9 && a.groundHeight === 50 && b.groundHeight === 0 ? null : 'flat scene block lift');
    let w2 = 0;
    for (let x = 790; x < 1100; x += 7) {
      const A = at(x, g).rig, B = at(x).rig;
      for (const j of ['ankleL', 'ankleR'] as const) w2 = Math.max(w2, Math.abs(A.s[j][1] - (B.s[j][1] - g.heightAt(A.s[j][0]))));
    }
    report(w2 < 0.5 ? null : `flat ramp soles: worst ${w2.toFixed(3)} px`);
  }
  // Bad standing throws with the frame and the spot.
  throws('foot over empty space', () => camAt(st, 1.97).frame(0), ['frame 0', 'over empty space', 'm below the level under his hips', 'knee height', 'z 3']);
  throws('feet too far apart', () => character(kai, {facing: 40, place: {x: 600, y: 900, scale: 60, ground: ground([block({x: 592, w: 16, h: 70}), block({x: 609, w: 100, h: 140})])}}).frame(0), ['frame 0', 'm apart in height', 'knee height'].map((t) => t.replace('m apart', 'px apart')));
}

// ---- Jumping onto and off the ground (plan 3, ticket 05): lands on the ground under the landing, jump({to}), limits.
{
  const jb = block({x: 2.2, w: 2, h: 0.4}), hi = block({x: 2.2, w: 2, h: 1.2}), cliff = block({x: 0, w: 1.6, h: 0.6});
  const sc = camera({horizon: 300, ground: [jb, cliff]});
  const mph = sc.at(kai, [0, 3]).cam!.mph;
  const at = (g: ReturnType<typeof camera>, x: number) => character(kai, {facing: 90, place: g.at(kai, [x, 3])});
  const endOf = (c: Character) => c.beatFrames().find(([n]) => n === 'end')![1];
  const hipsX = (fr: Frame) => fr.rig.toWorld(fr.rig.j.hip)[0];
  const soleY = (fr: Frame) => Math.max(...(['ankleL', 'ankleR'] as const).map((a) => fr.rig.toWorld(fr.rig.j[a])[1])) - kai.body.ankle * mph;
  // forward off a block lands on the floor; onto a block (with enough height) lands on top.
  {
    const c = at(sc, 0.8).jump({forward: 1.2 / mph});
    const f = c.frame(endOf(c) + 8);
    report(Math.abs(soleY(f)) < 0.004 && Math.abs(f.groundHeight) < 1e-9 && Math.abs(hipsX(f) - (0.8 + 1.2)) < 0.03 ? null : `jump off a block: sole ${soleY(f)}, level ${f.groundHeight}, hips x ${hipsX(f)}`);
    const a = at(sc, 0.8).jump({forward: 1.6 / mph, height: 3}), g = a.frame(endOf(a) + 8);
    report(Math.abs(g.groundHeight - 0.4) < 1e-9 && Math.abs(soleY(g) - 0.4) < 0.004 ? null : `jump onto a block: sole ${soleY(g)}`);
    // The hips start on the cliff top and never dip below the line between the two levels while crossing.
    const hy = (fr: Frame) => fr.rig.toWorld(fr.rig.j.hip)[1];
    let low = Infinity;
    for (let k = 0; k <= endOf(c); k++) low = Math.min(low, hy(c.frame(k)));
    report(hy(c.frame(0)) > 0.6 + 0.5 && low > 0.3 ? null : `hips over the drop: start ${hy(c.frame(0))}, lowest ${low}`);
  }
  // to: a point, and a shape (a foot past its near edge, or at a point on it).
  {
    const p = at(sc, 1.2).jump({to: [3.0, 3]}), fp = p.frame(endOf(p) + 8);
    report(Math.abs(hipsX(fp) - 3.0) < 0.03 && Math.abs(soleY(fp) - 0.4) < 0.004 ? null : `jump to a point: hips x ${hipsX(fp)}, sole ${soleY(fp)}`);
    const s = at(sc, 0.8).jump({to: jb}), fs = s.frame(endOf(s) + 8), foot = kai.body.foot * mph;
    report(Math.abs(hipsX(fs) - (2.2 + foot)) < 0.03 && Math.abs(soleY(fs) - 0.4) < 0.004 ? null : `jump to a shape: hips x ${hipsX(fs)} (want ${2.2 + foot}), sole ${soleY(fs)}`);
    const w = at(sc, 1.5).jump({to: [3.3, 3]}), fw = w.frame(endOf(w) + 8);
    report(Math.abs(hipsX(fw) - 3.3) < 0.03 ? null : `jump to a point on a shape: hips x ${hipsX(fw)}`);
    // A flat floor: to works without any ground.
    const fl = camera({horizon: 300}), q = at(fl, 1).jump({to: [2.5, 3]}), fq = q.frame(endOf(q) + 8);
    report(Math.abs(hipsX(fq) - 2.5) < 0.03 && Math.abs(soleY(fq)) < 0.004 ? null : `jump to a point on the floor: hips x ${hipsX(fq)}`);
    // Beats follow the solved jump; atBeat and chaining still work.
    const ch = at(sc, 0.8).jump({to: jb}), plain = at(sc, 0.8).jump({});
    const bs = Object.fromEntries(ch.beatFrames()), ps = Object.fromEntries(plain.beatFrames());
    report(bs.air > bs.push && bs.end - bs.air > ps.end - ps.air ? null : 'the solved jump has longer air beat for the distance');
    const next = at(sc, 0.8).jump({to: jb}).atBeat('end').wave('R');
    report(next.frame(endOf(ch) + 30).rig.j.wristR[1] !== undefined ? null : 'chain after a jump to');
  }
  // Limits: too far, too high, too low an arc, off to the side, both to and forward.
  throws('jump too far', () => at(sc, 0.8).jump({to: [6, 3]}).frame(0), ['jump() at frame', 'past what a standing jump', 'leg lengths', "running jump isn't built yet"]);
  throws('jump too high', () => at(camera({horizon: 300, ground: [hi]}), 1.4).jump({to: hi}).frame(0), ['jump() at frame', 'above where he stands', 'hip height', "Climbing isn't built yet"]);
  throws('jump height too low', () => at(sc, 1.8).jump({forward: 1.0 / mph}).frame(0), ['jump() at frame', 'cannot clear', 'Give height at least']);
  throws('jump off to the side', () => at(sc, 0.8).jump({to: [2, 4.5]}).frame(0), ['jump() at frame', 'to the side', 'turn him toward it']);
  throws('jump to and forward', () => at(sc, 0.8).jump({to: [2, 3], forward: 2}).frame(0), ['either to or forward']);
  throws('jump no shape ahead', () => at(sc, 3).jump({to: cliff}).frame(0), ['no near edge of that shape ahead']);
  // A flat scene: px along X.
  {
    const g = ground([block({x: 400, w: 300, h: 30})]);
    const c = character(kai, {facing: 90, place: {x: 250, y: 900, scale: 60, ground: g}}).jump({to: [450, 900]});
    const f = c.frame(endOf(c) + 8), H = f.groundHeight;
    report(H === 30 && Math.abs(f.rig.s.hip[0] - 450) < 3 ? null : `flat jump to a point: level ${H}, hips x ${f.rig.s.hip[0]}`);
    const d = character(kai, {facing: 90, place: {x: 450, y: 900, scale: 60, ground: g}}).jump({forward: 6}), fd = d.frame(endOf(d) + 8);
    report(fd.groundHeight === 0 ? null : `flat jump off a block: level ${fd.groundHeight}`);
  }
}

// ---- Quiet checks (agent-interface ticket 04): one line when clean, short facts worst first when not.
{
  const run = (name: string) => checkMove(checkScenes[name].build, {from: checkScenes[name].from, to: checkScenes[name].to});
  // Clean: one line, exit 0.
  const w = run('wave'), q = quietReport(w);
  report(q.clean && q.text === `clean: ${w.moves.length} moves, 91 frames, 0 misses` && !q.text.includes('\n') ? null : `clean scene prints one line: ${q.text}`);
  // Dirty: one fact per line with the call, the frame, the number and the limit; worst first.
  const d = quietReport(run('toesInBlock')), lines = d.text.split('\n');
  report(!d.clean && lines.length === 2 && /^foot [LR] through the ground at frame \d+: toe 0\.5\d head heights, limit 0\.15$/.test(lines[0]) ? null : `foot fact: ${d.text}`);
  const k = quietReport(run('reachIndexKnocked')).text;
  report(/^reach\('R'\) at frame \d+: index \d+\.\d cm from its target, limit 1 cm$/m.test(k) ? null : `reach fact: ${k}`);
  // Capped at 10 with "and N more"; the flag shows all.
  const many = {...run('toesInBlock'), feet: Array.from({length: 13}, (_, i) => ({side: 'L' as const, kind: 'through' as const, part: 'toe' as const, first: i, last: i, worst: 0.2 + i / 100, worstFrame: i, units: 'px', unit: 160}))};
  const m = quietReport(many).text.split('\n');
  report(m.length === 11 && m[10] === 'and 3 more (use --all to show every fact)' && m[0].includes('0.32') ? null : `cap: ${m.join(' | ')}`);
  report(quietReport(many, undefined, true).text.split('\n').length === 13 ? null : 'all shows every fact');
  // A missed beat value is a fact too.
  const b = quietReport(w, {call: 'jump', beats: [], held: [], unchecked: [], values: [{beat: 'air', part: 'chest', frame: 30, wanted: 10, got: 20, miss: 10, unit: 'degrees', missed: true, limit: 2}]});
  report(!b.clean && b.text === 'jump air.chest at frame 30: got 20, wanted 10, off by 10 degrees, limit 2' ? null : `beat fact: ${b.text}`);
}

// ---- Delta feedback (agent-interface ticket 05): after a run, what changed since the last run of the scene.
{
  const run = (name: string) => checkMove(checkScenes[name].build, {from: checkScenes[name].from, to: checkScenes[name].to});
  const base = run('toesInBlock'), foot = (i: number, worst: number) => ({side: 'L' as const, kind: 'through' as const, part: 'toe' as const, first: i, last: i, worst, worstFrame: i, units: 'px', unit: 160});
  const mk = (feet: ReturnType<typeof foot>[]) => ({...base, feet});
  const last = quietFacts(mk([foot(1, 0.5), foot(2, 0.4), foot(3, 0.3)]));
  // Fix one (frame 1 gone), introduce one (frame 4), change one (frame 2: 0.4 to 0.2); frame 3 is unchanged.
  const d = deltaReport(mk([foot(2, 0.2), foot(3, 0.3), foot(4, 0.6)]), undefined, last).split('\n');
  report(d.filter((l) => l.startsWith('fixed: foot')).length === 1 && d.some((l) => l.startsWith('fixed: foot L through the ground at frame 1:')) ? null : `delta fixed: ${d.join(' | ')}`);
  report(d.filter((l) => l.startsWith('new: ')).length === 1 && d.some((l) => l.startsWith('new: foot L through the ground at frame 4:')) ? null : `delta new: ${d.join(' | ')}`);
  report(d.filter((l) => l.startsWith('changed: ')).length === 1 && d.some((l) => l.includes('at frame 2:') && l.endsWith('(was 0.4, now 0.2)')) ? null : `delta changed: ${d.join(' | ')}`);
  report(d.some((l) => l === 'fixed: 1, new: 1, changed: 1, unchanged: 1') && !d.some((l) => l.includes('frame 3:')) ? null : `delta counts: ${d.join(' | ')}`);
  // The same run twice: "no change" and the summary.
  const again = deltaReport(mk([foot(1, 0.5)]), undefined, quietFacts(mk([foot(1, 0.5)]))).split('\n');
  report(again.length === 2 && again[0] === 'no change' ? null : `delta no change: ${again.join(' | ')}`);
  const clean = run('wave');
  report(deltaReport(clean, undefined, []) === `no change\n${quietReport(clean).text}` ? null : 'clean twice says no change and the clean line');
  // The first run (no snapshot) prints everything, as the quiet report does; the pass or fail is the quiet report's.
  report(deltaReport(mk([foot(1, 0.5)]), undefined, undefined) === quietReport(mk([foot(1, 0.5)])).text ? null : 'first run prints the quiet report');
}

// ---- Fused call (agent-interface ticket 07): the frames the sheet shows are the frames with facts.
{
  const facts = quietFacts(checkMove(checkScenes.toesInBlock.build, {from: 0, to: 30}));
  const fr = factFrames(facts);
  report(facts.length > 0 && fr.length > 0 && fr.every((f) => Number.isInteger(f)) && fr.join() === [...fr].sort((a, b) => a - b).join() && new Set(fr).size === fr.length ? null : `factFrames: ${fr}`);
  report(factFrames([{key: 'k', over: 2, value: 1, limit: 1, line: 'reach(\'R\') at frame 90: x'}, {key: 'k2', over: 1, value: 1, limit: 1, line: 'foot L at frame 12: y'}, {key: 'k3', over: 1, value: 1, limit: 1, line: 'foot R at frame 12: y'}]).join() === '12,90' ? null : 'factFrames worked example');
}

// ---- Onboarding files (agent-interface ticket 03): link check and the generated llms.txt.
{
  const have = new Set(['a.md', 'docs/b.md']);
  const text = 'See [a](a.md#x), `docs/b.md`, `scripts/gone.sh`, [web](https://x.y/z.md) and [nope](docs/nope.md).';
  report(brokenLinks(text, (p) => have.has(p)).join() === 'docs/nope.md,scripts/gone.sh' ? null : `brokenLinks: ${brokenLinks(text, (p) => have.has(p))}`);
  const llms = llmsTxt();
  report(brokenLinks(llms).length === 0 ? null : `llms.txt links: ${brokenLinks(llms)}`);
  report(llms.includes('docs/spec.md') && llms.includes('docs/adr/0001') && llms.includes('GroundProof.tsx') ? null : 'llms.txt lists spec, adrs and proofs');
  const skill = existsSync('SKILL.md') ? readFileSync('SKILL.md', 'utf8') : '';
  report(skill && brokenLinks(skill).length === 0 ? null : `SKILL.md missing or broken links: ${brokenLinks(skill)}`);
  report(skill && skill.split('\n').length < 100 && skill.includes('docs/spec.md') && skill.includes('scripts/scene.sh') ? null : 'SKILL.md under 100 lines, names the spec and the loop');
}

// ---- Ground checks (plan 3, ticket 08): outlines in the Debug view and sheet, feet through / floating in the miss report.
{
  const run = (name: string) => checkMove(checkScenes[name].build, {from: checkScenes[name].from, to: checkScenes[name].to});
  // No ground: no feet section at all, so every existing report reads as before.
  const plain = checkMove(() => kaiAt(0).wave('R'), {from: 0, to: 60});
  report(plain.feet === undefined && !formatReport(plain).includes('foot') && !formatReport(plain).includes('ground') ? null : 'a report without ground has no foot lines');
  // Clean scenes: standing on a block seen with a camera, and a walk along a block top (a foot lifted mid-step is fine).
  for (const name of ['blockCam', 'ledgeWalk']) {
    const r = run(name);
    report(r.feet && r.feet.length === 0 && formatReport(r).includes('none through it or floating') ? null : `${name} is clean: ${JSON.stringify(r.feet)}`);
  }
  // Stairs seen with a camera: his front toe is in the next riser, and the report says so.
  {
    const f = run('stairsCam').feet ?? [];
    report(f.length === 1 && f[0].kind === 'through' && f[0].part === 'toe' && f[0].units === 'm' && f[0].worst > 0.3 ? null : `stairs toe: ${JSON.stringify(f)}`);
  }
  // Toes in the face of a block: both feet through at the toe, by about half a head (the block is 90 px, a head is 160).
  {
    const r = run('toesInBlock'), f = r.feet ?? [];
    report(f.length === 2 && f.every((m) => m.kind === 'through' && m.part === 'toe' && m.first <= 3 && m.last === 30 && Math.abs(m.worst - 0.5625) < 0.02) ? null : `toes in block: ${JSON.stringify(f)}`);
    const t = formatReport(r);
    report(t.includes('foot L through the ground frames') && t.includes('worst 0.57 head heights (90 px) at frame') && t.includes('(toe)') ? null : `toes in block text: ${t}`);
  }
  // Hips lifted with the feet meant to be down: both feet floating, by about 0.4 head (the move reports them as down).
  {
    const r = run('hoverOnBlock'), f = r.feet ?? [];
    report(f.length === 2 && f.every((m) => m.kind === 'floating' && m.last === 30 && m.worst > 0.3 && m.worst < 0.5) ? null : `hover: ${JSON.stringify(f)}`);
    report(formatReport(r).includes('floating over the ground frames') && formatReport(r).includes('the move has it planted') ? null : 'hover text');
  }
  // A foot the move lifts is not floating: the same hover with the contact lifted reports nothing.
  {
    const fr = checkScenes.hoverOnBlock.build().frame(20);
    const lifted = {...fr, contacts: fr.contacts.map((c) => ({...c, press: 0}))};
    report(footError(fr, 'L')?.kind === 'floating' && footError(lifted, 'L') === null ? null : 'a lifted foot is not floating');
  }
  // The tolerance: a foot within it is fine, so a flat foot on a 1:5 ramp is not "through" at the toe.
  {
    const ramped = camera({horizon: 300, ground: [ramp({x: 0, w: 5, from: 0, to: 1})]});
    let worst = 0;
    for (let x = 0.3; x < 4.5; x += 0.4) {
      const fr = character(kai, {facing: 90, place: ramped.at(kai, [x, 3])}).frame(0);
      for (const side of ['L', 'R'] as const) worst = Math.max(worst, footError(fr, side) ? 1 : 0);
    }
    report(worst === 0 && FOOT_TOL === 0.02 ? null : 'a flat foot on a 1:5 ramp is not through the ground');
  }
  // Outlines: the side-on profile steps up at a block's edges; the camera edges have the block's two heights and posts.
  {
    const g = ground([block({x: 100, w: 50, h: 20})]), pr = profile(g, 0, 300, 10);
    const ups = pr.filter((p, i) => i && Math.abs(p[1] - pr[i - 1][1]) > 1 && Math.abs(p[0] - pr[i - 1][0]) < 1e-3);
    report(ups.length === 2 && Math.abs(ups[0][0] - 100) < 1e-3 && Math.abs(ups[1][0] - 150) < 1e-3 ? null : `profile steps ${JSON.stringify(ups)}`);
    const e = edges3(ground([block({x: 0, z: 2, w: 1, d: 1, h: 0.5})]), -1, 2, 1, 4);
    const hs = new Set(e.flatMap((q) => [q[1], q[4]]));
    const xs = e.flatMap((q) => [q[0], q[3]]), zs = e.flatMap((q) => [q[2], q[5]]);
    report(hs.size === 2 && hs.has(0) && hs.has(0.5) && Math.min(...xs) === 0 && Math.max(...xs) === 1 && Math.min(...zs) === 2 && Math.max(...zs) === 3 && e.length === 16 ? null : `camera outline: ${e.length} segments, heights ${[...hs]}`);
    // The Debug view draws it; with no ground it draws nothing, so its pictures are as before.
    const rigOf = (place: Record<string, unknown>) => character(kai, {facing: 90, place: place as never}).frame(0).rig;
    const withG = renderToStaticMarkup(createElement(GroundOutline, {rig: rigOf({x: 125, y: 900, scale: 60, ground: g})}));
    const without = renderToStaticMarkup(createElement(GroundOutline, {rig: rigOf({x: 125, y: 900, scale: 60})}));
    report(withG.startsWith('<path') && without === '' ? null : 'ground outline element');
  }
}

// ---- The step move (plan 3, ticket 07): one step up or down onto the ground at a spot ----
{
  type Any = never;
  const curb = block({x: 2, w: 2.1, h: 0.15}), tall = block({x: 2, w: 3, h: 0.6});
  const cs = camera({horizon: 300, ground: [curb]}), cflat = camera({horizon: 300}), ctall = camera({horizon: 300, ground: [tall]});
  const mph = cs.at(kai, [0, 3]).cam!.mph;
  const plain = {smooth: 0, life: false};
  const camAt = (g: typeof cs, x: number, f = 0, o: Record<string, unknown> = {}) => character(kai, {facing: 90, ...plain, place: g.at(kai, [x, 3]), ...o}).at(f);
  const ankle = (c: Character, f: number, s: 'L' | 'R') => { const r = c.frame(f).rig, w = r.toWorld(r.j[`ankle${s}`]); return [w[0], w[1] - kai.body.ankle * mph, w[2]]; };
  const drift = (c: Character, s: 'L' | 'R', f0: number, f1: number) => {
    const a = ankle(c, f0, s); let worst = 0;
    for (let f = f0; f <= f1; f++) { const b = ankle(c, f, s); worst = Math.max(worst, Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2])); }
    return worst;
  };
  const near = (v: number, w: number, tol: number) => Math.abs(v - w) < tol;
  const T = (c: Character) => Object.fromEntries(c.beatFrames());

  // Up onto a curb, by shape and by point: the lead foot (the nearer one, the left) lands on the curb, then the trail foot;
  // each stays where it lands (no slide), and before it leaves the trail foot stays on the floor.
  for (const [name, to] of [['shape', curb], ['point', [2.1, 3]]] as const) {
    const c = camAt(cs, 1.75).step({to: to as Any}), b = T(c);
    const lead = 'L', trail = 'R';
    const landed = b.place + 8, done = b.end;
    report(near(ankle(c, landed + 3, lead)[1], 0.15, 0.003) ? null : `step up (${name}): lead foot at ${ankle(c, landed + 3, lead)[1]} m, wanted 0.15`);
    report(drift(c, lead, landed + 3, done + 15) < 0.003 ? null : `step up (${name}): the lead foot slides after it lands (${drift(c, lead, landed + 3, done + 15)} m)`);
    report(near(ankle(c, done, trail)[1], 0.15, 0.003) && near(ankle(c, done + 15, trail)[1], 0.15, 0.003) ? null : `step up (${name}): trail foot at ${ankle(c, done, trail)[1]} m, wanted 0.15`);
    report(drift(c, trail, done, done + 15) < 0.003 ? null : `step up (${name}): the trail foot slides after it lands (${drift(c, trail, done, done + 15)} m)`);
    report(drift(c, trail, 0, b.place) < 0.003 ? null : `step up (${name}): the trail foot moves before it leaves (${drift(c, trail, 0, b.place)} m)`);
    // The lead foot goes first and up, the trail foot stays down until the weight is over.
    report(ankle(c, b.place, lead)[1] > 0.1 && ankle(c, b.place, trail)[1] < 0.003 ? null : `step up (${name}): at the end of the lift the lead foot should be up and the trail foot down`);
    // Both end side by side on the curb, past its edge (x 2), with the hips over them and a level above the floor one.
    report(ankle(c, done, lead)[0] > 2.04 && near(ankle(c, done, lead)[0], ankle(c, done, trail)[0], 0.003) ? null : `step up (${name}): feet end at ${ankle(c, done, lead)[0]} and ${ankle(c, done, trail)[0]}`);
    const hip = (f: number) => { const r = c.frame(f).rig; return r.toWorld(r.j.hip)[1]; };
    report(near(hip(done) - hip(0), 0.15, 0.01) ? null : `step up (${name}): hips rose ${hip(done) - hip(0)} m, wanted 0.15`);
    // Neither foot goes into the curb on the way: every frame, each foot is above the ground under its ankle.
    let sunk = 0;
    for (let f = 0; f <= done; f++) for (const s of ['L', 'R'] as const) { const a = ankle(c, f, s); sunk = Math.min(sunk, a[1] - cs.ground.heightAt(a[0], a[2])); }
    report(sunk > -0.004 ? null : `step up (${name}): a foot went ${sunk} m into the ground`);
  }

  // Down off a curb: the lead foot lands on the floor, the trail foot follows, each stays where it lands.
  {
    const on = camera({horizon: 300, ground: [block({x: 2, w: 2.1, h: 0.15})]});
    const c = camAt(on, 3.8).step({to: [4.2, 3]}), b = T(c), done = b.end;
    report(near(ankle(c, 0, 'L')[1], 0.15, 0.003) && near(ankle(c, 0, 'R')[1], 0.15, 0.003) ? null : 'step down: he starts on the curb');
    report(near(ankle(c, b.settle, 'L')[1], 0, 0.003) ? null : `step down: lead foot at ${ankle(c, b.settle, 'L')[1]} m at the end of the place, wanted 0`);
    report(drift(c, 'L', b.settle, done + 15) < 0.003 && drift(c, 'R', done, done + 15) < 0.003 ? null : 'step down: a foot slides after it lands');
    report(near(ankle(c, done, 'R')[1], 0, 0.003) ? null : `step down: trail foot at ${ankle(c, done, 'R')[1]} m, wanted 0`);
    report(drift(c, 'R', 0, b.place) < 0.003 ? null : 'step down: the trail foot moves before it leaves');
    const hip = (f: number) => { const r = c.frame(f).rig; return r.toWorld(r.j.hip)[1]; };
    report(near(hip(0) - hip(done), 0.15, 0.01) ? null : `step down: hips dropped ${hip(0) - hip(done)} m, wanted 0.15`);
    let sunk = 0;
    for (let f = 0; f <= done; f++) for (const s of ['L', 'R'] as const) { const a = ankle(c, f, s); sunk = Math.min(sunk, a[1] - on.ground.heightAt(a[0], a[2])); }
    report(sunk > -0.004 ? null : `step down: a foot went ${sunk} m into the ground`);
  }

  // The same with the character's normal smoothing and life: the feet still land on the right heights.
  {
    const c = camAt(cs, 1.75, 0, {smooth: 1, life: true}).step({to: curb}), done = T(c).end + 20;
    report(near(ankle(c, done, 'L')[1], 0.15, 0.005) && near(ankle(c, done, 'R')[1], 0.15, 0.005) ? null : `step up, smoothed: feet at ${ankle(c, done, 'L')[1]} and ${ankle(c, done, 'R')[1]} m`);
  }

  // `lead` says which foot goes first; the default is the nearer one.
  {
    const R = camAt(cs, 1.75).step({to: curb, lead: 'R'}), b = T(R), done = b.end;
    report(ankle(R, b.place, 'R')[1] > 0.1 && ankle(R, b.place, 'L')[1] < 0.003 ? null : 'lead R: the right foot should go first');
    report(near(ankle(R, done, 'L')[1], 0.15, 0.003) && near(ankle(R, done, 'R')[1], 0.15, 0.003) ? null : 'lead R: both feet end on the curb');
    const dflt = camAt(cs, 1.75).step({to: curb}), L = camAt(cs, 1.75).step({to: curb, lead: 'L'});
    same('step: the default lead is the nearer foot (the left at rest)', dflt, L, [5, 10, 20, 40], 1e-9);
  }

  // A flat scene: px along X, the ground on the placement; up a 30 px curb and down, by shape and by point.
  {
    const fc = block({x: 560, w: 400, h: 30}), fg = ground([fc]);
    const fl = (x: number, g?: Ground) => character(kai, {facing: 90, ...plain, place: {x, y: 900, scale: 60, ground: g}});
    const y = (c: Character, f: number, s: 'L' | 'R') => c.frame(f).rig.s[`ankle${s}`][1];
    const floor0 = fl(520).at(0), floorY = {L: y(floor0, 0, 'L'), R: y(floor0, 0, 'R')};
    for (const to of [fc, [600, 900]] as const) {
      const c = fl(520, fg).step({to: to as Any}), done = T(c).end + 2;
      report(near(y(c, done, 'L'), floorY.L - 30, 0.6) && near(y(c, done, 'R'), floorY.R - 30, 0.6) ? null : `flat step up: ankles at ${y(c, done, 'L') - floorY.L} and ${y(c, done, 'R') - floorY.R}, wanted -30`);
      const xs = (s: 'L' | 'R') => Array.from({length: 12}, (_, i) => c.frame(done + i).rig.s[`ankle${s}`][0]);
      report(Math.max(...xs('L')) - Math.min(...xs('L')) < 0.5 && Math.max(...xs('R')) - Math.min(...xs('R')) < 0.5 ? null : 'flat step up: a foot slides after it lands');
    }
    const d = fl(900, fg).step({to: [980, 900]}), dd = T(d).end + 2;
    report(near(y(d, 0, 'L'), floorY.L - 30, 0.6) && near(y(d, dd, 'L'), floorY.L, 0.6) && near(y(d, dd, 'R'), floorY.R, 0.6) ? null : `flat step down: ankles at ${y(d, 0, 'L') - floorY.L} then ${y(d, dd, 'L') - floorY.L} and ${y(d, dd, 'R') - floorY.R}, wanted -30 then 0`);
  }

  // No ground: a plain step on the floor, feet back at height 0.
  {
    const c = camAt(cflat, 1.75).step({to: [2.1, 3]}), done = T(c).end;
    report(near(ankle(c, done, 'L')[1], 0, 0.003) && near(ankle(c, done, 'R')[1], 0, 0.003) && ankle(c, done, 'L')[0] > 2.0 ? null : 'step with no ground: feet on the floor at the spot');
  }

  // Beats: values override each beat and leave the rest, a dur shifts the later beats, the function form gets the beat.
  {
    const base = () => camAt(cs, 1.75, 5), mk = (o: object) => base().step({to: curb, ...o} as Any);
    const b = T(mk({})), c0 = mk({});
    const at = (c: Character, f: number) => c.frame(f).pose;
    report(b.lift === 5 && b.place === 13 && b.settle === 23 && b.end === 35 ? null : `step beat frames ${JSON.stringify(b)}`);
    // A value is reached at its beat's end; parts not set equal the plain step.
    const v = mk({lift: {pelvis: 33, armR: {up: 70}}, place: {spine: 21}, settle: {head: 17}});
    // (A fraction of a degree is his posture, and the head and arms trail the hips by a frame or two.)
    const wrist = (c: Character, f: number) => { const r = c.frame(f).rig; return r.j.wristR[1]; };
    report(near(at(v, b.place).pelvis, 33, 0.5) ? null : `step lift values: pelvis ${at(v, b.place).pelvis}`);
    report(wrist(v, b.place + 3) > wrist(c0, b.place + 3) + 0.2 ? null : 'step lift.armR.up does not raise the right arm');
    report(near(at(v, b.settle).spine, 21, 0.5) && near(at(v, b.end + 4).head.pitch, 17, 0.5) ? null : `step place / settle values: spine ${at(v, b.settle).spine}, head ${at(v, b.end + 4).head.pitch}`);
    report(JSON.stringify(at(v, b.place).legL) === JSON.stringify(at(c0, b.place).legL) && at(v, b.place).chest === at(c0, b.place).chest ? null : 'step: a value on a beat moved a part it did not name');
    // clear lifts the lead foot higher, trailClear the trail foot, root and shift move the hips.
    const top = (c: Character, s: 'L' | 'R') => Math.max(...Array.from({length: 40}, (_, i) => ankle(c, 5 + i, s)[1]));
    report(top(mk({lift: {clear: 0.7}}), 'L') > top(c0, 'L') + 0.05 ? null : 'step lift.clear does not raise the lead foot');
    report(top(mk({place: {trailClear: 0.6}}), 'R') > top(c0, 'R') + 0.05 ? null : 'step place.trailClear does not raise the trail foot');
    report(at(mk({lift: {root: -0.4}}), b.place).root[1] < at(c0, b.place).root[1] - 0.2 ? null : 'step lift.root does not lower the hips');
    report(at(mk({lift: {shift: 0.4}}), b.place).root[0] > at(c0, b.place).root[0] + 0.2 ? null : 'step lift.shift does not move the hips on');
    // dur: later beats move with it and the step ends later.
    const d = T(mk({lift: {dur: 14}}));
    report(d.place === b.place + 6 && d.settle === b.settle + 6 && d.end === b.end + 6 ? null : `step lift dur 14: ${JSON.stringify(d)}`);
    const d2 = T(mk({settle: {dur: 20}}));
    report(d2.place === b.place && d2.end === b.end + 8 ? null : `step settle dur 20: ${JSON.stringify(d2)}`);
    // A number given as settle is the automatic-settle dial: it is not a beat.
    report(T(mk({settle: 0.5})).end === b.end ? null : 'a numeric settle should not change the beats');
    // The function form: the built-in beat with the values applied, the frames since the beat began, the scene frame, and {dur, u}.
    const seen: {t: number; f: number; dur: number; u: number; pel: number}[] = [];
    const fn = mk({place: (u: Pose, t: number, f: number, beat: {dur: number; u: number}) => { seen.push({t, f, dur: beat.dur, u: beat.u, pel: u.pelvis}); return {pelvis: 44}; }});
    const inPlace = at(fn, b.place + 3), inLift = at(fn, b.place - 2);
    report(near(inPlace.pelvis, 44, 0.5) && !near(inLift.pelvis, 44, 0.5) ? null : 'step place function does not apply in the place beat only');
    const s = seen.find((x) => x.f === b.place + 3);
    report(s && s.dur === 10 && near(s.t, 3, 1e-9) && near(s.u, 0.3, 1e-9) && s.pel !== 44 ? null : `step beat function args ${JSON.stringify(s)}`);
    // A partial return merges: legs equal the plain step.
    report(JSON.stringify(at(fn, b.place + 3).legL) === JSON.stringify(at(c0, b.place + 3).legL) ? null : 'a partial step function return moved the legs');
    // Values and a function together (pose).
    const both = mk({lift: {pelvis: 30, pose: () => ({neck: 9})}});
    report(near(at(both, b.lift + 4).neck, 9, 0.5) && near(at(both, b.place).pelvis, 30, 0.5) ? null : 'step lift values with a pose function did both');
    // atBeat('place') puts the cursor on the place and the next call starts there.
    const ab = mk({});
    report(ab.atBeat('place').cursor === b.place && ab.atBeat('settle').cursor === b.settle && ab.atBeat('place', 3).cursor === b.place + 3 && ab.atBeat('end').cursor === b.end ? null : 'step atBeat');
    report(mk({}).atBeat('place').arm('R', {up: 60, bend: 20}).cursor === b.place ? null : 'a call after atBeat place did not start at the place');
    let msg = '';
    try { mk({}).atBeat('plce'); } catch (e) { msg = (e as Error).message; }
    report(/step\(\)\.atBeat\(\) at frame \d+: unknown beat "plce"\. Did you mean 'place'\? Allowed beats: 'lift', 'place', 'settle', 'end'/.test(msg) ? null : `step atBeat error: ${msg}`);
    // A heavier build is slower.
    report(T(character(kai, {facing: 90, ...plain, weight: 0.9, place: cs.at(kai, [1.75, 3])}).at(5).step({to: curb})).end > b.end ? null : 'a heavy step should take longer');
  }

  // Past the limit, and bad calls, throw with what was asked, the spot, the limit and the fix.
  {
    const s = (g: typeof cs, x: number, o: object, at = 4) => () => camAt(g, x, at).step(o as Any).frame(at + 2);
    throws('step up past knee height', s(ctall, 1.75, {to: tall}), ['step() at frame 4', 'up 0.6 m', 'from 0 to 0.6 m', 'x 2.', 'Allowed height change: -0.42..0.42 m', 'knee height', 'Fix: use jump()']);
    throws('step down past knee height', s(ctall, 4.75, {to: [5.15, 3]}), ['step() at frame 4', 'down 0.6 m', 'from 0.6 to 0 m', 'Allowed height change: -0.42..0.42 m', 'jump()']);
    throws('step too far', s(cs, 1.75, {to: [3.5, 3]}), ['step() at frame 4', 'one step reaches 0.48 m', 'Allowed distance: 0..0.48 m', 'walk to within a step']);
    throws('step to a shape out of reach', s(cs, 0.5, {to: curb}), ['step() at frame 4', 'not within 2 head heights ahead', 'walk to its edge first']);
    throws('step to a shape already under him', s(cs, 2.6, {to: curb}), ['step() at frame 4', 'already on that shape']);
    throws('step to nothing', () => camAt(cs, 1.75, 4).step({} as Any), ['step() at frame 4', 'needs `to`']);
    throws('step to a bad value', s(cs, 1.75, {to: 'there'}), ['step() at frame 4', 'is not a point or a shape']);
    throws('step unknown lead', () => camAt(cs, 1.75, 4).step({to: curb, lead: 'X'} as Any), ['step() at frame 4', '"X"', "'L', 'R'"]);
    throws('step unknown beat', () => camAt(cs, 1.75, 4).step({to: curb, lifft: {pelvis: 5}} as Any), ['step() at frame 4', '"lifft"', "Did you mean 'lift'?", "'place'", "'settle'", "'lead'"]);
    throws('step unknown value', () => camAt(cs, 1.75, 4).step({to: curb, lift: {pelvs: 5}} as Any), ['step() at frame 4', 'unknown lift value "pelvs"', "Did you mean 'pelvis'?"]);
    throws('step value out of range', () => camAt(cs, 1.75, 4).step({to: curb, lift: {clear: 3}} as Any), ['step() at frame 4', 'lift.clear', '3', '0..1.2']);
    throws('step trailClear is not a lift value', () => camAt(cs, 1.75, 4).step({to: curb, lift: {trailClear: 0.2}} as Any), ['step() at frame 4', 'unknown lift value "trailClear"']);
    // The limit comes from the build: a long-legged build steps higher than a short-legged one.
    const knee = kai.body.ankle + kai.body.shin;
    report(Math.abs(knee * mph - 0.42) < 0.01 ? null : `kai's knee height ${knee * mph} m`);
  }
}

// ---- The landing scales with the drop (plan 3, ticket 06).
{
  const dist = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  const sc = (D: number) => camera({horizon: 300, ground: D ? [block({x: 0, w: 1.6, h: D})] : []});
  const mph = sc(0).at(kai, [0, 3]).cam!.mph;
  const run = (D: number, o: object = {}) => character(kai, {facing: 90, place: sc(D).at(kai, [0.8, 3])}).jump({forward: 1.2 / mph, ...o});
  const info = (c: Character) => {
    const bf = Object.fromEntries(c.beatFrames());
    let best = bf.land, lo = Infinity;
    for (let f = bf.land; f <= bf.end; f++) { const r = c.frame(f).rig, y = r.toWorld(r.j.hip)[1]; if (y < lo) { lo = y; best = f; } }
    const r = c.frame(best).rig, w = (j: 'wristL' | 'wristR') => r.toWorld(r.j[j])[1];
    return {land: bf.recover - bf.land, reach: r.toWorld(r.j.wristL)[0] - r.toWorld(r.j.hip)[0], hips: lo, wristL: w('wristL'), wristR: w('wristR'), best, pose: c.frame(best).pose};
  };
  const r0 = info(run(0)), r5 = info(run(0.5)), r1 = info(run(1)), r15 = info(run(1.5));
  report(r0.hips > r5.hips + 0.01 && r5.hips > r1.hips + 0.005 && r1.hips > r15.hips - 1e-9 ? null : `deeper crouch with the drop: hips ${r0.hips} ${r5.hips} ${r1.hips} ${r15.hips}`);
  report(r5.land >= r0.land && r1.land > r5.land && r15.land > r1.land ? null : `a longer land beat with the drop: ${r0.land} ${r5.land} ${r1.land} ${r15.land}`);
  // Arms forward as the drop grows; hands to the ground past hip height (the left, then both).
  const down = (w: number) => w < 0.08;
  report(!down(r5.wristL) && down(r1.wristL) && !down(r1.wristR) && down(r15.wristL) && down(r15.wristR) ? null : `hands down: 0.5 m ${r5.wristL.toFixed(2)}, 1 m ${r1.wristL.toFixed(2)}/${r1.wristR.toFixed(2)}, 1.5 m ${r15.wristL.toFixed(2)}/${r15.wristR.toFixed(2)}`);
  // An agent's land value wins over the drop's; an arm they give stays theirs (no hand to the ground).
  {
    const c = run(1.5, {land: {root: -0.3, armL: {up: 10}, armR: {up: 10}, dur: 4}}), i = info(c), bf = Object.fromEntries(c.beatFrames());
    report(bf.recover - bf.land === 4 ? null : `agent land dur wins: ${bf.recover - bf.land}`);
    report(i.hips > r15.hips + 0.15 && i.wristL > 0.1 && i.wristR > 0.1 ? null : `agent land values win: root ${i.pose.root[1]}, wrists ${i.wristL} ${i.wristR}`);
    const d = info(run(1.5, {land: {root: -0.3}}));
    report(d.hips > r15.hips + 0.15 ? null : `agent land root wins: ${d.hips} vs ${r15.hips}`);
  }
  // Same height: frames as without any ground.
  {
    const a = run(0), b = character(kai, {facing: 90, place: camera({horizon: 300, ground: [block({x: 0, w: 4, h: 0.5})]}).at(kai, [0.8, 3])}).jump({forward: 1.2 / mph});
    let worst = 0;
    for (const f of [5, 12, 20, 27, 31, 36, 50, 70]) { const x = a.frame(f).rig, y = b.frame(f).rig; for (const k of Object.keys(x.j) as (keyof typeof x.j)[]) worst = Math.max(worst, dist(x.j[k], y.j[k])); }
    report(worst < 1e-9 ? null : `same-height jump on a block differs from the floor by ${worst}`);
  }
}

// ---- The ground examples in docs/for-agents.md run: every frame, and the level follows the story (ledge, box, floor, curb).
{
  const ex = ledgeBoxCurb(), levels: number[] = [];
  for (let f = 0; f < 420; f += 2) { const h = ex.frame(f).groundHeight; if (levels[levels.length - 1] !== h) levels.push(h); }
  report(levels[0] === 1 && levels.some((h) => Math.abs(h - 0.4) < 1e-9) && levels.some((h) => h === 0) && Math.abs(levels[levels.length - 1] - 0.15) < 1e-9 ? null : `ledge, box, curb levels: ${JSON.stringify(levels)}`);
  const fl = flatLedgeDrop(), fh = [0, 60, 200, 300].map((f) => fl.frame(f).groundHeight);
  report(fh[0] === 190 && fh[3] === 0 ? null : `flat ledge drop levels: ${fh}`);
  const g = otherShapes().ground;
  report(Math.abs(g.heightAt(2, 3) - 0.2) < 1e-9 && Math.abs(g.heightAt(5.5, 3) - 0.34) < 1e-9 && Math.abs(g.heightAt(8, 3) - 0.2) < 1e-9 ? null : 'other shapes heights');
}

// ---- Follow (plan 4, ticket 01): past easy reach the body helps the arm, in stages, never a step.
{
  const mk = () => character(kai, {facing: 90, place: {x: 600, y: 900, scale: 60}}).at(0);
  const sh = mk().frame(0).rig.s.shoulderR, U = 60;
  const to = (fwd: number, up: number): [number, number] => [sh[0] + fwd * U, sh[1] - up * U];
  const base = mk().frame(60).pose;
  /** What the body added at frame f, against the same character not reaching. */
  const add = (c: Character, f = 60) => {
    const p = c.frame(f).pose, q = f === 60 ? base : mk().frame(f).pose;
    return {shrug: (p.shrug ?? 0) - (q.shrug ?? 0), twist: p.twist - q.twist, chest: p.chest - q.chest, pelvis: p.pelvis - q.pelvis, down: q.root[1] - p.root[1], toes: p.footL - q.footL};
  };
  const reachTo = (pt: [number, number], follow = 1) => mk().reach('R', pt, {follow, look: false});
  // Stage order: stretching the point further out brings in shoulder, then chest, then hips, then the toes.
  const first = {shrug: 99, chest: 99, hips: 99, toes: 99};
  for (let fwd = 0.5; fwd <= 3.2; fwd += 0.05) {
    let a; try { a = add(reachTo(to(fwd, 0))); } catch { break; } const at = fwd;
    if (a.shrug / 0.06 > 0.05) first.shrug = Math.min(first.shrug, at);
    if (Math.abs(a.twist) / 28 > 0.05) first.chest = Math.min(first.chest, at);
    if (a.pelvis / 32 > 0.05) first.hips = Math.min(first.hips, at);
    if (a.toes / 42 > 0.05) first.toes = Math.min(first.toes, at);
  }
  report(first.shrug <= first.chest && first.chest < first.hips && first.hips < first.toes && first.toes < 99 ? null : `far reach stages in order: ${JSON.stringify(first)}`);
  // A far reach: chest turns and leans, hips lean; no toes needed. Never a step: the feet stay.
  const far = reachTo(to(2.15, 0)), fa = add(far);
  report(fa.shrug > 0.04 && Math.abs(fa.twist) > 15 && fa.chest > 10 && fa.pelvis > 10 && fa.toes < 1 ? null : `far reach: ${JSON.stringify(fa)}`);
  const feet = (c: Character) => ['ankleL', 'ankleR'].map((j) => c.frame(60).rig.s[j as 'ankleL']);
  report(feet(far).every((p, i) => Math.hypot(p[0] - feet(mk())[i][0], p[1] - feet(mk())[i][1]) < 2) ? null : 'far reach: the feet stay where they are');
  // High: tall, up on the toes, hips not bent. Low: hips drop, heels stay down.
  const ha = add(reachTo(to(0.9, 1.8))), la = add(reachTo(to(0.5, -3)));
  report(ha.toes > 8 && ha.shrug > 0.04 && ha.pelvis < 3 && ha.down < 0 ? null : `high reach: ${JSON.stringify(ha)}`);
  report(la.down > 0.2 && la.pelvis > 5 && la.toes < 1 ? null : `low reach: ${JSON.stringify(la)}`);
  // follow scales it; follow 0 is the arm alone (the body as if there were no reach), and the arm still stops short.
  const half = add(reachTo(to(1.8, 0), 0.5)), none = reachTo(to(1.5, 0), 0), na = add(none);
  report(half.pelvis <= 16.01 && half.twist <= 14.01 && half.pelvis > 1 ? null : `follow 0.5 caps every stage at half: ${half.pelvis} vs ${fa.pelvis}`);
  const solid = (c: Character) => Object.entries(flatten(c.frame(60))).filter(([k]) => /^rig\.j\.(hip|knee|ankle|heel|toe|chest|head|shoulder)/.test(k));
  const b0 = Object.fromEntries(solid(mk())), n0 = solid(none);
  report(n0.every(([k, v]) => Math.abs((v as number) - (b0[k] as number)) < 1e-6) && Math.abs(na.pelvis) < 1e-9 ? null : 'follow 0: the body is as without the reach');
  // Within easy reach: frame for frame the same with follow 1 and 0.
  same('within easy reach: follow changes nothing', reachTo(to(1.0, 0)), reachTo(to(1.0, 0), 0), [0, 8, 14, 30, 60, 90]);
  const shC = mk().frame(0).rig.j.shoulderR, near3: [number, number, number] = [shC[0] + 0.8, shC[1] - 0.2, shC[2]], far3: [number, number, number] = [shC[0] + 1.9, shC[1] - 0.2, shC[2]];
  same('arm control within easy reach: follow changes nothing', mk().arm('R', {to: near3}), mk().arm('R', {to: near3, follow: 0}), [0, 10, 40]);
  // The arm control past easy reach brings the body in too (anchor space), and follow 0 does not.
  const ac = (follow: number) => add(mk().arm('R', {to: far3, follow}));
  report(Math.abs(ac(1).twist) > 5 ? null : `arm control follows: ${ac(1).twist}`);
  throws('arm control, follow 0 past the arm', () => ac(0), ['out of reach', 'Fix: raise follow']);
  // Timing: the body leads. Reach at frame 0 (14 frames), hold, home from 40. Chest and hips are in a few frames before the hand lands.
  {
    const c = mk().reach('R', to(2.15, 0)).at(40).rest('R');
    const part = (f: number) => { const a = add(c, f); return {sh: a.shrug / fa.shrug, ch: Math.abs(a.twist) / Math.abs(fa.twist), hp: a.pelvis / fa.pelvis}; };
    const hand = (f: number) => Math.hypot(...(c.frame(f).rig.s.wristR.map((v, i) => v - c.frame(80).rig.s.wristR[i]) as number[]));
    const done = (g: (f: number) => number) => { for (let f = 0; f < 40; f++) if (g(f) > 0.95) return f; return 99; };
    const landed = (() => { const end = hand(0); for (let f = 0; f < 40; f++) if (hand(f) < 0.05 * end) return f; return 99; })();
    const chestIn = done((f) => part(f).ch), hipsIn = done((f) => part(f).hp);
    report(chestIn <= landed - 3 && hipsIn <= landed - 3 ? null : `chest in at ${chestIn}, hips at ${hipsIn}, hand lands at ${landed}: the body should be in a few frames before`);
    // Home: hips let go last; at some frame of the return they hold more than the shoulder and the chest.
    let later = false;
    for (let f = 42; f < 75; f++) { const p = part(f); if (p.hp > p.sh + 0.05 && p.hp > p.ch + 0.02) later = true; }
    report(later ? null : 'going home the hips should let go last');
    const end = part(90);
    report(end.sh < 0.05 && end.hp < 0.05 ? null : `home: body back (${JSON.stringify(end)})`);
  }
}

// ---- `with` (plan 4, ticket 03): the fingertip, a pinch or a point on the held thing lands on the target ----
{
  const mk = (facing = 90) => character(kai, {facing, place: {x: 600, y: 900, scale: 60}}).at(0).things({pen, key});
  const bareAt = (facing: number) => character(kai, {facing, place: {x: 600, y: 900, scale: 60}}).frame(0).rig.s.shoulderR, sh0 = bareAt(90), shL = bareAt(-90);
  const PX = 60; // px per head height here
  // A scene target in front of the chest (x px, y px up from the shoulder, depth px), as a 3D scene point.
  const tgt = (fwd: number, up: number, dir = 1): [number, number, number] => dir > 0 ? [sh0[0] + fwd * PX, sh0[1] - up * PX, sh0[2]] : [shL[0] - fwd * PX, shL[1] - up * PX, shL[2]];
  const pen: Thing = {
    draw: null, grips: {hold: {shape: 'bar', size: 6, at: [0, 0], in: 'tips', axis: -90, thumb: 'tip'} as Grip},
    points: {tip: [0, 40] as [number, number], end: [0, -40] as [number, number]},
  };
  const key: Thing = {draw: null, grips: {hold: {shape: 'bar', size: 8, at: [0, 0], in: 'tips', axis: -90, thumb: 'tip'} as Grip}, points: {tip: [0, 30] as [number, number], bit: [12, 28] as [number, number]}};
  // How far the chosen point is from the target at frame f, in cm (a 1.7 m person: 1 head height = 1.7 m over the person's height in heads).
  const miss = (c: Character, f: number, what: string, target: [number, number, number] | ((g: number) => [number, number, number]), thing?: Thing) => {
    const fr = c.frame(f), t = typeof target === 'function' ? target(f) : target;
    const h = thing ? heldIn(fr, {pen: thing, key: thing}).R : null;
    const p = pointIn(fr.rig, 'R', fr.rig.pose.handR, h, what), g = fr.rig.fromWorld(t);
    return Math.hypot(p[0] - g[0], p[1] - g[1], p[2] - g[2]) * (170 / personHeight(fr.rig.body));
  };
  const quiet = {look: false};
  for (const [what, fwd, up] of [['index', 1.0, 0.3], ['index', 0.7, -0.6], ['pinch', 1.0, 0.3], ['pinch', 0.8, 0.8]] as const) {
    const t = tgt(fwd, up), m = miss(mk().reach('R', t, {with: what, ...quiet}), 60, what, t);
    report(m < 1 ? null : `with '${what}' at ${fwd},${up}: ${m.toFixed(2)} cm off the target`);
  }
  // Past easy reach too (the body helps, then the point lands).
  {
    const t = tgt(1.9, 0.2), m = miss(mk().reach('R', t, {with: 'index', ...quiet}), 70, 'index', t);
    report(m < 1 ? null : `with 'index' on a far target: ${m.toFixed(2)} cm off`);
  }
  // A point on the held thing, through its grip, tilted and rolled.
  for (const [thing, what, angle, turn] of [[pen, 'tip', 45, 0], [pen, 'tip', 0, 0], [pen, 'end', -30, 0], [key, 'tip', 0, 90], [key, 'bit', 20, 90], [key, 'bit', 0, 40]] as const) {
    const t = tgt(1.0, -0.2), c = mk().reach('R', t, {with: what, held: thing === key ? 'key' : 'pen', angle, turn, ...quiet}), m = miss(c, 60, what, t, thing);
    report(m < 1 ? null : `with '${what}' (angle ${angle}, turn ${turn}): ${m.toFixed(2)} cm off the target`);
  }
  // A moving target: the point stays on it (after the hand arrives, and as it moves).
  {
    const path = (f: number): [number, number, number] => tgt(0.9 + 0.004 * f, 0.1 + 0.3 * Math.sin(f / 20));
    for (const [what, thing] of [['index', undefined], ['pinch', undefined], ['tip', pen]] as const) {
      const c = mk().reach('R', path, {with: what, held: thing ? 'pen' : undefined, angle: thing ? 45 : undefined, ...quiet});
      const worst = Math.max(...[45, 55, 70, 90].map((f) => miss(c, f, what, path, thing)));
      report(worst < 1 ? null : `moving target with '${what}': ${worst.toFixed(2)} cm off at worst`);
    }
  }
  // Index points the finger; a pinch brings the thumb to the finger; the palm default is what it was.
  {
    const t = tgt(1.0, 0.3);
    report(mk().reach('R', t, {with: 'index', ...quiet}).frame(60).pose.handR.pose === 'point' ? null : "with 'index': the hand points");
    same("with: 'palm' is today's reach", mk().reach('R', tgt(1, 0.3), quiet), mk().reach('R', tgt(1, 0.3), {with: 'palm', ...quiet}), [0, 10, 30, 60]);
    same('with: palm on the arm control is today', mk().arm('R', {to: [0.8, 0.1, 0.3]}), mk().arm('R', {to: [0.8, 0.1, 0.3], with: 'palm'}), [0, 10, 40]);
  }
  // The arm control aims too.
  {
    const s0 = mk().frame(0).rig.j.shoulderR, to: [number, number, number] = [s0[0] + 0.9, s0[1] - 0.2, s0[2] + 0.1];
    const c = mk().arm('R', {to, with: 'index'});
    const fr = c.frame(60), p = pointIn(fr.rig, 'R', fr.rig.pose.handR, null, 'index');
    report(Math.hypot(p[0] - to[0], p[1] - to[1], p[2] - to[2]) * (170 / personHeight(fr.rig.body)) < 1 ? null : `arm with 'index': ${p.join(',')}`);
  }
  // Angle and turn reach the frame and the drawing.
  {
    const fr = mk().reach('R', tgt(1, 0), {held: 'pen', angle: 45, turn: 90, ...quiet}).frame(60);
    report(fr.angle.R === 45 && fr.turn.R === 90 && fr.angle.L === 0 ? null : `angle/turn in the frame: ${JSON.stringify([fr.angle, fr.turn])}`);
    const pl = (angle: number, turn: number, facing = 90) => {
      const f = mk(facing).reach('R', tgt(1, 0, facing), {held: 'pen', angle, turn, ...quiet}).frame(60), h = heldIn(f, {pen}).R!, sh = shapeOf(f.rig.pose.handR, h, f.rig.body.hand);
      return placeHolding(f.rig, 'R', h, sh.gp!.g, sh.gh!.seat(handFrame(f.rig, 'R', sh.shape, f.rig.body.hand)), sh.shape);
    };
    const flat = pl(0, 0).m, tilted = pl(45, 0).m, rolled = pl(0, 90).m;
    const ang = (m: number[]) => (Math.atan2(m[1], m[0]) * 180) / Math.PI, wrap = (d: number) => ((((d % 360) + 540) % 360) - 180), sz = (m: number[]) => Math.hypot(m[0], m[1]);
    // + leans the tip forward, the way he faces: counter-clockwise on screen facing right, clockwise facing left.
    const flatL = pl(0, 0, -90).m, tiltedL = pl(45, 0, -90).m, rolledL = pl(0, 90, -90).m;
    report(Math.abs(wrap(ang(tilted) - ang(flat)) + 45) < 0.5 && Math.abs(wrap(ang(tiltedL) - ang(flatL)) - 45) < 0.5 ? null : `angle 45 leans the tip forward either way he faces: ${ang(tilted) - ang(flat)} facing right, ${ang(tiltedL) - ang(flatL)} facing left`);
    report(Math.abs(sz(rolledL) - sz(rolled)) < 1e-6 ? null : 'turn is the same whichever way he faces');
    report(sz(rolled) < 0.1 * sz(flat) && Math.abs(sz(pl(0, 180).m) - sz(flat)) < 1e-6 ? null : `turn 90 is edge on, 180 is its back at full size: ${sz(rolled)} ${sz(flat)}`);
  }
  // Unknown point names throw with the nearest match.
  throws('unknown point', () => mk().at(9).reach('R', tgt(1, 0), {with: 'tpi', held: 'pen'}), ['reach() at frame 9', "unknown point \"tpi\"", "Did you mean 'tip'?", "'palm'", "'index'", "'pinch'", "'end'"]);
  throws('a point with nothing held', () => mk().at(4).reach('R', tgt(1, 0), {with: 'tip'}).frame(10), ['reach() at frame', "with 'tip'", 'nothing is held']);
  throws('a point on a character not told its things', () => character(kai, {facing: 90, place: {x: 600, y: 900, scale: 60}}).reach('R', tgt(1, 0), {with: 'tip', held: 'pen'}).frame(10), ['reach() at frame', 'does not know any things', 'kai.things({pen})']);
  throws('a point on a thing the character does not know', () => mk().reach('R', tgt(1, 0), {with: 'tip', held: 'penn'}).frame(10), ['reach() at frame', '"penn"', "Did you mean 'pen'?"]);
  throws('unknown point on the arm control', () => mk().arm('R', {to: [1, 0, 0.1], with: 'inxed', held: 'pen'}).frame(10), ['arm() at frame', '"inxed"']);
  // Out of reach with a point throws the way a palm does (ticket 02), and a lock still holds.
  throws('out of reach with index', () => mk().at(5).reach('R', tgt(9, 0), {with: 'index'}).frame(30), ["reach('R') at frame 5", 'out of reach', 'Fix: ']);
  throws('out of reach with a held point', () => mk().reach('R', tgt(9, 0), {with: 'tip', held: 'pen'}).frame(30), ['out of reach', 'Fix: ']);
  {
    const t = tgt(2.15, 0), free = mk().reach('R', t, {with: 'index', ...quiet}), hipsLocked = mk().reach('R', t, {with: 'index', lock: ['hips'], ...quiet});
    const dp = (c: Character) => Math.abs(c.frame(70).pose.pelvis - mk().frame(70).pose.pelvis); report(dp(hipsLocked) < 1e-6 && dp(free) > 1 ? null : `with 'index': lock hips: ${dp(hipsLocked)} vs free ${dp(free)}`);
  }
  // The look: head and eyes go to the target and back, unless the scene set a look or the call says look: false.
  {
    const t = tgt(1.0, -2.5), t2 = (c: Character, f: number) => c.frame(f).pose.head.pitch;
    const auto = mk().reach('R', t), off = mk().reach('R', t, {look: false}), plainBase = mk();
    report(t2(auto, 22) > t2(off, 22) + 3 ? null : `look: the head goes down to a low target: ${t2(auto, 22)} vs ${t2(off, 22)}`);
    report(Math.abs(t2(auto, 150) - t2(plainBase, 150)) < 0.5 && Math.abs(auto.frame(150).pose.head.yaw - plainBase.frame(150).pose.head.yaw) < 0.5 ? null : 'look: the head comes back after the reach');
    const set = mk().look('ahead').reach('R', t), setOff = mk().look('ahead').reach('R', t, {look: false});
    same('a look the scene set wins over the reach look', set, setOff, [10, 22, 40, 100]);
    const later = mk().reach('R', t).look('ahead');
    same('a look set after the reach wins too', later, mk().reach('R', t, {look: false}).look('ahead'), [10, 22, 40, 100]);
    // A moving target is followed: the look follows the function of the frame.
    const mv = (f: number): [number, number, number] => tgt(1.0, -2.5 + 0.02 * f);
    report(t2(mk().reach('R', mv), 30) !== t2(mk().reach('R', t), 30) ? null : 'look follows a moving target');
  }
}

// ---- Two-handed holds (plan 4, ticket 04) ----
{
  const things = {box, tray};
  const mk = () => kaiAt().things(things);
  const lowAt: [number, number] = [650, 835];
  const both = (th: 'box' | 'tray' = 'box') => mk().at(0).hold('both', th);
  /** How far each hand's seat on the grip is from that grip on the placed thing, head heights. */
  const miss = (c: Character, f: number, th: 'box' | 'tray' = 'box') => {
    const fr = c.frame(f), b = fr.rig.body, p = fr.pair!;
    return (['L', 'R'] as const).map((s) => {
      const g = things[th].grips[s], {shape, c: cc} = gripHand(g, g.size / (b.hand * 100)), sg = s === 'L' ? 1 : -1, a = (sg * shape.pro * Math.PI) / 180;
      const F = fr.rig.frames[`hand${s}`], w = fr.rig.j[`wrist${s}`];
      const seat = [0, 1, 2].map((i) => w[i] + b.hand * (cc[0] * F.f[i] + cc[1] * (F.u[i] * Math.cos(a) + F.l[i] * Math.sin(a))));
      const goal = onThing(p.at, p.tilt, g.at);
      return Math.hypot(...seat.map((v, i) => v - goal[i]));
    });
  };
  // 1 cm is about 0.04 of a head (a head is about a quarter of a metre).
  const onGrips = (name: string, c: Character, frames: number[], th: 'box' | 'tray' = 'box') => {
    for (const f of frames) {
      const m = miss(c, f, th);
      report(Math.max(...m) < 0.04 ? null : `${name}: frame ${f}, the hands are ${m.map((x) => (x * 25).toFixed(1)).join(' and ')} cm off their grips`);
    }
  };
  onGrips('standing with a box', both(), [20, 40, 80]);
  onGrips('box set low, through Follow', mk().at(0).hold('both', 'box', {space: 'scene', at: lowAt}).at(60).rest('L').rest('R'), [20, 30, 40, 55]);
  onGrips('box walked with', both().at(30).walk({steps: 6}), [50, 56, 62, 68, 74, 90]);
  onGrips('tray walked with', both('tray').at(30).walk({steps: 6}), [50, 56, 62, 68, 74, 90], 'tray');
  onGrips('a tilted box', mk().at(0).hold('both', 'box', {tilt: 15}), [30, 60]);
  // Both hands hold the same thing, by the grips named; it is not in the hands before they are on it.
  const lw = both().frame(40);
  report(lw.held.L === 'box' && lw.held.R === 'box' && lw.pair?.thing === 'box' && lw.by.L === 'L' && lw.by.R === 'R' ? null : `hold both: ${JSON.stringify([lw.held, lw.pair, lw.by])}`);
  report(both().frame(0).pair === undefined && both().frame(4).held.L === undefined ? null : 'hold both: the thing is not in the hands before they are on it');
  const sw = mk().at(0).hold('both', 'box', {by: ['R', 'L']}).frame(40);
  report(sw.by.L === 'R' && sw.by.R === 'L' ? null : 'hold both: by names the grips, [left, right]');
  // Follow treats the thing as one target: set low it asks about what one hand's reach would, not the sum of two.
  const low = mk().at(0).hold('both', 'box', {space: 'scene', at: lowAt});
  const one = kaiAt(0).reach('R', lowAt);
  const lp = low.frame(40).pose, op = one.frame(40).pose;
  report(lp.pelvis > 8 && lp.pelvis < 40 && lp.root[1] < -0.3 ? null : `a box set low bends the hips once: pelvis ${lp.pelvis.toFixed(1)}, root ${lp.root[1].toFixed(2)}`);
  report(lp.pelvis < 1.5 * Math.max(op.pelvis, 20) ? null : `one Follow for the thing: pelvis ${lp.pelvis.toFixed(1)} vs one hand's ${op.pelvis.toFixed(1)}`);
  report(Math.abs(both().frame(60).pose.pelvis - kaiAt().frame(60).pose.pelvis) < 3 ? null : 'a box held in front of the chest does not bend the hips');
  // Walking: no arm swing (the wrists stay put against the hips), and the thing rides level and steady.
  const swing = (c: Character, side: 'wristL' | 'wristR') => {
    let lo = Infinity, hi = -Infinity;
    for (let f = 56; f <= 110; f += 2) { const r = c.frame(f).rig.j, x = r[side][0] - (r.hipL[0] + r.hipR[0]) / 2; lo = Math.min(lo, x); hi = Math.max(hi, x); }
    return hi - lo;
  };
  const walkBox = both().at(30).walk({steps: 6}), plain = mk().at(30).walk({steps: 6});
  report(swing(walkBox, 'wristR') < 0.15 && swing(walkBox, 'wristL') < 0.15 ? null : `no arm swing with a box: the wrists move ${swing(walkBox, 'wristR').toFixed(2)} and ${swing(walkBox, 'wristL').toFixed(2)} head against the hips`);
  report(swing(plain, 'wristR') > 0.3 ? null : `the plain walk's arm swing is ${swing(plain, 'wristR').toFixed(2)}: the test has nothing to compare against`);
  // The tray stays level: the line between the two hands, and the thing's own tilt.
  const trayW = both('tray').at(30).walk({steps: 6});
  let worst = 0, tilt = 0, ymin = Infinity, ymax = -Infinity, rlo = Infinity, rhi = -Infinity;
  for (let f = 50; f <= 110; f++) {
    const fr = trayW.frame(f), a = fr.rig.j.wristL, b2 = fr.rig.j.wristR;
    worst = Math.max(worst, Math.abs((Math.atan2(a[1] - b2[1], Math.hypot(a[0] - b2[0], a[2] - b2[2])) * 180) / Math.PI));
    ymin = Math.min(ymin, fr.pair!.at[1]); ymax = Math.max(ymax, fr.pair!.at[1]);
    tilt = Math.max(tilt, Math.abs(fr.pair!.tilt));
    const y = plain.frame(f).pose.root[1]; rlo = Math.min(rlo, y); rhi = Math.max(rhi, y);
  }
  report(worst < 4 && tilt === 0 ? null : `a tray walked with stays level: the hands are ${worst.toFixed(1)} degrees off level, tilt ${tilt}`);
  report(ymax - ymin < 0.4 * (rhi - rlo) + 0.01 ? null : `steady: the tray rises and falls ${(ymax - ymin).toFixed(3)} head while the hips bob ${(rhi - rlo).toFixed(3)}`);
  // Drawn once: the thing is in the drawing once for a two-handed hold, as for a one-handed one, from any side.
  const marks = (fr: Frame) => renderToStaticMarkup(createElement(Drawn, {skin: kai, rig: fr.rig, held: heldIn(fr, things)})).split('data-thing="box"').length - 1;
  const bf = both().frame(40);
  report(marks(bf) === 1 ? null : `the box is drawn ${marks(bf)} times by a two-handed hold`);
  report(marks(bf) === marks(kaiAt(0).hold('R', 'box').frame(40)) ? null : 'a two-handed thing is drawn once, as a one-handed one is');
  for (const facing of [-60, 120, 200]) {
    const fr = character(kai, {facing, place: {x: 600, y: 900, scale: 60}}).things(things).at(0).hold('both', 'box').frame(40);
    report(marks(fr) === 1 ? null : `the box is drawn ${marks(fr)} times facing ${facing}`);
  }
  // One-hand holds and carries do not change because the character knows its things.
  same('one-hand hold, things told', kaiAt(0).hold('R', 'phone'), kaiAt(0).things(things).hold('R', 'phone'), [0, 20, 40]);
  same('one-hand carry, things told', kaiAt(0).carry('R', 'cup', {steady: true}).at(20).walk({steps: 4}), kaiAt(0).things(things).carry('R', 'cup', {steady: true}).at(20).walk({steps: 4}), [10, 40, 70]);
  // Errors, plan-1 style: the call and frame, what was given, what is allowed.
  throws('both: thing not known', () => kaiAt(7).things(things).hold('both', 'boxx'), ['hold() at frame 7', '"boxx"', "Did you mean 'box'?", "'tray'"]);
  throws('both: no things told', () => kaiAt(7).hold('both', 'box'), ["hold('both') at frame 7", 'does not know any things', 'kai.things({box})']);
  throws('both: unknown grip', () => kaiAt(9).things(things).hold('both', 'box', {by: ['L', 'Rr']}), ['hold() at frame 9', '"Rr"', "Did you mean 'R'?", "'L'"]);
  const bare: Thing = {draw: null, grips: {handle: {shape: 'bar', size: 4, at: [0, 0]}}};
  throws('both: thing without L and R grips', () => kaiAt(3).things({bare}).hold('both', 'bare'), ["hold('both') at frame 3", '"bare" has no grip', 'by: [left, right]', "'handle'"]);
  throws('both: a thing set too far throws like reach', () => kaiAt(4).things(things).hold('both', 'box', {space: 'scene', at: [900, 835]}).frame(40), ["hold('both') at frame 4", "the thing's", 'out of reach', 'Fix:']);
  throws('both: a thing set too low while walking throws, naming the lock', () => kaiAt(0).things(things).walk({steps: 8}).at(30).hold('both', 'box', {space: 'scene', at: [650, 835]}).frame(70), ["hold('both') at frame 30", 'out of reach', 'walking']);
  throws('both: by is not a pair', () => kaiAt(3).things(things).hold('both', 'box', {by: 'L' as unknown as [string, string]}), ["hold('both') at frame 3", 'two grip names', '"L"']);
}

// ---- Locks and limits (plan 4, ticket 02): a lock holds its part, sitting and walking lock, out of reach throws.
{
  const place = camera({horizon: 300}).at(kai, [1, 3]);
  const mk = () => character(kai, {facing: 90, place}).at(0);
  const sofa = {seat: [1.0, 0.45, 3.0] as [number, number, number], back: [0.7, 0.85, 3.0] as [number, number, number], facing: 90};
  const ahead = (c: Character, dx: number) => (f: number): [number, number, number] => { const p = c.point('chest')(f); return [p[0] + dx, p[1], p[2]]; };
  /** What the body adds to the same scene reaching ahead of the chest by dx metres, at frame f. */
  const added = (scene: () => Character, dx: number, f: number, o: {lock?: ('hips' | 'chest' | 'feet' | 'heels')[]; at?: number} = {}) => {
    const q = scene().frame(f).pose, c = scene();
    const p = c.at(o.at ?? 0).reach('R', ahead(c, dx), {lock: o.lock}).frame(f).pose;
    return {shrug: (p.shrug ?? 0) - (q.shrug ?? 0), twist: p.twist - q.twist, chest: p.chest - q.chest, pelvis: p.pelvis - q.pelvis, down: q.root[1] - p.root[1], toes: p.footL - q.footL};
  };
  const free = added(mk, 0.7, 60);
  // Each lock holds its part; the others make up what they can.
  const lc = added(mk, 0.6, 60, {lock: ['chest']}), uc = added(mk, 0.6, 60);
  report(Math.abs(lc.twist) < 1e-9 && Math.abs(lc.chest - 4) < 1e-6 && lc.pelvis > uc.pelvis + 3 ? null : `lock chest: the chest stays (push only), the hips make up: ${JSON.stringify(lc)} vs ${JSON.stringify(uc)}`);
  const lh = added(mk, 0.6, 60, {lock: ['hips']});
  report(Math.abs(lh.pelvis) < 1e-9 && lh.twist > 20 ? null : `lock hips: the hips stay, the chest turns: ${JSON.stringify(lh)}`);
  const up = (dy: number) => { const c = mk(); return c.reach('R', (f) => { const p = c.point('chest')(f); return [p[0] + 0.1, p[1] + dy, p[2]]; }, {lock: undefined}); };
  const hi = up(0.4).frame(60).pose, hiFeet = (() => { const c = mk(); return c.reach('R', (f) => { const p = c.point('chest')(f); return [p[0] + 0.1, p[1] + 0.4, p[2]]; }, {lock: ['feet']}).frame(60).pose; })(), hiHeels = (() => { const c = mk(); return c.reach('R', (f) => { const p = c.point('chest')(f); return [p[0] + 0.1, p[1] + 0.4, p[2]]; }, {lock: ['heels']}).frame(60).pose; })();
  report(hi.footL > 5 && hiFeet.footL === 0 && hiHeels.footL === 0 ? null : `lock feet / heels: no rising on the toes (${hi.footL}, ${hiFeet.footL}, ${hiHeels.footL})`);
  // Seated: the hips and feet stay (the sofa carries him); walking: hips and feet are the walk's, Follow adds shoulder and chest only.
  const seated = () => mk().sit(sofa), walking = () => mk().walk({to: [4, 3]});
  const sa = added(seated, 0.5, 110, {at: 60}), wa = added(walking, 0.6, 70, {at: 30}), sta = added(mk, 0.6, 60);
  report(sa.shrug > 0.04 && Math.abs(sa.pelvis) < 1e-9 && Math.abs(sa.down) < 1e-9 && Math.abs(sa.toes) < 1e-9 ? null : `seated reach locks the hips: ${JSON.stringify(sa)}`);
  report(wa.shrug > 0.04 && wa.twist > 20 && Math.abs(wa.pelvis) < 1e-9 && Math.abs(wa.toes) < 1e-9 && sta.pelvis > 3 ? null : `walking reach locks hips and feet (standing gives hips ${sta.pelvis}): ${JSON.stringify(wa)}`);
  const legs = (c: Character, f: number) => ['kneeL', 'kneeR', 'ankleL', 'ankleR'].map((j) => c.frame(f).rig.j[j as 'kneeL']);
  { const c = walking(), w = walking().at(30).reach('R', ahead(c, 0.6)); report(legs(c, 70).every((p, i) => Math.hypot(p[0] - legs(w, 70)[i][0], p[1] - legs(w, 70)[i][1], p[2] - legs(w, 70)[i][2]) < 1e-6) ? null : 'walking reach leaves the legs untouched'); }
  // The other hand holding something steady limits the chest's turn (a quarter of it), the rest of the body makes up.
  const st = (() => { const c = mk().carry('L', 'cup', {steady: true}), q = mk().carry('L', 'cup', {steady: true}).frame(60).pose, p = c.reach('R', ahead(c, 0.6)).frame(60).pose; return {twist: p.twist - q.twist, pelvis: p.pelvis - q.pelvis}; })();
  report(st.twist < 0.3 * uc.twist && st.twist > 0 && st.pelvis > uc.pelvis ? null : `a steady other hand limits the chest turn: ${JSON.stringify(st)} vs ${JSON.stringify(uc)}`);
  // Where the hand lands: a reach with Follow brings the hand to the point (the palm half a hand short along the line from
  // the shoulder, as the arm alone always has), within a centimetre, for the floor and for a high shelf.
  for (const [name, dx, y] of [['floor', 0.2, 0.02], ['low shelf', 0.3, 0.3], ['high shelf', 0.15, 1.75]] as [string, number, number][]) {
    const c = mk().at(0), T = (f: number): [number, number, number] => { const p = c.point('chest')(f); return [p[0] + dx, y, p[2]]; };
    try {
      const fr = c.reach('R', T, {}).frame(50), r = fr.rig, j = r.j, h = kai.body.hand;
      const sub = (a: number[], b: number[]) => a.map((v, i) => v - b[i]), nrm = (a: number[]) => { const l = Math.hypot(a[0], a[1], a[2]); return a.map((v) => v / l); };
      const target = r.fromWorld(T(50)), fwd = nrm(sub(target, j.shoulderR)), arm = nrm(sub(j.wristR, j.elbowR));
      const palm = j.wristR.map((v, i) => v + arm[i] * h * 0.5), tip = palm.map((v, i) => v + fwd[i] * h * 0.5);
      const err = Math.hypot(...sub(tip, target)) * place.cam!.mph;
      report(err < 0.01 ? null : `${name}: the hand lands ${(err * 100).toFixed(1)} cm from the point`);
    } catch (e) { report(`${name}: reach throws: ${(e as Error).message}`); }
  }
  // Out of reach throws, in metres here, with where, how far short and the fix.
  throws('out of reach', () => { const c = mk(); c.at(5).reach('R', ahead(c, 2)).frame(30); }, ["reach('R') at frame 5", 'out of reach of his right hand', 'Follow used shoulder, chest, hips and toes', ' m out of reach', 'Fix: walk ', ' m closer']);
  throws('out of reach with a lock', () => { const c = mk(); c.reach('R', ahead(c, 0.7), {lock: ['hips']}).frame(30); }, ['Follow used shoulder, chest and toes; hips are locked (by the call)', 'Fix: unlock hips']);
  throws('out of reach with follow 0', () => { const c = mk(); c.reach('R', ahead(c, 0.5), {follow: 0}).frame(30); }, ['out of reach', 'Follow is off (follow: 0)', 'Fix: raise follow']);
  throws('out of reach, seated', () => { const c = mk().sit(sofa); c.at(60).reach('R', ahead(c, 0.7)).frame(110); }, ['hips and feet are locked (he is seated)', 'Fix: move the point', 'he is seated']);
  throws('out of reach, walking', () => { const c = walking(); c.at(30).reach('R', ahead(c, 0.7)).frame(70); }, ['Follow used shoulder and chest; hips and feet are locked (he is walking)', 'reach once he is standing and still']);
  throws('arm control out of reach', () => { const sh = mk().frame(0).rig.j.shoulderR; mk().at(3).arm('R', {to: [sh[0] + 4, sh[1], sh[2]]}).frame(30); }, ["arm('R') at frame 3", 'out of reach', 'Fix: ']);
  throws('a lock that is not one of the four', () => mk().reach('R', [1.5, 1, 2.95], {lock: ['knees' as never]}), ["reach() at frame 0", 'unknown lock "knees"', "'hips', 'chest', 'feet', 'heels'"]);
  throws('follow outside 0..1', () => mk().reach('R', [1.5, 1, 2.95], {follow: 2}), ['reach() at frame 0', 'follow 2 is out of range', '0..1']);
  // The px scene says px. A hand-over (give) never throws: it keeps its own stop.
  throws('out of reach in px', () => character(kai, {facing: 90, place: {x: 600, y: 900, scale: 60}}).reach('R', [900, 700]).frame(30), ['px out of reach', 'Fix: walk ']);
  { const a = character(leela, {facing: 90, place: {x: 600, y: 900, scale: 60}}).at(0), b = character(kai, {facing: -90, place: {x: 1100, y: 900, scale: 60}}).at(0);
    let ok = true; try { a.give('R', 'cup', b, {at: 40}).frame(40); b.frame(40); } catch { ok = false; }
    report(ok ? null : 'give still never throws for a far hand-over'); }
}

// ---- pickUp and putDown (plan 4, ticket 05) ----
{
  const mug: Thing = {...realCup, base: 15};
  const T = {box, tray, mug};
  const mk = () => kaiAt().things(T);
  /** How far each hand's seat is from its grip on the box (head heights), at frame f. */
  const miss2 = (c: Character, f: number) => {
    const fr = c.frame(f), b = fr.rig.body, pr = fr.pair!;
    return (['L', 'R'] as const).map((sd) => {
      const g = box.grips[sd], {shape, c: cc} = gripHand(g, g.size / (b.hand * 100)), sg = sd === 'L' ? 1 : -1, a = (sg * shape.pro * Math.PI) / 180;
      const F = fr.rig.frames[`hand${sd}`], w = fr.rig.j[`wrist${sd}`];
      const seat = [0, 1, 2].map((i) => w[i] + b.hand * (cc[0] * F.f[i] + cc[1] * (F.u[i] * Math.cos(a) + F.l[i] * Math.sin(a))));
      const goal = onThing(pr.at, pr.tilt, g.at);
      return Math.hypot(...seat.map((v, i) => v - goal[i]));
    });
  };
  const firstHeld = (c: Character, side: 'L' | 'R', from = 0, to = 160) => { const out: number[] = []; let prev: string | undefined = c.frame(from).held[side]; for (let f = from + 1; f < to; f++) { const h = c.frame(f).held[side]; if (h !== prev) out.push(f); prev = h; } return out; };
  const table: [number, number] = [640, 810], floor: [number, number] = [640, 900];
  const pickOne = (o = {}) => mk().at(5).pickUp('R', 'mug', {from: table, ...o});
  // What is held changes on one frame, the frame of the grip beat; a put-down on the frame of the release beat.
  const one = pickOne().at(70).putDown('R', {to: [560, 810]});
  const grip = pickOne().atBeat('grip').cursor;
  report(JSON.stringify(firstHeld(one, 'R')) === JSON.stringify([grip, 70 + 16]) ? null : `one hand: held changes at ${firstHeld(one, 'R')}, the grip beat is ${grip} and the release 86`);
  const two = mk().at(5).pickUp('both', 'box', {from: floor}).at(70).putDown('both', {to: [700, 800]});
  report(JSON.stringify(firstHeld(two, 'L')) === JSON.stringify([21, 86]) && JSON.stringify(firstHeld(two, 'R')) === JSON.stringify([21, 86]) ? null : `both hands: held changes at ${firstHeld(two, 'L')} and ${firstHeld(two, 'R')}`);
  report(two.frame(30).held.L === 'box' && two.frame(30).held.R === 'box' && two.frame(30).pair?.thing === 'box' ? null : 'both hands hold the box once the grip closes');
  // Frame.things: lying at the spot before, where it is in his hands, where it was left.
  const org = (pt: [number, number], base: number): [number, number] => [pt[0], pt[1] - base * 0.6];
  const at = (c: Character, f: number, n: string) => c.frame(f).things![n];
  const near = (a: number[], b: number[], tol: number) => Math.hypot(a[0] - b[0], a[1] - b[1]) < tol;
  report(near(at(one, 0, 'mug').at, org(table, 15), 0.01) && at(one, 0, 'mug').held === null ? null : `lying before the pick-up: ${JSON.stringify(at(one, 0, 'mug'))}`);
  report(near(at(one, grip, 'mug').at, org(table, 15), 3) && at(one, grip, 'mug').held === 'R' ? null : `at the grip the mug is in the hand on its spot: ${JSON.stringify(at(one, grip, 'mug'))}`);
  report(at(one, grip + 30, 'mug').held === 'R' && !near(at(one, grip + 30, 'mug').at, org(table, 15), 20) ? null : 'the mug is carried away from its spot');
  report(near(at(one, 150, 'mug').at, org([560, 810], 15), 0.01) && at(one, 150, 'mug').held === null ? null : `left where it was put down: ${JSON.stringify(at(one, 150, 'mug'))}`);
  report(near(at(two, 23, 'box').at, org(floor, 33), 1) && at(two, 23, 'box').held === 'both' ? null : `the box in both hands at the floor spot: ${JSON.stringify(at(two, 23, 'box'))}`);
  report(near(at(two, 150, 'box').at, org([700, 800], 33), 0.01) && at(two, 150, 'box').held === null ? null : `the box left on the table: ${JSON.stringify(at(two, 150, 'box'))}`);
  report(kaiAt(0).frame(10).things === undefined ? null : 'a frame with no pick-up has no things');
  // The hand is on the grip: the hands at the grip frame are where the thing lies (both hands within 1 cm of their grips).
  report(Math.max(...miss2(two, 24)) < 0.04 ? null : `both hands on the box's grips at frame 24: ${miss2(two, 24)}`);
  // The body helps: off the floor he squats, off a table top he does not.
  const drop = (c: Character, f: number) => c.frame(f).pose.root[1];
  const fl = drop(mk().at(5).pickUp('both', 'box', {from: floor}), 21), tb = drop(mk().at(5).pickUp('both', 'box', {from: [640, 780]}), 21);
  report(fl < -1 && tb > -0.25 && tb > fl + 0.8 ? null : `floor pick squats (root ${fl.toFixed(2)}), table pick does not (root ${tb.toFixed(2)})`);
  // Beats overridable, in values, length and function; atBeat lands on them.
  const long = pickOne({reach: {dur: 30}, grip: {dur: 10}, lift: {dur: 24}});
  report(long.atBeat('grip').cursor === 35 && long.atBeat('lift').cursor === 45 && long.atBeat('end').cursor === 69 ? null : `override lengths: grip ${long.atBeat('grip').cursor}, lift ${long.atBeat('lift').cursor}, end ${long.atBeat('end').cursor}`);
  report(JSON.stringify(firstHeld(long, 'R', 0, 80)) === '[35]' ? null : `held changes on the overridden grip beat: ${firstHeld(long, 'R', 0, 80)}`);
  report(pickOne().atBeat('reach').cursor === 5 && pickOne().atBeat('end').cursor === 5 + 46 ? null : 'default beats: reach at the call, end after 46 frames');
  const arr = pickOne({lift: {to: [0.4, -0.5, 0.2]}}), fn = pickOne({lift: {to: () => [0.4, -0.5, 0.2]}}), plain = pickOne();
  same('lift.to as a function giving the same spot', arr, fn, [10, 25, 30, 41, 60]);
  report(diff(flatten(arr.frame(60)), flatten(plain.frame(60)), 1e-3).length ? null : 'lift.to changes where the thing is carried');
  throws('pickUp: follow 0 cannot reach the floor', () => mk().at(5).pickUp('both', 'box', {from: floor, follow: 0}).frame(21), ["pickUp('both') at frame 5", 'out of reach', 'raise follow']);
  report(diff(flatten(mk().at(5).pickUp('R', 'mug', {from: table}).frame(16)), flatten(mk().at(5).pickUp('R', 'mug', {from: table, reach: {follow: 1}}).frame(16)), 1e-6).length === 0 ? null : 'reach.follow 1 is the default');
  report(JSON.stringify(Object.keys(moves)) === JSON.stringify(['wave', 'drink', 'pickUp', 'putDown', 'press', 'write', 'unlock']) ? null : `shipped moves: ${Object.keys(moves)}`);
  // He looks at the thing while he reaches, unless look: false.
  const lookF = (o: object) => pickOne(o).frame(14).pose.head.yaw;
  report(Math.abs(lookF({}) - lookF({look: false})) > 1 ? null : 'he looks at the thing while he reaches');
  // The beat list: every value runs (see the beat list test above); its beats are the move's beats.
  report(JSON.stringify(Object.keys(listBeats().find((m) => m.calls[0] === 'pickUp')!.beats)) === '["reach","grip","lift"]' && JSON.stringify(Object.keys(listBeats().find((m) => m.calls[0] === 'putDown')!.beats)) === '["lower","release","back"]' ? null : 'the beat list has the pick-up and put-down beats');
  // The miss report checks the reach and lower beats (the hand on its grip) and finds them on target.
  for (const [n, c] of [['one-hand pick-up and put-down', one], ['two-handed pick-up and put-down', two]] as [string, Character][]) {
    const r = checkMove(() => c, {from: 0, to: 150});
    report(r.aims.length === 0 && r.aimed > 0 ? null : `${n}: the miss report ${r.aimed ? 'flagged' : 'did not check'} the hands: ${formatReport(r)}`);
  }
  // Errors, plan-1 style.
  throws('pickUp: unknown thing', () => mk().at(4).pickUp('R', 'mugg', {from: table}), ['pickUp() at frame 4', '"mugg"', "Did you mean 'mug'?", "'box'"]);
  throws('pickUp: no things told', () => kaiAt(4).pickUp('R', 'mug', {from: table}), ['pickUp() at frame 4', 'does not know any things', 'kai.things({mug})']);
  throws('pickUp: no from', () => mk().at(4).pickUp('R', 'mug', {}), ['pickUp() at frame 4', 'from is missing']);
  throws('pickUp: unknown option', () => mk().at(4).pickUp('R', 'mug', {from: table, lifft: {}} as never), ['pickUp() at frame 4', '"lifft"', "Did you mean 'lift'?"]);
  throws('pickUp: unknown beat value', () => mk().at(4).pickUp('R', 'mug', {from: table, grip: {len: 3}} as never), ['pickUp() at frame 4', '"len"', "Allowed grip values: 'dur'."]);
  throws('pickUp: value out of range', () => mk().at(4).pickUp('R', 'mug', {from: table, reach: {dur: 500}}), ['pickUp() at frame 4', 'reach.dur 500', '2..90']);
  throws('pickUp: unknown grip', () => mk().at(4).pickUp('R', 'mug', {from: table, by: 'handel'}), ['pickUp() at frame 4', '"handel"', "Did you mean 'handle'?"]);
  throws('pickUp: both needs two grips', () => mk().at(4).pickUp('both', 'box', {from: floor, by: 'L'}), ['pickUp() at frame 4', 'two grip names']);
  throws('pickUp: bad side', () => mk().at(4).pickUp('Q' as 'L', 'mug', {from: table}), ['pickUp() at frame 4', '"Q"', "Allowed sides: 'L', 'R'."]);
  throws('pickUp: out of reach throws like reach', () => mk().at(4).pickUp('R', 'mug', {from: [1400, 810]}).frame(10), ["pickUp('R') at frame 4", 'out of reach', 'Fix:']);
  throws('pickUp: both, out of reach', () => mk().at(4).pickUp('both', 'box', {from: [1400, 900]}).frame(10), ["pickUp('both') at frame 4", 'out of reach']);
  throws('putDown: nothing held', () => mk().at(3).putDown('R', {to: [560, 810]}), ['putDown() at frame 3', 'nothing is held', 'in his right hand', 'pickUp']);
  throws('putDown: only one hand holds', () => mk().at(3).carry('R', 'mug').at(30).putDown('both', {to: [560, 810]}), ['putDown() at frame 30', 'nothing is held in both hands', 'left: nothing', 'right: mug']);
  throws('putDown: no to', () => mk().at(3).carry('R', 'mug').at(30).putDown('R', {}), ['putDown() at frame 30', 'to is missing']);
}

// ---- Reach checks (plan 4, ticket 07): the miss report flags a reach point or grip off its target, and is quiet on a good one ----
{
  const calm = (name: string, ch: Character, to = 100) => {
    const r = checkMove(() => ch, {from: 0, to});
    report(r.aims.length === 0 ? null : `${name}: a good reach was flagged: ${formatReport(r)}`);
    return r.aimed;
  };
  const counts = [...followProofs.map((c, i) => calm(`FollowProof row ${i}`, c)), ...withProofs.map((c, i) => calm(`WithProof row ${i}`, c)), ...pairProofs.map((c, i) => calm(`TwoHandedProof row ${i}`, c, 90))];
  report(counts.filter((n) => n > 0).length >= 10 ? null : `the proof scenes were not checked: ${counts.join(',')}`);
  // The frame says what Follow used and what was locked, for the Debug view and the sheet.
  {
    const c = character(kai, {facing: 90, place: {x: 600, y: 900, scale: 60}}).at(0), sh = c.frame(0).rig.s.shoulderR;
    const fr = c.reach('R', [sh[0] + 2.0 * 60, sh[1], sh[2]], {lock: ['hips'], look: false}).frame(40);
    report(fr.aims.R?.locks?.includes('hips') && fr.follow.R && Math.abs(fr.follow.R.twist) + Math.abs(fr.follow.R.lean) > 1 && fr.follow.R.hinge === 0 ? null : `the frame names the locks and Follow's stages: ${JSON.stringify([fr.aims.R?.locks, fr.follow.R])}`);
  }
  // A deliberate miss: a hand change after the hand landed moves the point off its target (the report says call, frame and how far).
  {
    const penThing: Thing = {draw: null, grips: {hold: {shape: 'bar', size: 6, at: [0, 0], in: 'tips', axis: -90, thumb: 'tip'} as Grip}, points: {tip: [0, 40]}};
    const mk = (facing = 90) => character(kai, {facing, place: {x: 600, y: 900, scale: 60}}).at(0).things({pen: penThing, box, tray});
    const s0 = mk().frame(0).rig.s.shoulderR, t: [number, number, number] = [s0[0] + 60, s0[1] - 6, s0[2]];
    const flag = (name: string, ch: Character, what: string, call: string) => {
      const r = checkMove(() => ch, {from: 0, to: 90}), m = r.aims[0];
      report(m && m.what === what && m.call === call && m.worst > 1 && m.first >= 41 && m.first <= 60 ? null : `${name}: the miss was not reported: ${formatReport(r)}`);
      return formatReport(r);
    };
    const sj = mk().frame(0).rig.j.shoulderR, bent = {shape: {curl: {index: [70, 70, 70] as [number, number, number]}}};
    report(/missed its target frames 4\d-90, worst \d+\.\d cm/.test(flag('index forced off', mk().reach('R', t, {with: 'index', look: false}).at(40).hand('R', bent), 'index', "reach('R')")) ? null : 'the report line names the frames and the distance in cm');
    flag('pen tip forced off', mk().reach('R', t, {with: 'tip', held: 'pen', angle: 45, look: false}).at(40).hand('R', {shape: {turn: 20}}), 'tip', "reach('R')");
    flag('pinch forced off', mk().reach('R', t, {with: 'pinch', look: false}).at(40).hand('R', {shape: {thumb: {ab: 70}}}), 'pinch', "reach('R')");
    flag('palm forced off', mk().reach('R', t, {look: false}).at(40).hand('R', {wrist: 50}), 'palm', "reach('R')");
    flag('arm with index forced off', mk().arm('R', {to: [sj[0] + 0.9, sj[1] - 0.2, sj[2] + 0.1], with: 'index', exact: true}).at(40).hand('R', bent), 'index', "arm('R')") ;
    flag('a grip of a two-handed hold forced off', mk().at(5).hold('both', 'box').at(40).hand('L', {shape: {turn: 20}}), 'seat', "hold('both')");
  }
}

// ---- press, write, unlock (plan 4, ticket 06) ----
{
  const pen: Thing = {draw: null, grips: {hold: {shape: 'bar', size: 6, at: [0, 0], in: 'tips', axis: -90, thumb: 'tip'} as Grip}, points: {tip: [0, 40]}};
  const place = {x: 600, y: 900, scale: 60};
  const mk = () => character(kai, {facing: 90, place}).things({pen, key: pen}).at(0);
  const sh = mk().frame(0).rig.s.shoulderR, PX = place.scale;
  const cmOf = (fr: Frame, px: number) => (px / place.scale) * (170 / personHeight(fr.rig.body));
  const button: [number, number] = [sh[0] + 1.1 * PX, sh[1] + 0.2 * PX], flat3 = (p: [number, number], z = mk().frame(0).rig.s.chest[2]): [number, number, number] => [p[0], p[1], z];
  /** Distance (cm) from a scene spot [x, y, z] to a point of the hand in a frame. */
  const gap = (fr: Frame, what: string, spot: [number, number, number], h: ReturnType<typeof heldIn>['R'] = null) => {
    const p = pointIn(fr.rig, 'R', fr.rig.pose.handR, h, what), g = fr.rig.fromWorld(spot);
    return Math.hypot(p[0] - g[0], p[1] - g[1], p[2] - g[2]) * (170 / personHeight(fr.rig.body));
  };
  const calm = (name: string, c: Character, to: number) => {
    const r = checkMove(() => c, {from: 0, to});
    report(r.aims.length === 0 && r.aimed >= 6 ? null : `${name}: the report should be quiet and have checked the contact beats: ${formatReport(r)}`);
  };

  // press: the index fingertip on the button through reach and push, in about a centimetre and out.
  {
    const c = mk().press('R', {at: button, look: false}), B = Object.fromEntries(c.beatFrames());
    report(B.reach === 0 && B.push === 16 && B.back === 24 && B.end === 40 ? null : `press beats: ${JSON.stringify(B)}`);
    report(c.frame(40).pose.handR.pose !== 'point' ? null : 'press: the hand is home at the end');
    const at = (f: number) => gap(c.frame(f), 'index', flat3(button), null);
    report([18, 20, 22].every((f) => at(f) < 1.2) && at(16) < 0.6 ? null : `press: the fingertip is on the button through the contact beats: ${[16, 18, 20, 23].map((f) => at(f).toFixed(2))}`);
    const mid = Math.max(...[17, 18, 19, 20, 21].map(at));
    report(mid > 0.7 && mid < 1.3 && at(24) < 0.6 ? null : `press: goes in about 1 cm and out again: ${mid.toFixed(2)} cm at most, ${at(24).toFixed(2)} after`);
    report(c.frame(20).pose.handR.pose === 'point' ? null : 'press: the finger points');
    calm('press', c, 60);
    // Standing, seated and a far-high button all land (far: Follow helps).
    const far = mk().press('R', {at: [sh[0] + 1.9 * PX, sh[1] - 0.5 * PX], look: false});
    report(gap(far.frame(20), 'index', flat3([sh[0] + 1.9 * PX, sh[1] - 0.5 * PX])) < 1.3 ? null : 'press: a far button lands too');
  }
  // write: the tip on the surface's plane, running along the line in loops; seated with hips locked.
  {
    // Paper at 0.7 (was 0.8) and desk at 1.1 (was 1.15): the 06a cap removed the doubled chest lean the old geometry needed to reach the paper (ticket 06a).
    const desk = sh[1] + 1.3 * PX, paper: [number, number] = [sh[0] + 0.7 * PX, desk];
    const c = mk().carry('R', 'pen').at(30).write('R', 'pen', {on: {at: paper}, look: false});
    const B = Object.fromEntries(c.beatFrames()), W0 = B.write;
    report(W0 === 46 && B.back === 94 && B.end === 110 ? null : `write beats: ${JSON.stringify(B)}`);
    const tip = (f: number) => { const fr = c.frame(f), p = pointIn(fr.rig, 'R', fr.rig.pose.handR, heldIn(fr, {pen}).R, 'tip'); return {fr, s: fr.rig.toScene(p)}; };
    const inPlane = Math.max(...[W0 + 2, W0 + 10, W0 + 20, W0 + 30, W0 + 46].map((f) => { const {fr, s: q} = tip(f); return Math.abs(cmOf(fr, q[1] - paper[1])); }));
    report(inPlane < 1 ? null : `write: the tip stays in the surface's plane (${inPlane.toFixed(2)} cm off)`);
    const xs = [W0, W0 + 12, W0 + 24, W0 + 36, W0 + 47].map((f) => tip(f).s[0]);
    const run = cmOf(c.frame(W0), xs[4] - xs[0]);
    report(run > 6 && run < 10 && xs.every((x, i) => i === 0 || x >= xs[i - 1] - 0.5 * 1) ? null : `write: the line runs a few words' width along the surface: ${run.toFixed(1)} cm`);
    const depth = [W0 + 3, W0 + 7, W0 + 11, W0 + 15].map((f) => c.frame(f).rig.s.handR[2]);
    report(Math.max(...depth) - Math.min(...depth) > 0.3 ? null : 'write: the tip makes loops (it moves across the line too)');
    report(heldIn(c.frame(W0 + 10), {pen}).R !== null && c.frame(W0 + 10).angle.R === 60 ? null : 'write: the pen is held at 60 degrees');
    calm('write', c, 130);
    // The heel of the hand stays near the surface (wrist about 3.5 cm up, forearm low), the tip still on the plane; heel: false lets it float.
    {
      const wristUp = (cc: Character, f: number) => { const fr = cc.frame(f); return cmOf(fr, paper[1] - fr.rig.s.wristR[1]); };
      const floaty = mk().carry('R', 'pen').at(30).write('R', 'pen', {on: {at: paper}, look: false, heel: false});
      const fs = [W0 + 8, W0 + 20, W0 + 34];
      report(fs.every((f) => wristUp(c, f) < 6 && wristUp(c, f) < wristUp(floaty, f) - 1) ? null : `write: the heel of the hand rests near the surface: ${fs.map((f) => wristUp(c, f).toFixed(1))} against ${fs.map((f) => wristUp(floaty, f).toFixed(1))} cm`);
      report(Math.max(...fs.map((f) => Math.abs(cmOf(c.frame(f), tip(f).s[1] - paper[1])))) < 1 ? null : 'write: with the heel down the tip is still in the plane');
      report(Math.max(...[W0 + 2, W0 + 10, W0 + 30].map((f) => Math.abs(c.frame(f).pose.handR.wrist))) > 5 ? null : 'write: the wrist bends (the loops come from the wrist, not the arm)');
    }
    // The other hand lies on the paper beside the line by default; 'rest' lies back on the desk; false leaves it alone.
    {
      const lay = (c2: Character) => { const fr = c2.frame(W0 + 20), p = pointIn(fr.rig, 'L', fr.rig.pose.handL, null, 'palm'), q = fr.rig.toScene(p); return {fr, q}; };
      const {fr, q} = lay(c), none = mk().carry('R', 'pen').at(30).write('R', 'pen', {on: {at: paper}, look: false, other: false}), rest = mk().carry('R', 'pen').at(30).write('R', 'pen', {on: {at: paper}, look: false, other: 'rest'});
      report(fr.aims.L && fr.aims.L.what === 'palm' && Math.abs(cmOf(fr, q[1] - paper[1])) < 3 && Math.abs(cmOf(fr, q[0] - paper[0])) < 20 ? null : `write: the other hand lies on the paper: ${cmOf(fr, q[1] - paper[1]).toFixed(1)} cm off the surface, ${cmOf(fr, q[0] - paper[0]).toFixed(1)} along`);
      report(none.frame(W0 + 20).aims.L === undefined && lay(none).q[1] > paper[1] + 5 ? null : 'write: other: false leaves the other arm alone (hanging, not on the paper)');
      report(rest.frame(W0 + 20).aims.L && lay(rest).q[0] < q[0] - 3 ? null : "write: other: 'rest' lies further back");
      const back = c.frame(B.end + 8);
      report(back.aims.L === undefined ? null : 'write: the other hand goes home with the pen hand');
      throws('write: unknown other', () => mk().carry('R', 'pen').at(30).write('R', 'pen', {on: {at: paper}, other: 'both' as never}), ['write() at frame 30', '"both"', "'paper'"]);
      throws('write: heel out of range', () => mk().carry('R', 'pen').at(30).write('R', 'pen', {on: {at: paper}, heel: 40}), ['write() at frame 30', 'heel 40', '0..15']);
    }
    // Seated, hips locked: the report is quiet, the frame says the hips were locked, and the hips stay in the sit.
    const seat = {seat: [600 - 0.35 * PX, 900 - 1.85 * PX] as [number, number], back: [600 - 1.0 * PX, 900 - 3.2 * PX] as [number, number], facing: 90};
    const dk = 900 - 3.0 * PX, sp: [number, number] = [600 + 1.1 * PX, dk];
    const seated = mk().sit(seat).at(40).carry('R', 'pen').at(70).write('R', 'pen', {on: {at: sp}, look: false});
    const fr = seated.frame(100);
    report(fr.aims.R?.locks?.includes('hips') && fr.aims.R.what === 'tip' ? null : `write seated: the hips are locked: ${JSON.stringify(fr.aims.R)}`);
    calm('write seated', seated, 170);
    report(Math.abs(fr.pose.pelvis - mk().sit(seat).frame(100).pose.pelvis) < 3 ? null : 'write seated: the hips stay in the sit');
    // Overridable: lengths move the beats, values change what happens, atBeat lands on them.
    const o = mk().carry('R', 'pen').at(30).write('R', 'pen', {on: {at: paper}, look: false, reach: {dur: 30}, write: {dur: 20, width: 16}});
    const OB = Object.fromEntries(o.beatFrames());
    report(OB.write === 60 && OB.back === 80 && OB.end === 96 ? null : `write: beat lengths are overridable: ${JSON.stringify(OB)}`);
    const wide = cmOf(o.frame(60), o.frame(80).rig.toScene(pointIn(o.frame(80).rig, 'R', o.frame(80).rig.pose.handR, heldIn(o.frame(80), {pen}).R, 'tip'))[0] - o.frame(60).rig.toScene(pointIn(o.frame(60).rig, 'R', o.frame(60).rig.pose.handR, heldIn(o.frame(60), {pen}).R, 'tip'))[0]);
    report(wide > 12 ? null : `write: width 16 runs further (${wide.toFixed(1)} cm)`);
    const a = c.atBeat('write').cursor, b = c.atBeat('back', 2).cursor;
    report(a === 46 && b === 96 ? null : `write: atBeat lands on the beats: ${a} ${b}`);
  }
  // unlock: tip in along the key's axis, turns 90 and back, out.
  {
    const lock: [number, number] = [sh[0] + 1.2 * PX, sh[1] + 0.5 * PX];
    const c = mk().carry('R', 'key').at(30).unlock('R', 'key', {at: lock, look: false}), B = Object.fromEntries(c.beatFrames());
    report(B.reach === 30 && B.insert === 46 && B.turn === 56 && B.pull === 74 && B.back === 84 && B.end === 100 ? null : `unlock beats: ${JSON.stringify(B)}`);
    const at = (f: number) => gap(c.frame(f), 'tip', flat3(lock), heldIn(c.frame(f), {key: pen}).R);
    report(at(45) > 2.3 && at(45) < 3.6 && at(56) < 1 && at(60) < 1 && at(65) < 1 && at(73) < 1 && at(83) > 2.3 && at(83) < 3.6 ? null : `unlock: the tip is 3 cm out, goes in, stays in through the turn, comes out: ${[45, 56, 60, 65, 73, 83].map((f) => at(f).toFixed(2))}`);
    const roll = (f: number) => c.frame(f).turn.R;
    report(roll(46) === 0 && Math.abs(roll(65) - 90) < 0.5 && roll(73) < 1 && roll(95) === 0 ? null : `unlock: the key turns 90 and back: ${[46, 56, 65, 73].map(roll)}`);
    report(c.frame(65).angle.R === 90 ? null : 'unlock: the key points forward into the lock');
    calm('unlock', c, 120);
    const half = mk().carry('R', 'key').at(30).unlock('R', 'key', {at: lock, look: false, turn: {degrees: 45}});
    report(Math.abs(half.frame(65).turn.R - 45) < 0.5 ? null : 'unlock: turn.degrees sets how far it turns');
    const fn = mk().carry('R', 'key').at(30).unlock('R', 'key', {at: lock, look: false, turn: {degrees: (u: number) => 30 * u}});
    report(Math.abs(fn.frame(74).turn.R - 30) < 1.5 ? null : 'unlock: turn.degrees as a function of the beat');
    const long = mk().carry('R', 'key').at(30).unlock('R', 'key', {at: lock, look: false, insert: {dur: 20}});
    report(long.atBeat('turn').cursor === 66 && long.atBeat('end').cursor === 110 ? null : `unlock: insert.dur moves the later beats: ${long.atBeat('turn').cursor}`);
  }
  // The beats' own values: press.push depth and function form.
  {
    const deep = mk().press('R', {at: button, look: false, push: {depth: 3}}), fn = mk().press('R', {at: button, look: false, push: {depth: () => 2}});
    const d = (c: Character) => Math.max(...[17, 18, 19, 20, 21].map((f) => gap(c.frame(f), 'index', flat3(button))));
    report(d(deep) > 2.5 && Math.abs(d(fn) - 2) < 0.4 ? null : `press: push.depth (number and function): ${d(deep).toFixed(2)} ${d(fn).toFixed(2)}`);
    report(mk().press('R', {at: button, reach: {dur: 30}}).atBeat('push').cursor === 30 ? null : 'press: reach.dur moves the push beat');
  }
  // He looks at the target during the reach, unless look: false or the scene set a look.
  {
    const lowSpot: [number, number] = [sh[0] + 1.0 * PX, sh[1] + 2.2 * PX];
    const a = mk().press('R', {at: lowSpot}), b = mk().press('R', {at: lowSpot, look: false}), c = mk().look('ahead').press('R', {at: lowSpot});
    report(a.frame(22).pose.head.pitch > b.frame(22).pose.head.pitch + 3 ? null : 'press: he looks at the button');
    same('press: a look the scene set wins', c, mk().look('ahead').press('R', {at: lowSpot, look: false}), [10, 22, 40]);
  }
  // Errors, plan-1 style.
  throws('write: nothing held', () => mk().at(5).write('R', 'pen', {on: {at: [sh[0] + 60, sh[1] + 40]}}), ['write() at frame 5', 'nothing is held', 'his right hand', 'hold or carry']);
  throws('write: another thing held', () => mk().carry('R', 'key').at(30).write('R', 'pen', {on: {at: [sh[0] + 60, sh[1] + 40]}}), ['write() at frame 30', '"key" is held, not "pen"']);
  throws('write: unknown point', () => mk().carry('R', 'pen').at(30).write('R', 'pen', {on: {at: [sh[0] + 60, sh[1] + 40]}, point: 'tpi'}), ['write() at frame 30', 'unknown point "tpi"', "Did you mean 'tip'?"]);
  throws('write: unknown thing', () => mk().carry('R', 'pen').at(30).write('R', 'penn', {on: {at: [sh[0] + 60, sh[1] + 40]}}), ['write() at frame 30', '"penn"', "Did you mean 'pen'?"]);
  throws('write: things not told', () => character(kai, {facing: 90, place}).carry('R', 'pen').at(30).write('R', 'pen', {on: {at: [sh[0] + 60, sh[1] + 40]}}), ['write() at frame 30', 'does not know any things', 'kai.things({pen})']);
  throws('write: no surface', () => mk().carry('R', 'pen').at(30).write('R', 'pen', {} as never), ['write() at frame 30', 'on is missing']);
  throws('unlock: no lock', () => mk().carry('R', 'key').at(30).unlock('R', 'key', {} as never), ['unlock() at frame 30', 'at is missing']);
  throws('press: no button', () => mk().at(4).press('R', {} as never), ['press() at frame 4', 'at is missing']);
  throws('press: unknown option', () => mk().at(4).press('R', {at: button, pusch: {}} as never), ['press() at frame 4', '"pusch"', "Did you mean 'push'?"]);
  throws('press: unknown value', () => mk().at(4).press('R', {at: button, push: {deph: 2}} as never), ['press() at frame 4', '"deph"', "Allowed push values: 'dur', 'depth'."]);
  throws('press: value out of range', () => mk().at(4).press('R', {at: button, push: {depth: 40}}), ['press() at frame 4', 'push.depth 40', '0..5']);
  throws('press: bad side', () => mk().at(4).press('Q' as 'L', {at: button}), ['press() at frame 4', '"Q"']);
  throws('press: out of reach (ticket 02)', () => mk().at(4).press('R', {at: [sh[0] + 9 * PX, sh[1]]}).frame(30), ["press('R') at frame 4", 'out of reach', 'Fix: ']);
  throws('unlock: out of reach', () => mk().carry('R', 'key').at(30).unlock('R', 'key', {at: [sh[0] + 9 * PX, sh[1]]}).frame(60), ["unlock('R') at frame 30", 'out of reach']);
  // A deliberate miss in a contact beat is reported with the call.
  {
    const bent = {shape: {curl: {index: [70, 70, 70] as [number, number, number]}}};
    const r = checkMove(() => mk().press('R', {at: button, look: false}).at(20).hand('R', bent), {from: 0, to: 60});
    report(r.aims.some((m) => m.call === "press('R')" && m.what === 'index') ? null : `press: a knocked fingertip is reported: ${formatReport(r)}`);
  }
}


// ---- The miss report on two-handed picks: quiet while both hands go to, hold and leave the grips; loud for a real miss.
{
  const place = stage.at(kai, [1, 3]);
  const start = () => character(kai, {facing: 90, place}).things(reachThings);
  const pickPut = () => start().at(0).pickUp('both', 'box', {from: [1.5, 0, 3]}).atBeat('end').walk({to: [2.4, 3]}).atBeat('end').stand().after(40).putDown('both', {to: [2.85, 0.45, 3]});
  for (const [name, mk, to] of [['two-handed pick-up, a walk and put-down', pickPut, 260], ['two-handed pick-up alone', () => start().at(0).pickUp('both', 'box', {from: [1.5, 0, 3]}), 80], ['the high shelf, box and table scene', shelfBoxTable, 260]] as [string, () => Character, number][]) {
    let r;
    try { r = checkMove(mk, {from: 0, to}); } catch (e) { report(`${name}: ${(e as Error).message}`); continue; }
    report(!r.misses.length && !r.aims.length && r.aimed > 20 ? null : `${name}: the report should be quiet: ${formatReport(r)}`);
  }
  // A grip knocked off while the box is held is still reported.
  const r = checkMove(() => start().at(0).pickUp('both', 'box', {from: [1.5, 0, 3]}).at(60).hand('L', {shape: {turn: 20}}), {from: 0, to: 100});
  report(r.aims.some((m) => m.what === 'seat' && m.side === 'L') ? null : `a knocked grip is reported: ${formatReport(r)}`);
}

// ---- ReachProof (plan 4, ticket 09): the four proof scenes are clean in the miss report, and a point of a held thing is where the
// ---- hand puts it after he has walked in a staged scene (pointIn and Frame.things once dropped the root's ground offset) ----
{
  for (const s of reachScenes) {
    const r = checkMove(() => s.ch, {from: 0, to: s.end});
    report(r.aims.length === 0 && r.aimed > 0 ? null : `ReachProof ${s.name}: ${formatReport(r)}`);
  }
  const stage = camera({horizon: 330, height: 1.45, focal: 1500});
  const lock: [number, number, number] = [1.15, 0.7, 2.95];
  const c = character(kai, {facing: 90, place: stage.at(kai, [0.05, 3])}).things(proofThings).at(0).carry('R', 'key').walk({to: [0.8, 3]}).atBeat('end').stand().after(10).unlock('R', 'key', {at: lock});
  const r = checkMove(() => c, {from: 0, to: 140});
  report(r.aims.length === 0 && r.aimed > 0 ? null : `unlock after a walk in a staged scene: ${formatReport(r)}`);
  // The key held in the hand is reported where it is in the world (it was reported about the start spot after a walk).
  const hf = c.frame(58), hand = hf.rig.toWorld(hf.rig.j.wristR), kp = hf.things;
  report(kp === undefined || Math.abs(hand[0] - 0.8) < 0.6 ? null : `Frame.things after a walk: hand at x ${hand[0].toFixed(2)}`);
}

if (record) {
  writeFileSync(DATA, JSON.stringify(fresh, null, 1) + '\n');
  console.log(`recorded ${Object.keys(fresh).length} scenes to ${DATA}`);
} else {
  for (const m of fails) console.log('FAIL ' + m);
  console.log(`numbers: ${passed} passed, ${fails.length} failed`);
  if (fails.length) process.exit(1);
}
