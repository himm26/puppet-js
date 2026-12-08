// Body geometry: parts are stacks of 3D cross-section rings. A piece is the convex hull of its rings as seen on
// screen; a part is the union of its pieces. Shadow and rim shapes come from the ring normals and the light, so
// they follow the form in any pose and facing.

import {V2, V3, f, add3, mul3, norm3, sub3, dot3, cross3, len3, mix3, hullOwned, thin, clamp} from '../math';
import {Solved, Basis} from '../body/skeleton';

/** A cross-section: centre plus two half-axis vectors (character space). sq > 2 makes it boxier. */
export type Ring = {c: V3; a: V3; b: V3; sq?: number};
export type Piece = Ring[];

/** What the projection needs: the rig, the light as a scene-space vector (null = flat), and the fixed light the
 * built-in cel shadow is baked from. */
/** cloth: follow-through of loose cloth (strings, hood, hems), character space, head units; optional. */
export type Ctx = {rig: Solved; L: V3 | null; L2: V2; B: V3; cloth?: V3};

/** The cloth lag scaled by k, with its up-down part damped by ky (a hem swings more than it lifts). */
export const lagOf = (ctx: Ctx, k: number, ky = 1): V3 => {
  const c = ctx.cloth;
  return c ? [c[0] * k, c[1] * k * ky, c[2] * k] : [0, 0, 0];
};

/** A projected ring sample: screen point, scene normal (unit, z + = toward viewer), depth. */
type Sample = {p: V2; n: V3; z: number};

const N = 32;

/** Unit vector perpendicular to t, as close to `ref` as possible. */
export const perpTo = (t: V3, ref: V3): V3 => {
  let v = sub3(ref, mul3(t, dot3(ref, t)));
  if (len3(v) < 1e-4) v = cross3(t, Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
  return norm3(v);
};

/** Ring perpendicular to direction t. `side` sets which way rx points. */
export const tubeRing = (c: V3, t: V3, rx: number, ry = rx, side: V3 = [0, 0, 1], sq?: number): Ring => {
  const tt = norm3(t), a = perpTo(tt, side), b = cross3(tt, a);
  return {c, a: mul3(a, rx), b: mul3(b, ry), sq};
};

/** Horizontal ring in a part frame: w across (left-right), d front-back. `fwd` shifts the centre forward. */
export const frameRing = (o: V3, f: Basis, up: number, w: number, d: number, fwd = 0, sq?: number): Ring => ({
  c: add3(add3(o, mul3(f.u, up)), mul3(f.f, fwd)),
  a: mul3(f.l, w),
  b: mul3(f.f, d),
  sq,
});

/** Basis blend (lerp + re-orthonormalise); good enough for the small angles between spine frames. */
export const mixBasis = (a: Basis, b: Basis, t: number): Basis => {
  const u = norm3(add3(mul3(a.u, 1 - t), mul3(b.u, t)));
  const f0 = add3(mul3(a.f, 1 - t), mul3(b.f, t));
  const f = perpTo(u, f0);
  return {f, u, l: cross3(f, u)};
};

/** Ellipsoid as three rings. Not shaded itself (a hull of its dark points would bulge into the light). */
export const blob = (c: V3, f: Basis, rf: number, ru: number, rl: number): Piece =>
  Object.assign(
    [
      {c, a: mul3(f.l, rl), b: mul3(f.f, rf)},
      {c, a: mul3(f.l, rl), b: mul3(f.u, ru)},
      {c, a: mul3(f.f, rf), b: mul3(f.u, ru)},
    ],
    {blob: true},
  );

/** The superellipse round a ring for a squareness e: per sample the point [x, y] and the normal's [gx, gy]. */
const shapes = new Map<number, [number, number, number, number][]>();
const ringShape = (e: number) => {
  let t = shapes.get(e);
  if (!t) {
    t = Array.from({length: N}, (_, k) => {
      const c = Math.cos((k / N) * Math.PI * 2), s = Math.sin((k / N) * Math.PI * 2);
      const pw = (v: number, q: number) => Math.sign(v) * Math.pow(Math.abs(v), q);
      return [pw(c, 2 / e), pw(s, 2 / e), pw(c, (2 * (e - 1)) / e), pw(s, (2 * (e - 1)) / e)];
    });
    shapes.set(e, t);
  }
  return t;
};

/** `tilt` (character space) bends the normals along the part's axis: a taper or a barrel bulge. */
const sampleRing = (ctx: Ctx, r: Ring, tilt?: V3): Sample[] => {
  const {toScene, dirToScene} = ctx.rig;
  const la = len3(r.a) || 1e-6, lb = len3(r.b) || 1e-6;
  const out: Sample[] = [];
  const [c0, c1, c2] = r.c, [a0, a1, a2] = r.a, [b0, b1, b2] = r.b;
  // Scalar arithmetic in the same order as add3/mul3/norm3, so the numbers are bit-identical; only the temporary tuples are gone.
  for (const [x, y, cx, cy] of ringShape(r.sq ?? 2)) {
    const P = toScene([c0 + a0 * x + b0 * y, c1 + a1 * x + b1 * y, c2 + a2 * x + b2 * y]);
    const gx = cx / la, gy = cy / lb, sx = gx / la, sy = gy / lb;
    let n0 = a0 * sx + b0 * sy, n1 = a1 * sx + b1 * sy, n2 = a2 * sx + b2 * sy;
    let l = Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2) || 1;
    n0 /= l; n1 /= l; n2 /= l;
    if (tilt) {
      n0 += tilt[0]; n1 += tilt[1]; n2 += tilt[2];
      l = Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2) || 1;
      n0 /= l; n1 /= l; n2 /= l;
    }
    out.push({p: [P[0], P[1]], n: norm3(dirToScene([n0, n1, n2])), z: P[2]});
  }
  return out;
};

/** Closed path with each corner rounded over at most `r` px (long straight edges stay straight). */
export const roundPath = (h: V2[], r = 6): string => {
  const n = h.length;
  if (n < 3) return '';
  const cut = (c: V2, p: V2): [string, string] => {
    const d = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1;
    const t = Math.min(0.5, r / d);
    return [f(c[0] + (p[0] - c[0]) * t), f(c[1] + (p[1] - c[1]) * t)];
  };
  let d = '';
  for (let i = 0; i < n; i++) {
    const c = h[i], p = h[(i - 1 + n) % n], q = h[(i + 1) % n];
    const a = cut(c, p), b = cut(c, q);
    d += `${i ? 'L' : 'M'}${a[0]} ${a[1]}Q${f(c[0])} ${f(c[1])} ${b[0]} ${b[1]}`;
  }
  return d + 'Z';
};

/** `hullPath` for points the caller will not use again: they are sorted in place instead of copied. */
export const hullPathOwned = (pts: V2[]): string => {
  if (pts.length < 3) return '';
  const h = thin(hullOwned(pts), 1.5);
  return h.length < 3 ? '' : roundPath(h);
};

/** Closed smooth path round the hull of the points. Leaves `pts` as it was. */
export const hullPath = (pts: V2[]): string => hullPathOwned([...pts]);

/** Points of a ring where g >= 0, with the crossings interpolated (no popping), pushed out by pad px. */
const arc = (s: Sample[], g: (x: Sample) => number, pad: number): V2[] => {
  const out: V2[] = [];
  const push = (p: V2, n: V3) => out.push([p[0] + n[0] * pad, p[1] + n[1] * pad]);
  for (let k = 0; k < s.length; k++) {
    const a = s[k], b = s[(k + 1) % s.length];
    const ga = g(a), gb = g(b);
    if (ga >= 0) push(a.p, a.n);
    if (ga >= 0 !== gb >= 0) {
      const t = ga / (ga - gb);
      const p: V2 = [a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t];
      const n: V3 = [a.n[0] + (b.n[0] - a.n[0]) * t, a.n[1] + (b.n[1] - a.n[1]) * t, 0];
      push(p, n);
    }
  }
  return out;
};

export type Shape = {fill: string; shade: string; bake: string; rim: string; depth: number; pts: V2[]};

/** The dark run of a ring as an ordered arc: entry crossing first, exit crossing last. */
const darkRun = (s: Sample[], gs: number[], pad: number): V2[] => {
  const n = s.length;
  const push = (out: V2[], p: V2, nn: V3) => out.push([p[0] + nn[0] * pad, p[1] + nn[1] * pad]);
  const cross = (out: V2[], k: number) => {
    const a = s[k], b = s[(k + 1) % n], t = gs[k] / (gs[k] - gs[(k + 1) % n]);
    push(out, [a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t], [a.n[0] + (b.n[0] - a.n[0]) * t, a.n[1] + (b.n[1] - a.n[1]) * t, 0]);
  };
  let k0 = -1;
  for (let k = 0; k < n; k++) if (gs[k] >= 0 && gs[(k - 1 + n) % n] < 0) { k0 = k; break; }
  const out: V2[] = [];
  if (k0 < 0) {
    if (gs[0] >= 0) for (const x of s) push(out, x.p, x.n);
    return out;
  }
  cross(out, (k0 - 1 + n) % n);
  for (let i = 0; i < n && gs[(k0 + i) % n] >= 0; i++) {
    const k = (k0 + i) % n;
    push(out, s[k].p, s[k].n);
    if (gs[(k + 1) % n] < 0) cross(out, k);
  }
  return out;
};

const SUB = 4;
/** Shadow region of a ring stack: the dark arcs of finely interpolated rings, joined entry-to-entry and
 * exit-to-exit, so the terminator curves with the form. Normals lean along the axis with the taper and a slight
 * barrel bulge, which bends the terminator at the ends of each piece like a cel shadow. */
const stack = (ctx: Ctx, piece: Piece, barrel = 0): Sample[][] => {
  const n = piece.length;
  if (n < 2) return [];
  const rad = (r: Ring) => (len3(r.a) + len3(r.b)) / 2;
  // Per-ring axial lean of the normals from the local taper (central differences along the chain).
  const tilt = piece.map((r, i) => {
    const a = piece[Math.max(0, i - 1)], b = piece[Math.min(n - 1, i + 1)];
    const ax = sub3(b.c, a.c), al = len3(ax);
    return al < 1e-4 ? ([0, 0, 0] as V3) : mul3(ax, (clamp((rad(a) - rad(b)) / al, -0.3, 0.3) * 0.6) / al);
  });
  // A gentle barrel over the whole stack: normals lean toward its ends, so the terminator bends like a cel shadow.
  const ax = sub3(piece[n - 1].c, piece[0].c), al = len3(ax);
  const axis = al < 1e-4 ? ([0, 0, 0] as V3) : mul3(ax, 1 / al);
  const subs: {r: Ring; t: V3}[] = [];
  const S = (n - 1) * SUB;
  for (let i = 0; i < n - 1; i++) {
    const a = piece[i], b = piece[i + 1];
    for (let k = 0; k < SUB; k++) {
      const t = k / SUB, u = (i * SUB + k) / S;
      const lean = add3(mix3(tilt[i], tilt[i + 1], t), mul3(axis, barrel * (2 * u - 1)));
      subs.push({r: {c: mix3(a.c, b.c, t), a: mix3(a.a, b.a, t), b: mix3(a.b, b.b, t), sq: a.sq}, t: lean});
    }
  }
  subs.push({r: piece[n - 1], t: add3(tilt[n - 1], mul3(axis, barrel))});
  return subs.map(({r, t}) => sampleRing(ctx, r, t));
};

/** The region of a sampled stack where g >= 0, as a smooth path. */
const terminator = (rings: Sample[][], g: (x: Sample) => number, pad: number): string =>
  join(rings.map((s) => darkRun(s, s.map(g), pad)));

/** Bake and shade terminators of one stack in a single walk: each sample's shared terms (its facing test) are read once
 * and both g values come out together. L null: bake only. Same numbers as two terminator() calls. */
const terminatorPair = (rings: Sample[][], B: V3, L: V3 | null, pad: number): [string, string] => {
  const bakeRuns: V2[][] = [], shadeRuns: V2[][] = [];
  for (const s of rings) {
    const gb: number[] = new Array(s.length), gl: number[] | null = L ? new Array(s.length) : null;
    for (let k = 0; k < s.length; k++) {
      const x = s[k], nz = x.n[2] + 0.06;
      gb[k] = Math.min(-0.12 - (x.n[0] * B[0] + x.n[1] * B[1] + x.n[2] * B[2]), nz);
      if (gl && L) gl[k] = Math.min(0.1 - (x.n[0] * L[0] + x.n[1] * L[1] + x.n[2] * L[2]), nz);
    }
    bakeRuns.push(darkRun(s, gb, pad));
    if (gl) shadeRuns.push(darkRun(s, gl, pad));
  }
  return [join(bakeRuns), L ? join(shadeRuns) : ''];
};

/** Joins per-ring dark runs (consecutive rings with a run) into closed outlines, as one smooth path. */
const join = (runs: V2[][]): string => {
  const polys: V2[][] = [];
  let cur: V2[][] = [];
  const flush = () => {
    if (cur.length >= 2) {
      const first = cur[0], last = cur[cur.length - 1];
      polys.push([...first, ...cur.slice(1).map((a) => a[a.length - 1]), ...[...last].reverse(), ...cur.slice(1, -1).reverse().map((a) => a[0])]);
    }
    cur = [];
  };
  for (const run of runs) {
    if (run.length >= 2) cur.push(run);
    else flush();
  }
  flush();
  return polys.map((p) => roundPath(thin(p, 1.5), 4)).join('');
};


/** Project a piece: its fill path, shadow and rim shapes, mean depth. */
export const project = (ctx: Ctx, piece: Piece, pad: number, shadeIt = true): Shape => {
  const rings = piece.map((r) => sampleRing(ctx, r));
  const all = rings.flat();
  const pts = all.map((x) => x.p);
  const depth = all.reduce((a, x) => a + x.z, 0) / all.length;
  let shade = '', rim = '';
  const L = ctx.L, B = ctx.B;
  const fill = hullPath(pts);
  // Blobs sit inside tubes (shoulder caps, elbows): the tubes around them carry the shading.
  if ((piece as {blob?: boolean}).blob) return {fill, shade, bake: '', rim, depth, pts};
  const st = shadeIt ? stack(ctx, piece) : [];
  let bake = '';
  if (shadeIt) [bake, shade] = terminatorPair(st, B, L, pad);
  if (L) {
    const n2 = (x: Sample) => (x.n[0] * ctx.L2[0] + x.n[1] * ctx.L2[1]) / (Math.hypot(x.n[0], x.n[1]) || 1);
    rim = hullPathOwned(rings.flatMap((s) => arc(s, (x) => Math.min(n2(x) - 0.35, 0.5 - x.n[2], x.n[2] + 0.25), pad)));
  }
  return {fill, shade, bake, rim, depth, pts};
};

/** Shadow side of a ring: facing away from light V by more than thr, and not on the hidden back. */
/**
 * Shadow test. Only the front of a tube can be dark: the back is hidden behind it, and on a tube pointing at the
 * viewer (a thigh on a lap seen from the front) its back would otherwise sweep a dark band over the lit top.
 */
const dark = (V: V3, thr: number) => (x: Sample) => Math.min(thr - (x.n[0] * V[0] + x.n[1] * V[1] + x.n[2] * V[2]), x.n[2] + 0.06);
/** Rim band: the silhouette edge facing the light on screen. */
const rimG = (ctx: Ctx) => (x: Sample) => {
  const n2 = (x.n[0] * ctx.L2[0] + x.n[1] * ctx.L2[1]) / (Math.hypot(x.n[0], x.n[1]) || 1);
  return Math.min(n2 - 0.35, 0.5 - x.n[2], x.n[2] + 0.25);
};

/** Project a part's pieces. Pieces that chain (each starts with the previous one's last ring) are shaded as one
 * stack, so the shadow edge runs on smoothly across the joins. */
export const projectAll = (ctx: Ctx, pieces: Piece[], pad: number): Shape[] => {
  const shapes = pieces.map((p) => project(ctx, p, pad, false));
  const L = ctx.L, B = ctx.B;
  for (let i = 0; i < pieces.length; ) {
    if ((pieces[i] as {blob?: boolean}).blob) { i++; continue; }
    const chain: Ring[] = [...pieces[i]];
    let k = i + 1;
    while (k < pieces.length && !(pieces[k] as {blob?: boolean}).blob && pieces[k][0] === chain[chain.length - 1]) {
      chain.push(...pieces[k].slice(1));
      k++;
    }
    const st = stack(ctx, chain, chain.length > 2 ? 0.3 : 0);
    [shapes[i].bake, shapes[i].shade] = terminatorPair(st, B, L, pad);
    if (L) {
      if (chain.length > 2) {
        for (let m = i; m < k; m++) shapes[m].rim = '';
        shapes[i].rim = terminator(st, rimG(ctx), pad);
      }
    }
    i = k;
  }
  return shapes;
};

/** Scene-space light vector from a screen direction (degrees, 0 = right, 90 = above), tipped toward the viewer. */
export const lightVec = (dir: number, front = 0.42): {L: V3; L2: V2} => {
  const r = (dir * Math.PI) / 180;
  const L2: V2 = [Math.cos(r), -Math.sin(r)];
  return {L: norm3([L2[0], L2[1], front]), L2};
};

/** A ring's outline on screen, the visible (front) half only, as points; for seams and hems. */
export const ringFront = (ctx: Ctx, r: Ring, from = 0, to = 1, steps = 16): {pts: V2[]; vis: number[]} => {
  const {toScene, dirToScene} = ctx.rig;
  const pts: V2[] = [], vis: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (from + ((to - from) * i) / steps) * Math.PI * 2;
    const p = add3(add3(r.c, mul3(r.a, Math.cos(t))), mul3(r.b, Math.sin(t)));
    const n = add3(mul3(r.a, Math.cos(t) / (dot3(r.a, r.a) || 1)), mul3(r.b, Math.sin(t) / (dot3(r.b, r.b) || 1)));
    const P = toScene(p);
    pts.push([P[0], P[1]]);
    vis.push(clamp(norm3(dirToScene(n))[2] * 4 + 0.3));
  }
  return {pts, vis};
};

/** Split points into runs where vis > 0.5 (the visible stretches of a surface line). */
export const visibleRuns = (pts: V2[], vis: number[]): V2[][] => {
  const runs: V2[][] = [];
  let cur: V2[] = [];
  for (let i = 0; i < pts.length; i++) {
    if (vis[i] > 0.5) cur.push(pts[i]);
    else if (cur.length) {
      if (cur.length > 1) runs.push(cur);
      cur = [];
    }
  }
  if (cur.length > 1) runs.push(cur);
  return runs;
};

/** Screen point of a character-space point. */
export const P2 = (ctx: Ctx, p: V3): V2 => {
  const s = ctx.rig.toScene(p);
  return [s[0], s[1]];
};
/** Depth of a character-space point. */
export const Z = (ctx: Ctx, p: V3) => ctx.rig.toScene(p)[2];
/** Scene-space unit normal of a character-space direction. */
export const N3 = (ctx: Ctx, v: V3): V3 => norm3(ctx.rig.dirToScene(v));
