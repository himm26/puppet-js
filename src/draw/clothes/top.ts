// The top as one piece of cloth: rows round the body from hem to neckline, with a hole each side where a sleeve is
// sewn in, and each sleeve a tube whose first row is that hole's edge. Body and sleeves share those points, so the
// cloth runs on over the shoulder and under the arm in any pose, with no seam to hide.

import {V3, add3, mul3, sub3, dot3, cross3, norm3, len3} from '../../math';
import {Side} from '../../body/pose';
import {Ctx, Ring, perpTo} from '../geom';
import {Mesh, Grid} from '../mesh';
import {ArmParts} from './arms';

/** Points round the body. */
const NB = 48;
/** Each armhole spans this many columns either side of the side seam (7.5° each). */
const HW = 4;

const cr = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/** `sub` rows per gap, through the given rows of points on smooth (Catmull-Rom) curves. */
const smoothRows = (rows: V3[][], sub: number): V3[][] => {
  const out: V3[][] = [];
  const at = (i: number) => rows[Math.max(0, Math.min(rows.length - 1, i))];
  for (let i = 0; i < rows.length - 1; i++)
    for (let k = 0; k < sub; k++) {
      const t = k / sub, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      out.push(b.map((_, j) => [0, 1, 2].map((x) => cr(a[j][x], b[j][x], c[j][x], d[j][x], t)) as V3));
    }
  out.push(rows[rows.length - 1]);
  return out;
};

/** A body ring as NB points; column 0 at the front, NB / 4 at the character's left. */
const bodyRow = (r: Ring): V3[] => {
  const e = r.sq ?? 2, pw = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 2 / e);
  return Array.from({length: NB}, (_, k) => {
    const t = (k / NB) * Math.PI * 2;
    return add3(add3(r.c, mul3(r.a, pw(Math.sin(t)))), mul3(r.b, pw(Math.cos(t))));
  });
};

/** Turn x by the smallest rotation taking unit vector a to unit vector b. */
const turn = (x: V3, a: V3, b: V3): V3 => {
  const c = dot3(a, b);
  if (c < -0.999) {
    const k = perpTo(a, x);
    return sub3(mul3(k, 2 * dot3(k, x)), x);
  }
  const v = cross3(a, b);
  return add3(add3(mul3(x, c), cross3(v, x)), mul3(v, dot3(v, x) / (1 + c)));
};

/** The torso's side gives under an arm hanging against it (the arm is wider than the gap beside the chest): each
 *  point inside a sleeve moves in toward the middle of the body until it is clear of it. Only sleeve stretches out
 *  at the side count, so an arm across the front leaves the body alone. */
const dent = (p: V3, arms: Ring[][], out: (k: number) => V3, mid: V3, halfW: number): V3 => {
  arms.forEach((rs, k) => {
    const o = out(k);
    for (let i = 0; i < rs.length - 1; i++) {
      const a = rs[i], b = rs[i + 1], ab = sub3(b.c, a.c), l2 = dot3(ab, ab);
      if (dot3(sub3(mul3(add3(a.c, b.c), 0.5), mid), o) < halfW) continue;
      const t = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, dot3(sub3(p, a.c), ab) / l2));
      const r = Math.max(len3(a.a), len3(a.b)) * (1 - t) + Math.max(len3(b.a), len3(b.b)) * t + 0.01;
      const d = sub3(p, add3(a.c, mul3(ab, t))), dd = dot3(d, d);
      if (dd >= r * r) continue;
      const dx = dot3(d, o);
      p = sub3(p, mul3(o, dx + Math.sqrt(dx * dx - dd + r * r)));
    }
  });
  return p;
};

/** Regions: 0 the body; per sleeve, its upper arm and its forearm (split at the elbow, so either can be drawn in
 *  front of the body on its own). */
export const REGION = {body: 0, L: [1, 2], R: [3, 4]} as const;

/**
 * `rings`: the torso's rings, hem to neckline; the armholes run from the fifth from the top (under the arm) to the
 * third (over the shoulder). `arms`: each sleeve's rings, shoulder to cuff, and which one is the elbow.
 */
export const topMesh = (ctx: Ctx, rings: Ring[], arms: Record<Side, ArmParts>): Mesh => {
  const {frames: F} = ctx.rig;
  const v: V3[] = [];
  const add = (row: V3[]) => row.map((p) => v.push(p) - 1);
  const SUB = 2;
  const rA = (rings.length - 5) * SUB, rS = (rings.length - 3) * SUB;
  // Below the armholes the body gives way to the arms (above, the sleeves grow out of it).
  const sides: Side[] = ['L', 'R'];
  const outOf = (k: number) => mul3(F.chest.l, sides[k] === 'L' ? 1 : -1);
  const ar = sides.map((s) => arms[s].rings), halfW = ctx.rig.body.chest.w * 0.5;
  const body = smoothRows(rings.map(bodyRow), SUB).map((row, r) => add(r > rA ? row : row.map((p) => dent(p, ar, outOf, ctx.rig.j.chest, halfW))));
  const holes: Record<Side, number> = {L: NB / 4, R: (3 * NB) / 4};
  const inHole = (r: number, c: number) =>
    r >= rA && r < rS && (['L', 'R'] as Side[]).some((s) => c >= holes[s] - HW && c < holes[s] + HW);
  const armpit = (r: number, c: number) => r >= rA - 3 && r < rA && (['L', 'R'] as Side[]).some((s) => c >= holes[s] - HW - 1 && c < holes[s] + HW + 1);
  const grids: Grid[] = [{rows: body, cyclic: true, open: [true, true], armpit, region: (r, c) => (inHole(r, c) ? -1 : REGION.body)}];

  for (const side of ['L', 'R'] as Side[]) {
    const a = arms[side];
    const c0 = holes[side] - HW, c1 = holes[side] + HW;
    // The armhole's edge, once round: up its front, over the shoulder, down its back, back along under the arm.
    // Each with its neighbours outside the hole, which give the way the body's surface runs on into the sleeve.
    const loop: number[] = [], nb: number[][] = [];
    const at = (r: number, c: number, ...n: [number, number][]) => (loop.push(body[r][c]), nb.push(n.map(([a, b]) => body[a][b])));
    for (let r = rA; r <= rS; r++) at(r, c0, [r, c0 - 1], ...(r === rA ? [[r - 1, c0]] as [number, number][] : []), ...(r === rS ? [[r + 1, c0]] as [number, number][] : []));
    for (let c = c0 + 1; c < c1; c++) at(rS, c, [rS + 1, c]);
    for (let r = rS; r >= rA; r--) at(r, c1, [r, c1 + 1], ...(r === rA ? [[r - 1, c1]] as [number, number][] : []), ...(r === rS ? [[r + 1, c1]] as [number, number][] : []));
    for (let c = c1 - 1; c > c0; c--) at(rA, c, [rA - 1, c]);
    const lp = loop.map((i) => v[i]);
    const ctr = mul3(lp.reduce((s, p) => add3(s, p), [0, 0, 0] as V3), 1 / lp.length);
    const out = mul3(F.chest.l, side === 'L' ? 1 : -1);
    // Each point keeps its angle round the sleeve all the way down: the frame is carried along the arm by the
    // smallest turn at each ring, so the top of the armhole stays on the top (outside) of the arm as it hangs.
    let U = F.chest.u, Fw = F.chest.f, tp = out;
    const ang = lp.map((p) => Math.atan2(dot3(sub3(p, ctr), Fw), dot3(sub3(p, ctr), U)));
    const SR = a.rings, m = SR.length;
    const tan = SR.map((r, i) => {
      let t = norm3(cross3(r.a, r.b));
      const d = sub3(SR[Math.min(i + 1, m - 1)].c, SR[Math.max(i - 1, 0)].c);
      if (dot3(t, d) < 0) t = mul3(t, -1);
      return t;
    });
    const rows: V3[][] = SR.map((r, j) => {
      const t = tan[j];
      U = perpTo(t, turn(U, tp, t));
      Fw = turn(Fw, tp, t);
      Fw = norm3(sub3(sub3(Fw, mul3(t, dot3(t, Fw))), mul3(U, dot3(U, Fw))));
      tp = t;
      const ah = norm3(r.a), bh = norm3(r.b);
      return ang.map((p) => {
        const d = add3(mul3(U, Math.cos(p)), mul3(Fw, Math.sin(p)));
        return add3(add3(r.c, mul3(r.a, dot3(d, ah))), mul3(r.b, dot3(d, bh)));
      });
    });
    // From the armhole the cloth runs on the way the body's surface was going (smooth over the shoulder), except on
    // the side the arm swings toward, where it creases and goes straight to the sleeve (the armpit, arm down).
    const ua = tan[0];
    const leave = lp.map((p0, k) => {
      const on = norm3(nb[k].reduce((s, i) => add3(s, norm3(sub3(p0, v[i]))), [0, 0, 0] as V3));
      const straight = norm3(sub3(rows[0][k], p0));
      const w = Math.max(0, Math.min(1, 0.5 - 0.5 * dot3(norm3(sub3(p0, ctr)), ua)));
      return norm3(add3(mul3(on, w), mul3(straight, 1 - w)));
    });
    const bez = (s: number) =>
      lp.map((p0, k) => {
        // Handles a third of the way each point travels: a longer one overshoots and the cloth folds back.
        const p3 = rows[0][k], h = len3(sub3(p3, p0)) / 3;
        const p1 = add3(p0, mul3(leave[k], h)), p2 = sub3(p3, mul3(ua, h)), u = 1 - s;
        return add3(add3(mul3(p0, u * u * u), mul3(p1, 3 * u * u * s)), add3(mul3(p2, 3 * u * s * s), mul3(p3, s * s * s)));
      });
    const sleeve = [loop, ...[bez(1 / 3), bez(2 / 3), ...smoothRows(rows, SUB)].map((r) => add(r))];
    const elbowRow = 3 + a.elbow * SUB;
    const [up, lo] = REGION[side];
        const fold = lp.map((p, k) => {
      const q = lp[(k + 1) % lp.length], m = mul3(add3(p, q), 0.5);
      return dot3(norm3(sub3(m, ctr)), ua) > 0.35;
    });
    grids.push({rows: sleeve, cyclic: true, open: [false, true], root: 5, fold, region: (r) => (r < elbowRow ? up : lo)});
  }
  return {v, grids};
};
