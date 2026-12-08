// The ground a scene describes (plan 3): plain shapes given once on the scene, turned into one
// `heightAt(x, z)` and an edge lookup, in the scene's own units. With a camera that is metres on X and Z; in a flat scene
// it is px along X and `z` is ignored (leave `z` and `d` out of the shapes). Where shapes overlap the highest wins, and
// with no ground the height is 0 everywhere. Nothing in the skeleton or the moves reads this yet.

import {outOfRange, unknownName} from '../motion/names';

/** A ground shape: a height as a function of position, and where it changes sharply along a path. */
export type GroundShape = {
  kind: 'block' | 'ramp' | 'stairs' | 'function';
  height: (x: number, z: number) => number;
  /** Where its height changes sharply along a segment (parameters 0..1 within the segment). */
  cuts: (x0: number, z0: number, x1: number, z1: number) => number[];
};

/** A place along a segment where the ground height changes: parameter t (0..1), the height before and after. */
export type GroundEdge = {t: number; x: number; z: number; from: number; to: number};

export type Ground = {
  /** Tells grounds apart (a placement is JSON-keyed for caches, and functions do not show in JSON). */
  id: number;
  /** The ground height at a point (scene units). Highest shape wins; 0 with no ground. */
  heightAt: (x: number, z?: number) => number;
  /** Height changes along the straight path from [x0, z0] to [x1, z1], in order. */
  edges: (a: [number, number], b: [number, number]) => GroundEdge[];
  /** True when the scene has no ground shapes (every height is 0). */
  empty: boolean;
};

type Opts = Record<string, unknown>;

const finite = (call: string, name: string, v: unknown): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${call}(): ${name} ${JSON.stringify(v)} is not a number.`);
  return v;
};
/** A required or optional number that must be above zero (an extent). */
const positive = (call: string, name: string, v: unknown, dflt?: number): number => {
  if (v === undefined && dflt !== undefined) return dflt;
  const n = finite(call, name, v);
  if (n <= 0) throw new Error(`${call}(): ${name} ${n} is out of range. Allowed ${name}: above 0.`);
  return n;
};
const checkKeys = (call: string, o: Opts, allowed: readonly string[]) => {
  if (!o || typeof o !== 'object') throw new Error(`${call}(): needs an options object, e.g. ${call}({x: 0, w: 2, ...}). Allowed options: ${allowed.map((a) => `'${a}'`).join(', ')}.`);
  for (const k of Object.keys(o)) if (!allowed.includes(k)) unknownName('option', k, allowed, call);
};

/** Cut parameters where a segment crosses the edges of a rectangle (x in [x0, x0+w], z in [z0, z0+d]). */
const rectCuts = (rx: number, rz: number, w: number, d: number) => (x0: number, z0: number, x1: number, z1: number): number[] => {
  const out: number[] = [];
  const add = (a: number, b: number, edge: number) => { if (a !== b) { const t = (edge - a) / (b - a); if (t > 0 && t < 1) out.push(t); } };
  add(x0, x1, rx); add(x0, x1, rx + w);
  if (Number.isFinite(d)) { add(z0, z1, rz); add(z0, z1, rz + d); }
  return out;
};
const inside = (x: number, z: number, rx: number, rz: number, w: number, d: number) =>
  x >= rx && x <= rx + w && (!Number.isFinite(d) || (z >= rz && z <= rz + d));

/**
 * A flat-topped box rising from the floor: a cliff, ledge, crate, curb or raised floor. x, z: its near-left corner;
 * w, d: its size along X and Z; h: its height. `z` defaults to 0 and `d` to all the way along Z (leave both out in a
 * flat scene).
 */
export const block = (o: {x: number; z?: number; w: number; d?: number; h: number}): GroundShape => {
  checkKeys('block', o, ['x', 'z', 'w', 'd', 'h']);
  const x = finite('block', 'x', o.x), z = o.z === undefined ? 0 : finite('block', 'z', o.z);
  const w = positive('block', 'w', o.w), d = positive('block', 'd', o.d, Infinity), h = positive('block', 'h', o.h);
  return {kind: 'block', height: (px, pz) => (inside(px, pz, x, z, w, d) ? h : 0), cuts: rectCuts(x, z, w, d)};
};

/** A slope along X over its width, from height `from` at x to height `to` at x + w. Same x, z, w, d as block. */
export const ramp = (o: {x: number; z?: number; w: number; d?: number; from: number; to: number}): GroundShape => {
  checkKeys('ramp', o, ['x', 'z', 'w', 'd', 'from', 'to']);
  const x = finite('ramp', 'x', o.x), z = o.z === undefined ? 0 : finite('ramp', 'z', o.z);
  const w = positive('ramp', 'w', o.w), d = positive('ramp', 'd', o.d, Infinity);
  const from = finite('ramp', 'from', o.from), to = finite('ramp', 'to', o.to);
  if (from < 0) outOfRange('from', from, 0, Infinity, 'ramp');
  if (to < 0) outOfRange('to', to, 0, Infinity, 'ramp');
  return {kind: 'ramp', height: (px, pz) => (inside(px, pz, x, z, w, d) ? from + ((to - from) * (px - x)) / w : 0), cuts: rectCuts(x, z, w, d)};
};

/**
 * Stairs going up along X: `steps` treads `run` deep and `rise` high each, the first step starting at x. The flight is
 * w long along X (steps * run must fit in w; the top tread runs on to w) and d across Z. Tread k (from 0) has the
 * height (k + 1) * rise.
 */
export const stairs = (o: {x: number; z?: number; w: number; d?: number; steps: number; rise: number; run: number}): GroundShape => {
  checkKeys('stairs', o, ['x', 'z', 'w', 'd', 'steps', 'rise', 'run']);
  const x = finite('stairs', 'x', o.x), z = o.z === undefined ? 0 : finite('stairs', 'z', o.z);
  const w = positive('stairs', 'w', o.w), d = positive('stairs', 'd', o.d, Infinity);
  const steps = finite('stairs', 'steps', o.steps), rise = positive('stairs', 'rise', o.rise), run = positive('stairs', 'run', o.run);
  if (!Number.isInteger(steps) || steps < 1 || steps > 200) outOfRange('steps', steps, 1, 200, 'stairs');
  if (steps * run > w + 1e-9) throw new Error(`stairs(): ${steps} steps of run ${run} need ${+(steps * run).toFixed(6)} along X but w is ${w}. Raise w to at least ${+(steps * run).toFixed(6)}, or lower steps or run.`);
  const cuts = rectCuts(x, z, w, d);
  return {
    kind: 'stairs',
    height: (px, pz) => (inside(px, pz, x, z, w, d) ? (Math.min(steps - 1, Math.floor((px - x) / run + 1e-12)) + 1) * rise : 0),
    cuts: (x0, z0, x1, z1) => {
      const out = cuts(x0, z0, x1, z1);
      for (let k = 1; k < steps; k++) if (x0 !== x1) { const t = (x + k * run - x0) / (x1 - x0); if (t > 0 && t < 1) out.push(t); }
      return out;
    },
  };
};

/** Anything else: a function (x, z) => height. Edges are found by sampling along the path. */
const fromFunction = (fn: (x: number, z: number) => number): GroundShape => ({
  kind: 'function',
  height: (x, z) => {
    const h = fn(x, z);
    if (typeof h !== 'number' || !Number.isFinite(h)) throw new Error(`ground function gave ${JSON.stringify(h)} at x ${x}, z ${z}: it must return a finite number (a height).`);
    return h;
  },
  cuts: () => [],
});

const SAMPLES = 200, EPS = 1e-3;
let nextId = 0;

/**
 * The ground of a scene from its shapes: block(), ramp(), stairs() or a plain function (x, z) => height. Where they
 * overlap the highest wins. No shapes gives flat ground at 0.
 */
export const ground = (shapes: (GroundShape | ((x: number, z: number) => number))[] = []): Ground => {
  if (!Array.isArray(shapes)) throw new Error(`ground(): needs a list of shapes, e.g. ground([block({x: 0, w: 2, h: 1})]); got ${JSON.stringify(shapes)}.`);
  const list = shapes.map((s, i): GroundShape => {
    if (typeof s === 'function') return fromFunction(s);
    if (s && typeof s === 'object' && typeof s.height === 'function') return s;
    throw new Error(`ground(): shape ${i} is ${JSON.stringify(s)}. Use block(), ramp(), stairs() or a function (x, z) => height.`);
  });
  const heightAt = (x: number, z = 0): number => {
    let h = 0;
    for (const s of list) { const v = s.height(x, z); if (v > h) h = v; }
    return h;
  };
  const edges = (a: [number, number], b: [number, number]): GroundEdge[] => {
    if (!list.length) return [];
    const at = (t: number) => heightAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ts = new Set<number>();
    for (const s of list) for (const t of s.cuts(a[0], a[1], b[0], b[1])) ts.add(t);
    const out: GroundEdge[] = [];
    const step = 1e-6;
    for (const t of [...ts].sort((p, q) => p - q)) {
      const lo = at(Math.max(0, t - step)), hi = at(Math.min(1, t + step));
      if (Math.abs(hi - lo) > EPS) out.push({t, x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, from: lo, to: hi});
    }
    if (list.some((s) => s.kind === 'function') && len > 0) {
      let prev = at(0);
      for (let i = 1; i <= SAMPLES; i++) {
        const t = i / SAMPLES, v = at(t);
        // A jump steeper than 45 degrees between neighbouring samples is an edge.
        if (Math.abs(v - prev) > len / SAMPLES && !out.some((e) => Math.abs(e.t - t) < 1.5 / SAMPLES)) out.push({t: t - 0.5 / SAMPLES, x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, from: prev, to: v});
        prev = v;
      }
      out.sort((p, q) => p.t - q.t);
    }
    return out;
  };
  return {id: ++nextId, heightAt, edges, empty: list.length === 0};
};
