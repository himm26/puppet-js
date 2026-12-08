// Shoes: sneaker and flat, sole and upper.

import {V3, add3, mul3, norm3, lerp, clamp, smoothstep} from '../../math';
import {Side} from '../../body/pose';
import {Skin} from '../../types';
import {Ctx, Piece, Ring, P2, N3} from '../geom';
import {Detail, defaultOutfit} from './shared';

export const shoe = (ctx: Ctx, sk: Skin, side: Side) => {
  const {j, frames: F, body: b} = ctx.rig;
  const o = sk.outfit ?? defaultOutfit;
  const fb = F[`foot${side}`], an = j[`ankle${side}`];
  const sg = side === 'L' ? 1 : -1;
  const L = b.foot * 1.08, W = o.shoeW, H = o.shoeH, so = o.sole;
  const floor = -b.ankle; // sole bottom, along fb.u from the ankle
  const at = (x: number, y: number, z = 0): V3 => add3(add3(add3(an, mul3(fb.f, x)), mul3(fb.u, y)), mul3(fb.l, z));
  // Stations: [x as a fraction of length from the ankle, half-height, half-width, inward shift].
  // A heel counter, a high instep under the tongue, the vamp sloping down to a rounded toe box.
  const st: [number, number, number, number][] = [
    [-0.28, 0.3, 0.58, 0], [-0.22, 0.52, 0.82, 0], [0.0, 0.56, 0.9, 0], [0.28, 0.42, 1.0, 0.08],
    [0.52, 0.33, 0.98, 0.14], [0.68, 0.26, 0.82, 0.16], [0.75, 0.15, 0.55, 0.16],
  ];
  // Toe spring: the front of the sole lifts off the floor a little.
  const spring = (x: number) => Math.max(0, x - 0.45) * 0.09;
  const ring = (x: number, hh: number, hw: number, zin: number, bottom: number, sq = 2.4): Ring => {
    const c = at(x * L, bottom + hh, -sg * zin * W);
    return {c, a: mul3(fb.l, hw), b: mul3(fb.u, hh), sq};
  };
  const upperR = st.map(([x, h, w, zi]) => ring(x, h * H * 0.95, w * W, zi, floor + so * 0.55 + spring(x), 2.2));
  const soleR = st.map(([x, , w, zi]) => ring(x * 1.04, so / 2, w * W * 1.07, zi, floor + spring(x), 3));
  const upper: Piece[] = [], sole: Piece[] = [];
  for (let i = 0; i < st.length - 1; i++) {
    upper.push([upperR[i], upperR[i + 1]]);
    sole.push([soleR[i], soleR[i + 1]]);
  }
  // Contact shadow on the floor.
  // With a scene ground it lies on the ground under this foot (the box top, or the floor below while he is in the air).
  const gy = ctx.rig.ground?.floor[side] ?? 0;
  const sc = add3([an[0], gy, an[2]], mul3([fb.f[0], 0, fb.f[2]], L * 0.22));
  const lift = clamp(1 - (an[1] - gy - b.ankle) / 0.5);
  const contact: Ring = {c: sc, a: mul3(norm3([fb.f[0], 0, fb.f[2]]), L * 0.62), b: mul3(norm3([fb.l[0], 0, fb.l[2]]), W * 1.6)};
  if (o.shoe === 'flat') {
    // Flats: the foot (skin) with a low shoe over its sole, heel and toe box; a slim sole, a tiny heel.
    const fs: [number, number, number, number][] = [
      [-0.25, 0.3, 0.55, 0], [-0.18, 0.5, 0.75, 0], [0.04, 0.56, 0.78, 0.02], [0.3, 0.36, 0.88, 0.1],
      [0.52, 0.27, 0.84, 0.14], [0.66, 0.2, 0.66, 0.16], [0.72, 0.12, 0.4, 0.16],
    ];
    const footR = fs.map(([x, h, w, zi]) => ring(x, h * H * 0.95, w * W, zi, floor + so, 2.1));
    // The shoe line dips low over the instep and rises to cover the toes and the heel.
    const cover = [1.04, 0.62, 0.4, 0.46, 0.85, 1.0, 1.0];
    const shoeR = fs.map(([x, h, w, zi], i) => ring(x, h * H * 0.95 * cover[i], w * W * 1.06, zi, floor + so, 2.2));
    const soleF = fs.map(([x, , w, zi]) => ring(x * 1.03, so / 2, w * W * 1.08, zi, floor, 3));
    const chainOf = (rs: Ring[]): Piece[] => rs.slice(0, -1).map((r, i) => [r, rs[i + 1]]);
    const det: Detail[] = [];
    const tv = N3(ctx, fb.u)[2];
    if (tv > 0.05) {
      // The topline across the instep, and a small bow at the vamp.
      const y = (i: number) => floor + so + fs[i][1] * H * 0.95 * cover[i] * 2;
      const pts = [-0.7, -0.3, 0, 0.3, 0.7].map((z) => P2(ctx, at(fs[3][0] * L - Math.abs(z) * 0.05, y(3) - 0.004, z * W * 0.85)));
      det.push({pts, w: 0.35, op: smoothstep(tv / 0.2), taper: true});
    }
    return {upper: chainOf(shoeR), sole: chainOf(soleF), foot: chainOf(footR), details: det, contact, lift};
  }
  // Laces across the top of the vamp, a side stripe, the toe cap seam.
  const details: Detail[] = [];
  const topVis = N3(ctx, fb.u)[2];
  // Crossed laces down the vamp: the top of the upper at x (fraction of length).
  const topAt = (x: number, z: number) => {
    const k = st.findIndex((q) => q[0] > x);
    const a = st[Math.max(0, k - 1)], c = st[k < 0 ? st.length - 1 : k];
    const t = clamp((x - a[0]) / (c[0] - a[0] || 1));
    const hh = lerp(a[1], c[1], t) * H * 0.95;
    return at(x * L, floor + so * 0.55 + spring(x) + hh * 2 * (1 - 0.25 * (z / W) ** 2) - 0.006, z - sg * lerp(a[3], c[3], t) * W);
  };
  const vis = Math.max(topVis, 0);
  if (vis > 0.05) {
    const op = smoothstep(vis / 0.2);
    for (const x of [0.06, 0.15, 0.24]) {
      details.push({pts: [P2(ctx, topAt(x, W * 0.32)), P2(ctx, topAt(x + 0.08, -W * 0.32))], w: 0.34, op, taper: true});
      details.push({pts: [P2(ctx, topAt(x, -W * 0.32)), P2(ctx, topAt(x + 0.08, W * 0.32))], w: 0.34, op, taper: true});
    }
    // Toe cap seam.
    details.push({pts: [-0.7, -0.35, 0, 0.35, 0.7].map((z) => P2(ctx, topAt(0.5 + 0.06 * (1 - Math.abs(z)), z * W))), w: 0.3, op, taper: true});
  }
  for (const s of [1, -1]) {
    const vis = N3(ctx, mul3(fb.l, s))[2];
    if (vis < 0) continue;
    const z = s * W * 0.95;
    const pts = [at(-0.18 * L, floor + H * 0.45, z), at(0.08 * L, floor + H * 0.28, z), at(0.3 * L, floor + H * 0.2, z)];
    details.push({pts: pts.map((p) => P2(ctx, p)), w: 1.6, color: 'accent', op: smoothstep(vis / 0.3)});
  }
  return {upper, sole, details, contact, lift, foot: undefined as Piece[] | undefined};
};
