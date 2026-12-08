// The head as a 3D form: a cranium sphere plus a face shell (cheek, jaw, chin), turned by yaw/pitch and projected.
// Every view angle comes from the same shape, so the face stays consistent from any side.
// Axes (head space): x = the character's left, y = down, z = forward (out of the face). Units: cranium radii.
// Everything here is a pure function of (shape, view, s): no state, so it can be animated frame by frame.

import {HeadShape} from '../types';
import {V2, V3, hullOwned, rotate3, lerp, clamp, deg, norm3, add3, mul3, sub3, cross3, smin, curve1} from '../math';

export type HeadView = {yaw: number; pitch: number};

/** Superellipse power of the face front: > 2 flattens the front so both eyes stay readable at three-quarter. */
const FLAT = 2.5;

type Section = {w: number; zf: number; zb: number};

/** Cross-section keys of the face shell, top to bottom: [y, half-width, front depth, back depth]. */
const keys = (h: HeadShape): [number, number, number, number][] => {
  const d = h.depth, c = h.chinY;
  return [
    [-0.45, 0.893, 0.893, 0.893],
    [-0.2, 0.98, 0.985, 0.98],
    [0.1, 0.99, d * 0.95, 0.99],
    // Cheekbone, a full cheek down to the mouth, a soft jaw corner below the ear, then a rounded chin.
    [0.38, h.cheek, d, 0.85],
    [lerp(0.38, c, 0.3), lerp(h.cheek, h.jaw, 0.2), d * 0.98, 0.8],
    [lerp(0.38, c, 0.43), lerp(h.cheek, h.jaw, 0.42), d * 0.95, 0.42],
    [lerp(0.38, c, 0.6), h.jaw * 1.02, d * 0.9, 0.0],
    [lerp(0.38, c, 0.78), lerp(h.jaw, h.chin, 0.55), d * 0.84, -0.3],
    [c - 0.07, h.chin * 1.1, d * 0.78, -0.45],
    [c - 0.025, h.chin * 0.72, d * 0.74, -0.6],
    [c, h.chin * 0.3, d * 0.7, -0.66],
  ];
};

export type Shell = {section: (y: number) => Section; top: number; bottom: number};

export const shell = (h: HeadShape): Shell => {
  const k = keys(h);
  const w = k.map(([y, v]) => [y, v] as [number, number]);
  const zf = k.map(([y, , v]) => [y, v] as [number, number]);
  const zb = k.map(([y, , , v]) => [y, v] as [number, number]);
  return {
    section: (y) => ({w: Math.max(1e-3, curve1(w, y)), zf: curve1(zf, y), zb: curve1(zb, y)}),
    top: k[0][0],
    bottom: h.chinY,
  };
};

const spow = (v: number, p: number) => Math.sign(v) * Math.pow(Math.abs(v), p);

/**
 * Depth of a ring's side points. 0 for head rings; rings that sit wholly in front of the centre (the chin, where
 * zb < 0) move their sides forward too, so the chin is a small round section and not a wedge back to z = 0.
 */
const zSide = (sec: Section) => {
  const back = -sec.zb;
  return Math.max(0, back) * 0.9;
};

/** Front-surface depth of the face at (x, y). */
const zFront = (sec: Section, x: number) => {
  const r = clamp(Math.abs(x) / sec.w, 0, 1), m = zSide(sec);
  return m + (sec.zf - m) * Math.pow(1 - Math.pow(r, FLAT), 1 / FLAT);
};

/** Point on a cross-section ring at angle a (0 = front, + = toward the character's left). */
const ringPoint = (sec: Section, y: number, a: number): V3 => {
  const c = Math.cos(a), m = zSide(sec);
  return [sec.w * spow(Math.sin(a), 2 / FLAT), y, c >= 0 ? m + (sec.zf - m) * Math.pow(c, 2 / FLAT) : m + (m + sec.zb) * c];
};

export type Projector = {
  /** The head shape this projector was made for. */
  h: HeadShape;
  view: HeadView;
  s: number;
  shell: Shell;
  /** Head point to view space (cranium radii, z toward the viewer). */
  rot: (p: V3) => V3;
  /** Head point to screen px. */
  p3: (p: V3) => V2;
  /** Face-surface point (front-view coords) in head space, pushed `lift` forward; hidden points slide to the edge. */
  surf: (x: number, y: number, lift?: number) => V3;
  /** Face-surface point to screen px. */
  face: (x: number, y: number, lift?: number) => V2;
  /** How much the face surface at (x, y) faces the viewer, -1..1. */
  facing: (x: number, y: number) => number;
};

export const projector = (h: HeadShape, view: HeadView, s: number): Projector => {
  const sh = shell(h);
  const rot = (p: V3) => rotate3(p, view.yaw, view.pitch);
  const p3 = (p: V3): V2 => {
    const r = rot(p);
    return [r[0] * s, r[1] * s];
  };
  const sy = Math.sin(view.yaw) * Math.cos(view.pitch), cy = Math.cos(view.yaw);
  // The far edge of each face row: past it the surface turns away, so points there are slid onto the edge.
  const edgeCache = new Map<number, number>();
  const farEdge = (y: number) => {
    const key = Math.round(y * 400);
    const hit = edgeCache.get(key);
    if (hit !== undefined) return hit;
    const sec = sh.section(y), dir = Math.sign(view.yaw) || 1;
    const g = (x: number) => (x * cy + zFront(sec, x) * sy) * dir;
    let a = 0, b = sec.w * dir;
    if (a > b) [a, b] = [b, a];
    for (let i = 0; i < 40; i++) {
      const m1 = a + (b - a) / 3, m2 = b - (b - a) / 3;
      if (g(m1) < g(m2)) a = m1;
      else b = m2;
    }
    const e = (a + b) / 2;
    edgeCache.set(key, e);
    return e;
  };
  const surf = (x: number, y: number, lift = 0): V3 => {
    const sec = sh.section(y);
    const e = farEdge(y);
    const k = 0.05;
    const xc = view.yaw >= 0 ? smin(x, e, k) : -smin(-x, -e, k);
    return [xc, y, zFront(sec, xc) + lift];
  };
  const normal = (x: number, y: number): V3 => {
    const q = 0.01;
    const a = surf(x - q, y), b = surf(x + q, y), c = surf(x, y - q), d = surf(x, y + q);
    return norm3(cross3(sub3(b, a), sub3(d, c)));
  };
  return {
    h,
    view,
    s,
    shell: sh,
    rot,
    p3,
    surf,
    face: (x, y, lift = 0) => p3(surf(x, y, lift)),
    facing: (x, y) => rot(normal(x, y))[2],
  };
};

// ---------- Skin silhouette ----------

/** How far the nose and lips stand off the face surface on the centre line, by height. */
export const profileBump = (h: HeadShape, y: number) => {
  const L = h.noseLen, m = h.mouthY;
  return Math.max(0, curve1([
    [h.eyeY - 0.05, 0], [h.noseY - 0.16, L * 0.42], [h.noseY - 0.01, L], [h.noseY + 0.045, L * 0.2], [h.noseY + 0.08, 0],
    [m - 0.05, 0.022], [m - 0.005, 0.008], [m + 0.03, 0.02], [m + 0.085, 0], [h.chinY, 0],
  ], y));
};

/** Outline of the face shell (cheeks, jaw, chin) from the left and right extremes of each row, screen px. */
export const faceOutline = (P: Projector): V2[] => {
  const {section, top, bottom} = P.shell;
  const N = 44, A = 96;
  const right: V2[] = [], left: V2[] = [];
  for (let i = 0; i <= N; i++) {
    const y = lerp(top, bottom, Math.pow(i / N, 0.85));
    const sec = section(y);
    const xs: number[] = [];
    for (let j = 0; j < A; j++) xs.push(P.rot(ringPoint(sec, y, (j / A) * Math.PI * 2 - Math.PI))[0]);
    const pick = (sign: number) => {
      let best = 0;
      for (let j = 1; j < A; j++) if (xs[j] * sign > xs[best] * sign) best = j;
      // Parabola through the neighbours, so the extreme moves smoothly between samples.
      const f0 = xs[(best - 1 + A) % A], f1 = xs[best], f2 = xs[(best + 1) % A];
      const den = f0 - 2 * f1 + f2;
      const off = Math.abs(den) > 1e-9 ? clamp((0.5 * (f0 - f2)) / den, -0.5, 0.5) : 0;
      return P.p3(ringPoint(sec, y, ((best + off) / A) * Math.PI * 2 - Math.PI));
    };
    // The nose, lips and chin stand off the centre line: in near-profile they make the silhouette.
    const c = P.p3([0, y, zFront(sec, 0) + profileBump(P.h, y)]);
    const r = pick(1), l = pick(-1);
    right.push(c[0] > r[0] ? c : r);
    left.push(c[0] < l[0] ? c : l);
  }
  return right.concat(left.reverse());
};

// ---------- Ears ----------

/** Ear outline and inner fold in its own plane: u = back from the root, v = down, in ear sizes. */
const EAR: V2[] = [
  [0.02, -0.42], [0.2, -0.74], [0.5, -0.78], [0.7, -0.5], [0.72, -0.08], [0.56, 0.3], [0.38, 0.62], [0.16, 0.74],
  [0.0, 0.6], [0.02, 0.25],
];
const EAR_FOLD: V2[] = [[0.16, -0.42], [0.4, -0.52], [0.5, -0.2], [0.42, 0.14], [0.26, 0.3]];
const EAR_BOWL: V2[] = [[0.12, -0.1], [0.34, -0.22], [0.4, 0.06], [0.24, 0.3], [0.1, 0.22]];

export const ear = (h: HeadShape, P: Projector, side: -1 | 1) => {
  const flare = deg(42);
  const root: V3 = [side * 0.92, h.earY, -0.12];
  const U: V3 = [side * Math.sin(flare), 0, -Math.cos(flare)];
  const map = (q: V2): V2 => P.p3(add3(root, add3(mul3(U, q[0] * h.earSize), [0, q[1] * h.earSize, 0])));
  // In front of the head only once the head's side turns toward the viewer (the ear plane itself faces forward).
  return {outline: EAR.map(map), fold: EAR_FOLD.map(map), bowl: EAR_BOWL.map(map), vis: P.rot([side, 0, -0.1])[2]};
};

/**
 * Convex outline of a point cloud, resampled at fixed angles around (0, 0) so it moves smoothly when the points do
 * (a raw hull's vertices jump from point to point). The origin must be inside, unless `centred`. Sorts `pts` in place.
 */
export const smoothHull = (pts: V2[], n = 72, centred = false): V2[] => {
  // Rays go out from the origin (the head's centre); a shape off to one side (the nape) casts from its own middle,
  // or rays that miss it would collapse to the origin.
  const raw = hullOwned(pts);
  const o: V2 = centred ? [raw.reduce((s, p) => s + p[0], 0) / (raw.length || 1), raw.reduce((s, p) => s + p[1], 0) / (raw.length || 1)] : [0, 0];
  const poly = raw.map((p): V2 => [p[0] - o[0], p[1] - o[1]]);
  const out: V2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
    let best = 0;
    for (let j = 0; j < poly.length; j++) {
      const p = poly[j], q = poly[(j + 1) % poly.length];
      const ex = q[0] - p[0], ey = q[1] - p[1];
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) continue;
      const t = (p[0] * ey - p[1] * ex) / den, u = (p[0] * dy - p[1] * dx) / den;
      if (t > best && u >= -1e-9 && u <= 1 + 1e-9) best = t;
    }
    out.push([o[0] + dx * best, o[1] + dy * best]);
  }
  return out;
};

/** Height where the cranium disc is cut off; below it the face shell takes over. */
export const CRANIUM_CUT = 0.45;

/** The cranium as a disc cut flat at CRANIUM_CUT, screen px (the sphere's silhouette is a circle at any view). */
export const craniumPath = (s: number) => {
  const y = CRANIUM_CUT * s, x = Math.sqrt(s * s - y * y);
  return `M${x} ${y}A${s} ${s} 0 1 0 ${-x} ${y}Z`;
};

/**
 * The light's terminator on the face shell: the part of the face turned away from the light, as a screen polygon.
 * `L` is the light direction in view space (toward the light). Row by row, the shadow runs from the dark edge of the
 * face to where the surface turns toward the light, so it follows the cheek, brow and jaw planes.
 */
export const terminator = (h: HeadShape, P: Projector, L: V3, bias = -0.08): V2[] => {
  const {section, bottom} = P.shell;
  const side = L[0] >= 0 ? -1 : 1;
  const lit = (x: number, y: number) => {
    const q = 0.01;
    const a = P.surf(x - q, y), b = P.surf(x + q, y), c = P.surf(x, y - q), d = P.surf(x, y + q);
    const n = norm3(cross3(sub3(b, a), sub3(d, c)));
    // Only the left-right turn of the surface counts: cel shadows on a face follow the cheek and brow planes
    // and never cut across the face horizontally.
    const r = P.rot([n[0], 0, n[2]]);
    return (r[0] * L[0] + r[2] * L[2]) / (Math.hypot(L[0], L[2]) || 1) - bias;
  };
  const edge: V2[] = [], cut: V2[] = [];
  const dl = Math.hypot(L[0], L[1]) || 1;
  const dark: V2 = [-L[0] / dl, -L[1] / dl];
  const rows = 30;
  for (let i = 0; i <= rows; i++) {
    const y = lerp(-0.45, bottom, i / rows);
    const w = section(y).w;
    const xs = Array.from({length: 33}, (_, j) => side * w * (1 - (2 * j) / 32));
    let xc = xs[0];
    if (lit(xs[0], y) >= 0) xc = xs[0];
    else {
      xc = xs[xs.length - 1];
      for (let j = 1; j < xs.length; j++) {
        const f0 = lit(xs[j - 1], y), f1 = lit(xs[j], y);
        if (f1 >= 0) {
          xc = lerp(xs[j - 1], xs[j], f0 / (f0 - f1));
          break;
        }
      }
    }
    const c = P.face(xc, y);
    cut.push(c);
    edge.push([c[0] + dark[0] * P.s * 3, c[1] + dark[1] * P.s * 3]);
  }
  // Close past the chin and above the forehead so the clip to the skin does the trimming.
  return cut.concat(edge.reverse());
};
