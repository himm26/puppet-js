// Small math kit for the core. No dependencies, no React.

export type V2 = [number, number];
export type V3 = [number, number, number];

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** A fixed pseudo-random number in [0, 1) for (i, n): the same inputs always give the same value. */
export const hash = (i: number, n: number) => {
  const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
export const smoothstep = (t: number) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
export const deg = (d: number) => (d * Math.PI) / 180;

export const add2 = (a: V2, b: V2): V2 => [a[0] + b[0], a[1] + b[1]];
export const sub2 = (a: V2, b: V2): V2 => [a[0] - b[0], a[1] - b[1]];
export const mul2 = (a: V2, s: number): V2 => [a[0] * s, a[1] * s];
export const len2 = (a: V2) => Math.hypot(a[0], a[1]);
export const mix2 = (a: V2, b: V2, t: number): V2 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
export const norm2 = (a: V2): V2 => {
  const l = len2(a) || 1;
  return [a[0] / l, a[1] / l];
};
/** Left-hand perpendicular in screen space (y down). */
export const perp2 = (a: V2): V2 => [a[1], -a[0]];
export const rot2 = (a: V2, r: number): V2 => {
  const c = Math.cos(r), s = Math.sin(r);
  return [a[0] * c - a[1] * s, a[0] * s + a[1] * c];
};

export const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul3 = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
// sqrt, not Math.hypot: hypot guards against overflow we never meet and is several times slower (this runs per ring sample).
export const norm3 = (a: V3): V3 => {
  const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/**
 * Head-style rotation. Axes: x right, y down, z toward the viewer.
 * Pitch (+ = look down) is applied first, then yaw (+ = turn to screen right).
 */
export const rotate3 = (p: V3, yaw: number, pitch: number): V3 => {
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const y1 = p[1] * cp + p[2] * sp;
  const z1 = -p[1] * sp + p[2] * cp;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  return [p[0] * cy + z1 * sy, y1, -p[0] * sy + z1 * cy];
};

const cross2 = (o: V2, a: V2, b: V2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

/** Monotone-chain convex hull, counter-clockwise in screen space. Leaves `pts` as it was. */
export const hull = (pts: V2[]): V2[] => hullOwned([...pts]);

/**
 * `hull` for an array the caller will not use again: sorts it in place instead of copying, and builds both chains in
 * one output array. Same points in the same order as `hull`; with fewer than 3 points it returns `pts` itself, sorted.
 */
export const hullOwned = (p: V2[]): V2[] => {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const n = p.length;
  if (n < 3) return p;
  const h: V2[] = [];
  for (let i = 0; i < n; i++) {
    const q = p[i];
    while (h.length >= 2 && cross2(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
    h.push(q);
  }
  const lowerLen = h.length + 1;
  for (let i = n - 2; i >= 0; i--) {
    const q = p[i];
    while (h.length >= lowerLen && cross2(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
    h.push(q);
  }
  h.pop();
  return h;
};

/** Drop points closer than `min` to the previous kept point (keeps hull curves smooth). */
export const thin = (pts: V2[], min: number): V2[] => {
  const out: V2[] = [];
  for (const q of pts) if (!out.length || len2(sub2(q, out[out.length - 1])) >= min) out.push(q);
  if (out.length > 2 && len2(sub2(out[0], out[out.length - 1])) < min) out.pop();
  return out;
};

/** n rounded to 2 decimals, as text: same string as (Math.round(n * 100) / 100).toString(), built from the integer hundredths without the float-to-shortest-string step. */
export const f = (n: number): string => {
  const r = Math.round(n * 100);
  // Beyond 1e15 hundredths (or NaN/Infinity) the shortest-digits rule is not a plain split; use the old path. r === 0 also covers -0, which prints "0".
  if (!(r > -1e15 && r < 1e15)) return (r / 100).toString();
  if (r === 0) return '0';
  const a = r < 0 ? -r : r, w = Math.floor(a / 100), c = a - w * 100;
  const s = c === 0 ? '' + w : c % 10 === 0 ? w + '.' + c / 10 : w + (c < 10 ? '.0' : '.') + c;
  return r < 0 ? '-' + s : s;
};
const pt = (p: V2) => `${f(p[0])} ${f(p[1])}`;

/** Closed Catmull-Rom spline through the points, as an SVG path. */
export const closedSpline = (pts: V2[], tension = 1): string => {
  const n = pts.length;
  if (n < 3) return '';
  let d = `M${pt(pts[0])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1: V2 = [p1[0] + ((p2[0] - p0[0]) / 6) * tension, p1[1] + ((p2[1] - p0[1]) / 6) * tension];
    const c2: V2 = [p2[0] - ((p3[0] - p1[0]) / 6) * tension, p2[1] - ((p3[1] - p1[1]) / 6) * tension];
    d += `C${pt(c1)} ${pt(c2)} ${pt(p2)}`;
  }
  return d + 'Z';
};

/** Open Catmull-Rom spline through the points. */
export const openSpline = (pts: V2[], tension = 1): string => {
  const n = pts.length;
  if (n < 2) return '';
  let d = `M${pt(pts[0])}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    const c1: V2 = [p1[0] + ((p2[0] - p0[0]) / 6) * tension, p1[1] + ((p2[1] - p0[1]) / 6) * tension];
    const c2: V2 = [p2[0] - ((p3[0] - p1[0]) / 6) * tension, p2[1] - ((p3[1] - p1[1]) / 6) * tension];
    d += `C${pt(c1)} ${pt(c2)} ${pt(p2)}`;
  }
  return d;
};

/** Polygon as a straight-edged closed SVG path. */
export const poly = (pts: V2[]): string => (pts.length ? `M${pts.map(pt).join('L')}Z` : '');

/** Quadratic Bezier point. */
export const quad = (a: V2, c: V2, b: V2, t: number): V2 => {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
};

/**
 * A tapered stroke as a filled shape: follows `spine`, width goes from w0 to w1 with a soft swell.
 * Gives hand-inked line weight that plain SVG strokes can't.
 */
export const taper = (spine: V2[], w0: number, w1: number, swell = 0.3): string => {
  const n = spine.length;
  if (n < 2) return '';
  const left: V2[] = [], right: V2[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n - 1, i + 1)];
    const nrm = perp2(norm2(sub2(b, a)));
    const w = (lerp(w0, w1, t) + swell * Math.sin(Math.PI * t) * Math.max(w0, w1)) / 2;
    left.push(add2(spine[i], mul2(nrm, w)));
    right.push(add2(spine[i], mul2(nrm, -w)));
  }
  return closedSpline(left.concat(right.reverse()), 0.6);
};

/** Sample a quadratic curve into points. */
export const sampleQuad = (a: V2, c: V2, b: V2, n = 8): V2[] =>
  Array.from({length: n + 1}, (_, i) => quad(a, c, b, i / n));

export const len3 = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross3 = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Inverse of rotate3: view space back to head space. */
export const unrotate3 = (p: V3, yaw: number, pitch: number): V3 => {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const x = p[0] * cy - p[2] * sy;
  const z1 = p[0] * sy + p[2] * cy;
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  return [x, p[1] * cp - z1 * sp, p[1] * sp + z1 * cp];
};

/** Smooth minimum: like Math.min but with a rounded corner of size k (no kink when animated). */
export const smin = (a: number, b: number, k: number) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k);
  return lerp(b, a, h) - k * h * (1 - h);
};

/** 1D Catmull-Rom through [x, y] keys sorted by x; clamps outside the range. */
export const curve1 = (keys: [number, number][], x: number): number => {
  const n = keys.length;
  if (x <= keys[0][0]) return keys[0][1];
  if (x >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0;
  while (i < n - 2 && x > keys[i + 1][0]) i++;
  const [x0, y0] = keys[i], [x1, y1] = keys[i + 1];
  const slope = (j: number) => {
    const a = keys[Math.max(0, j - 1)], b = keys[Math.min(n - 1, j + 1)];
    return (b[1] - a[1]) / (b[0] - a[0] || 1);
  };
  const h = x1 - x0, t = (x - x0) / h;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * slope(i) + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * slope(i + 1);
};

/** A variable-width inked line as a filled outline: width(t) in px, t = 0..1 along the spine. */
export const ribbon = (spine: V2[], width: (t: number) => number): string => {
  const n = spine.length;
  if (n < 2) return '';
  const left: V2[] = [], right: V2[] = [];
  for (let i = 0; i < n; i++) {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(n - 1, i + 1)];
    const nrm = perp2(norm2(sub2(b, a)));
    const w = Math.max(0, width(i / (n - 1))) / 2;
    left.push(add2(spine[i], mul2(nrm, w)));
    right.push(add2(spine[i], mul2(nrm, -w)));
  }
  return closedSpline(left.concat(right.reverse()), 0.5);
};
