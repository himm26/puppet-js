// Cloth as one mesh: a garment is a single surface of quads (rows of points round the body and down each sleeve),
// so where a sleeve meets the body there is no join, only more cloth. It is drawn as a flat fill (the union of its
// faces), cel shadow and rim regions cut from light values at its points (so their edges run on smoothly across
// faces), and ink lines where the surface turns away from the viewer (its contours) and along its open edges.

import {V2, V3, sub3, dot3, cross3, norm3, mul3, add3} from '../math';
import {Ctx, Shape} from './geom';

/** Rows of point indices, all the same length. `region` names the face from point (r, c) to (r + 1, c + 1), or -1
 *  for none (a hole). `open`: whether the first and last rows are free edges (a hem) or sewn to more cloth. */
export type Grid = {rows: number[][]; cyclic: boolean; region: (r: number, c: number) => number; open: [boolean, boolean];
  /** The fold where cloth leaves an armhole on the side the arm swings toward (the armpit, arm down): faces in the
   *  first `root` rows and the columns marked in `fold` get no contour ink, as a drawing leaves that fold out. */
  root?: number; fold?: boolean[];
  /** Faces just under an armhole on the body side, which get no ink between faces at all: the sleeve sits there. */
  armpit?: (r: number, c: number) => boolean};
export type Mesh = {v: V3[]; grids: Grid[]};

type Face = {q: [number, number, number, number]; reg: number; front: boolean; root: boolean; fold: boolean; pit: boolean};

const f1 = (n: number) => Math.round(n * 10) / 10;
const area = (p: V2[]) => {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s;
};
/** A closed polygon as path data, wound one way, so a path of many of them fills their union. */
const poly = (p: V2[]): string => {
  if (p.length < 3) return '';
  const q = area(p) < 0 ? [...p].reverse() : p;
  return 'M' + q.map((x) => `${f1(x[0])} ${f1(x[1])}`).join('L') + 'Z';
};

/** Join segments that meet end to end into runs (each run's points in order; `closed` if it comes back round). */
const chains = (segs: [V2, V2][]): {pts: V2[]; closed: boolean}[] => {
  const k = (p: V2) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
  const at = new Map<string, number[]>();
  segs.forEach(([a, b], i) => [a, b].forEach((p) => (at.get(k(p)) ?? at.set(k(p), []).get(k(p))!).push(i)));
  const used = new Set<number>(), out: {pts: V2[]; closed: boolean}[] = [];
  const grow = (pts: V2[]) => {
    for (;;) {
      const end = pts[pts.length - 1], i = (at.get(k(end)) ?? []).find((j) => !used.has(j));
      if (i === undefined) return;
      used.add(i);
      const [a, b] = segs[i];
      pts.push(k(a) === k(end) ? b : a);
    }
  };
  // Start from the loose ends first, so an open run is walked from one end to the other.
  const order = segs.map((_, i) => i).sort((i, j) => Math.min(...segs[i].map((p) => at.get(k(p))!.length)) - Math.min(...segs[j].map((p) => at.get(k(p))!.length)));
  for (const i of order) {
    if (used.has(i)) continue;
    used.add(i);
    const [a, b] = segs[i];
    const loose = at.get(k(a))!.length === 1;
    const fwd: V2[] = loose ? [a, b] : [b, a];
    grow(fwd);
    const back: V2[] = [fwd[0]];
    grow(back);
    const pts = [...back.slice(1).reverse(), ...fwd];
    out.push({pts, closed: pts.length > 3 && k(pts[0]) === k(pts[pts.length - 1])});
  }
  return out;
};

/** Round off a run that follows mesh edges (a contour steps from face to face): corners cut twice (Chaikin), ends
 *  kept. */
const smooth = (c: {pts: V2[]; closed: boolean}): {pts: V2[]; closed: boolean} => {
  let p = c.closed ? c.pts.slice(0, -1) : c.pts;
  for (let it = 0; it < 2 && p.length > 2; it++) {
    const q: V2[] = c.closed ? [] : [p[0]], n = p.length;
    for (let i = 0; i < (c.closed ? n : n - 1); i++) {
      const a = p[i], b = p[(i + 1) % n];
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    if (!c.closed) q.push(p[n - 1]);
    p = q;
  }
  return {pts: c.closed ? [...p, p[0]] : p, closed: c.closed};
};

/** A run of ink as a filled ribbon of width w, tapering to a point over the last bit of each loose end (a contour
 *  dying away inside the cloth, as a drawn line does). */
const ribbon = (c: {pts: V2[]; closed: boolean}, w: number): string => {
  const p = c.closed ? c.pts.slice(0, -1) : c.pts, n = p.length;
  if (n < 2) return '';
  const len: number[] = [0];
  for (let i = 1; i < n; i++) len.push(len[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const L = len[n - 1], T = Math.min(w * 3, L / 3);
  const L1: V2[] = [], R1: V2[] = [];
  for (let i = 0; i < n; i++) {
    const a = c.closed ? p[(i - 1 + n) % n] : p[Math.max(0, i - 1)], b = c.closed ? p[(i + 1) % n] : p[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    const t = c.closed ? 1 : Math.min(1, len[i] / T, (L - len[i]) / T);
    const h = (w / 2) * (0.2 + 0.8 * Math.sqrt(Math.max(0, t)));
    L1.push([p[i][0] - (dy / d) * h, p[i][1] + (dx / d) * h]);
    R1.push([p[i][0] + (dy / d) * h, p[i][1] - (dx / d) * h]);
  }
  const path = (q: V2[]) => q.map((x) => `${f1(x[0])} ${f1(x[1])}`).join('L');
  return c.closed ? `M${path(L1)}ZM${path(R1.reverse())}Z` : `M${path([...L1, ...R1.reverse()])}Z`;
};

/** Project a mesh once; returns a function giving the shape and ink (filled line shapes, `lw` wide) of any set of
 *  its regions. */
export const meshShapes = (ctx: Ctx, m: Mesh, lw: number) => {
  const {toScene, dirToScene} = ctx.rig;
  const P = m.v.map((p) => toScene(p));
  const P2: V2[] = P.map((p) => [p[0], p[1]]);
  const nrm: V3[] = m.v.map(() => [0, 0, 0]);
  const faces: Face[] = [];
  for (const G of m.grids) {
    const nc = G.rows[0].length, cols = G.cyclic ? nc : nc - 1;
    const cen = G.rows.map((row) => mul3(row.reduce((s, i) => add3(s, m.v[i]), [0, 0, 0] as V3), 1 / row.length));
    const raw: {q: Face['q']; n: V3; r: number; c: number; reg: number}[] = [];
    let vote = 0;
    for (let r = 0; r < G.rows.length - 1; r++) {
      const A = G.rows[r], B = G.rows[r + 1], ref = mul3(add3(cen[r], cen[r + 1]), 0.5);
      for (let c = 0; c < cols; c++) {
        const reg = G.region(r, c);
        if (reg < 0) continue;
        const c1 = (c + 1) % nc;
        const q: Face['q'] = [A[c], A[c1], B[c1], B[c]];
        const n = cross3(sub3(m.v[q[2]], m.v[q[0]]), sub3(m.v[q[3]], m.v[q[1]]));
        const mid = mul3(q.reduce((s, i) => add3(s, m.v[i]), [0, 0, 0] as V3), 0.25);
        vote += Math.sign(dot3(n, sub3(mid, ref)));
        raw.push({q, n, r, c, reg});
      }
    }
    // The faces of a grid all wind the same way, so one side is out for all of them: most face away from the middle
    // of their rows (the axis of a tube), and where the cloth is squashed (under an arm) the rest follow them.
    const out = vote < 0 ? -1 : 1;
    for (const {q, n: n0, r, c, reg} of raw) {
      const n = mul3(n0, out);
      for (const i of q) nrm[i] = add3(nrm[i], n);
      faces.push({q, reg, front: dirToScene(n)[2] > 0, root: r < (G.root ?? 0), fold: r < 2 && !!G.fold?.[c], pit: !!G.armpit?.(r, c)});
    }
  }
  // Every edge with the face (or two) on it; flipped so a face toward the viewer comes first.
  const NV = m.v.length, byEdge = new Map<number, [number, number, Face[], boolean]>();
  for (const f of faces)
    for (let k = 0; k < 4; k++) {
      const a = f.q[k], b = f.q[(k + 1) % 4], key = a < b ? a * NV + b : b * NV + a;
      (byEdge.get(key) ?? byEdge.set(key, [a, b, [], k % 2 === 0]).get(key)!)[2].push(f);
    }
  const edgeList: [number, number, Face, Face | undefined, boolean][] = [];
  for (const [a, b, fs, across] of byEdge.values()) {
    const [f, g] = fs[1] && !fs[0].front ? [fs[1], fs[0]] : [fs[0], fs[1]];
    edgeList.push([a, b, f, g, across]);
  }
  // Scene normals at the points (z + = toward the viewer) and the light values cut from them.
  const N = nrm.map((n) => (n[0] || n[1] || n[2] ? norm3(dirToScene(norm3(n))) : ([0, 0, 0] as V3)));
  const L = ctx.L, B = ctx.B, L2 = ctx.L2;
  const bake = N.map((n) => Math.min(-0.12 - dot3(n, B), n[2] + 0.06));
  const shade = L ? N.map((n) => Math.min(0.1 - dot3(n, L), n[2] + 0.06)) : null;
  const rim = L ? N.map((n) => Math.min((n[0] * L2[0] + n[1] * L2[1]) / (Math.hypot(n[0], n[1]) || 1) - 0.35, 0.22 - n[2], n[2] + 0.25)) : null;
  const cross = (a: number, b: number, g: number[]): V2 => {
    const t = g[a] / (g[a] - g[b]);
    return [P2[a][0] + (P2[b][0] - P2[a][0]) * t, P2[a][1] + (P2[b][1] - P2[a][1]) * t];
  };
  /** The part of a face where g >= 0. */
  const cut = (q: number[], g: number[]): V2[] => {
    const out: V2[] = [];
    for (let k = 0; k < q.length; k++) {
      const a = q[k], b = q[(k + 1) % q.length];
      if (g[a] >= 0) out.push(P2[a]);
      if (g[a] >= 0 !== g[b] >= 0) out.push(cross(a, b, g));
    }
    return out;
  };
  // Hidden lines: a contour on the far side of a sleeve (where its inside half turns into the armhole) lies behind
  // the near side of the same sleeve. Faces toward the viewer, bucketed on a screen grid, cover what is behind them.
  // Only a region's own faces count: between regions the drawing order decides (a sleeve painted over the body
  // shows its whole outline, even where the chest is a little nearer in depth).
  const CELL = 24;
  const key = (x: number, y: number) => Math.floor(x / CELL) * 100003 + Math.floor(y / CELL);
  const bucket = (fs: Face[], all = false) => {
    const grid = new Map<number, Face[]>();
    for (const f of fs) {
      if (!f.front && !all) continue;
      const [a, b, c, d] = f.q.map((i) => P2[i]);
      const x1 = Math.floor(Math.max(a[0], b[0], c[0], d[0]) / CELL), y0 = Math.floor(Math.min(a[1], b[1], c[1], d[1]) / CELL);
      const y1 = Math.floor(Math.max(a[1], b[1], c[1], d[1]) / CELL);
      for (let x = Math.floor(Math.min(a[0], b[0], c[0], d[0]) / CELL); x <= x1; x++)
        for (let y = y0; y <= y1; y++) {
          const k = x * 100003 + y;
          (grid.get(k) ?? grid.set(k, []).get(k)!).push(f);
        }
    }
    return grid;
  };
  /** Depth of triangle abc at point p, if p is inside it on screen. */
  const triZ = (a: number, b: number, c: number, p: V2): number | null => {
    const [x, y] = p, A = P[a], B = P[b], C = P[c];
    const d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
    if (Math.abs(d) < 1e-9) return null;
    const u = ((B[1] - C[1]) * (x - C[0]) + (C[0] - B[0]) * (y - C[1])) / d;
    const w = ((C[1] - A[1]) * (x - C[0]) + (A[0] - C[0]) * (y - C[1])) / d;
    if (u < 0 || w < 0 || u + w > 1) return null;
    return u * A[2] + w * B[2] + (1 - u - w) * C[2];
  };
  const eps = Math.max(2, ctx.rig.place.scale * 0.03);
  const facesAt = new Map<number, Face[]>();
  for (const f of faces) for (const i of f.q) (facesAt.get(i) ?? facesAt.set(i, []).get(i)!).push(f);
  /** Whether p (at depth z, on an edge between the points `own`) is behind cloth. The cloth two faces round it doesn't
   *  count: at a contour it is seen edge-on, steep in depth, and overlaps the edge on screen. */
  const mark = new Int32Array(NV);
  let stamp = 0;
  const hidden = (grid: Map<number, Face[]>, p: V2, z: number, own: number[]) => {
    const near = ++stamp;
    for (const i of own) for (const f of facesAt.get(i) ?? []) for (const j of f.q) mark[j] = near;
    for (const f of grid.get(key(p[0], p[1])) ?? []) {
      if (mark[f.q[0]] === near || mark[f.q[1]] === near || mark[f.q[2]] === near || mark[f.q[3]] === near) continue;
      const [a, b, c, d] = f.q;
      const fz = triZ(a, b, c, p) ?? triZ(a, c, d, p);
      if (fz !== null && fz > z + eps) return true;
    }
    return false;
  };
  const Z = P.map((p) => p[2]);
  // Whether an edge of face f is on the garment's outline: just past it, away from f, there is no cloth at all.
  let anyGrid: Map<number, Face[]> | undefined;
  const outline = (a: number, b: number, f: Face) => {
    anyGrid ??= bucket(faces, true);
    const m: V2 = [(P2[a][0] + P2[b][0]) / 2, (P2[a][1] + P2[b][1]) / 2];
    const c = f.q.reduce((s, i) => [s[0] + P2[i][0] / 4, s[1] + P2[i][1] / 4] as V2, [0, 0] as V2);
    const dx = m[0] - c[0], dy = m[1] - c[1], k = (lw * 2) / (Math.hypot(dx, dy) || 1), p: V2 = [m[0] + dx * k, m[1] + dy * k];
    return !(anyGrid.get(key(p[0], p[1])) ?? []).some(({q: [i, j, l, n]}) => triZ(i, j, l, p) !== null || triZ(i, l, n, p) !== null);
  };

  const region = (regs: number[]) => {
    const fs = faces.filter((f) => regs.includes(f.reg));
    const fill = fs.map((f) => poly(f.q.map((i) => P2[i]))).join('');
    const part = (g: number[] | null) => (g ? fs.map((f) => (f.q.some((i) => g[i] >= 0) ? poly(cut(f.q, g)) : '')).join('') : '');
    // Ink along the edges where a face toward the viewer meets one turned away (the contours) or nothing (hem,
    // neckline, cuffs), unless nearer cloth of this region covers it. Drawn with the face that shows.
    const segs: [V2, V2][] = [], grid = bucket(fs);
    for (const [a, b, f, g, across] of edgeList) {
      // A free edge (hem, neckline, cuff) shows from either side; between two faces, ink where one turns away.
      if ((g && (!f.front || g.front)) || !regs.includes(f.reg)) continue;
      // Where cloth leaves an armhole, ink inside the garment only runs down the sleeve; under the arm not at all.
      if (g && (f.pit || g.pit)) continue;
      if (g && (f.root || g.root) && (across || f.fold || g.fold) && !outline(a, b, f)) continue;
      const pa = P2[a], pb = P2[b];
      if (!hidden(grid, [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2], (Z[a] + Z[b]) / 2, [a, b])) segs.push([pa, pb]);
    }
    const seen = ++stamp;
    let depth = 0, n = 0;
    for (const f of fs) for (const i of f.q) if (mark[i] !== seen) (mark[i] = seen), (depth += P[i][2]), n++;
    const shape: Shape = {fill, bake: part(bake), shade: part(shade), rim: part(rim), depth: depth / (n || 1), pts: []};
    // A run shorter than a few pen widths is a speck where a contour just grazes a face, not a line.
    const long = (c: {pts: V2[]}) => c.pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - c.pts[i][0], p[1] - c.pts[i][1]), 0) > lw * 5;
    return {shape, lines: chains(segs).filter(long).map((c) => ribbon(smooth(c), lw * 1.5)).join('')};
  };
  return region;
};
