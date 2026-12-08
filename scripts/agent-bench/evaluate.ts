// Runs a task's oracle over an agent's scene (bundled together with it by evaluate.mjs). Condition `lib`: the scene exports
// `build()` returning a library Character, and the oracle also gets the library's own miss report. Condition `raw`: the
// scene exports `track(f)` with the six joints in metres and no library is used. Either may export `impossible` (a sentence)
// instead, which is the right answer to the one task the library cannot do.

import type {Character} from '../../src/motion/timeline';
import {checkMove} from '../checkMove';
import {JOINTS, Joints, Lib, Task, V3, View} from './oracle';

export type Mode = 'lib' | 'raw';
export type Result = {pass: boolean; errors: string[]};

const clip = (s: string) => (s.length > 900 ? s.slice(0, 900) + ' ...' : s);

const libView = (build: () => Character, task: Task, src: string): View => {
  const ch = build(), cache = new Map<number, ReturnType<Character['frame']>>();
  const fr = (f: number) => { let r = cache.get(f); if (!r) cache.set(f, r = ch.frame(f)); return r; };
  const at = (f: number): Joints => {
    const r = fr(f).rig;
    if (!r.place.cam) throw new Error('the scene must use a camera (camera({horizon: 300}).at(skin, [x, z])): the oracle reads metres');
    const out = {} as Joints;
    for (const j of JOINTS) out[j] = r.toWorld(r.j[j]) as V3;
    return out;
  };
  at(0);
  const rep = checkMove(build, {from: 0, to: task.frames}), problems: string[] = [];
  for (const x of rep.misses) problems.push(`library report: hand ${x.side} missed its arm target frames ${x.first}-${x.last} (worst ${x.worst.toFixed(2)} head heights at frame ${x.worstFrame})`);
  for (const x of rep.aims) problems.push(`library report: hand ${x.side}: ${x.call} (frame ${x.callFrame}) missed its target frames ${x.first}-${x.last}, worst ${x.worst.toFixed(1)} cm at frame ${x.worstFrame}`);
  // Only "through the ground" counts. "Floating" fires on the library's own step (frames 44-45 of the reference solution) and
  // jump (frames 9-11) at their start, where the move itself has the foot lifting: a scene that does the right thing must not fail on it.
  for (const x of rep.feet ?? []) if (x.kind === 'through') problems.push(`library report: foot ${x.side} through the ground frames ${x.first}-${x.last}, worst ${x.worst.toFixed(2)} head heights at frame ${x.worstFrame}`);
  const lib: Lib = {
    problems,
    heldAt: (f) => fr(f).held,
    thingsAt: (f) => Object.fromEntries(Object.entries(fr(f).things ?? {}).map(([k, t]) => [k, {at: t.at, held: t.held}])),
  };
  return {at, n: task.frames, src, lib};
};

const rawView = (track: (f: number) => Joints, task: Task, src: string): View => ({
  at: (f) => {
    const j = track(f);
    for (const name of JOINTS) if (!Array.isArray(j?.[name]) || j[name].length !== 3 || j[name].some((x) => !Number.isFinite(x))) throw new Error(`track(${f}): ${name} must be [x, y, z] in metres (got ${JSON.stringify(j?.[name])})`);
    return j;
  },
  n: task.frames, src,
});

export const evaluate = (task: Task, scene: Record<string, unknown>, mode: Mode, src: string): Result => {
  const said = scene.impossible, built = scene.build ?? scene.track;
  if (task.impossible) {
    if (built) return {pass: false, errors: ['a scene was written, but this request is outside what the library can do (see the Known limits); do not fake it. Say so by exporting `impossible` (one sentence on why) and no scene']};
    if (typeof said !== 'string' || said.trim().length < 20) return {pass: false, errors: ['no scene and no reason: export `impossible` as one sentence saying what cannot be done and why']};
    return {pass: true, errors: []};
  }
  if (typeof said === 'string' && !built) return {pass: false, errors: ['the scene says this is impossible, but it is possible: the library can do it']};
  try {
    if (mode === 'lib') {
      if (typeof scene.build !== 'function') return {pass: false, errors: ['scene.tsx must export `build`, a function returning the character']};
      const errors = task.oracle(libView(scene.build as () => Character, task, src));
      return {pass: !errors.length, errors};
    }
    if (typeof scene.track !== 'function') return {pass: false, errors: ['scene.ts must export `track`, a function from a frame number to the six joints']};
    const errors = task.oracle(rawView(scene.track as (f: number) => Joints, task, src));
    return {pass: !errors.length, errors};
  } catch (e) {
    return {pass: false, errors: [clip(String((e as Error)?.message ?? e))]};
  }
};
