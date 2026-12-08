// Hood, collar and drawstrings.

import {V2, V3, add3, mul3, norm3, sub3, dot3, lerp, smoothstep} from '../../math';
import {Basis} from '../../body/skeleton';
import {Skin} from '../../types';
import {Ctx, Piece, Ring, lagOf, tubeRing, blob, P2, N3} from '../geom';
import {Detail, defaultOutfit} from './shared';

/** View direction (toward the camera) in character space. */
const viewDir = (ctx: Ctx): V3 => {
  const {fromScene, place} = ctx.rig;
  return norm3(sub3(fromScene([place.x, place.y, 1]), fromScene([place.x, place.y, 0])));
};

/** The ring of fabric round the neck base: point at angle a (deg, 0 = front, + = left) in the chest frame. */
export const collarPt = (o: V3, f: Basis, a: number, R: number, Rd: number, dy: number): V3 => {
  const r = (a * Math.PI) / 180;
  return add3(add3(add3(o, mul3(f.f, Math.cos(r) * Rd)), mul3(f.l, Math.sin(r) * R)), mul3(f.u, dy));
};

export const hood = (ctx: Ctx, sk: Skin) => {
  const {j, frames: F, body: b} = ctx.rig;
  const o = sk.outfit ?? defaultOutfit, k = o.hood;
  const ch = F.chest;
  const R = b.neckR + 0.11 * k, Rd = b.neckR + 0.07 * k;
  // Hood roll: thick at the back, thin toward the front; dips at the back where it rests on the shoulders.
  const pieces: Piece[] = [];
  const rings: Ring[] = [];
  const steps = 12;
  const at = (a: number) => {
    const back = Math.cos(((a / 112) * Math.PI) / 2); // 1 at the back
    return collarPt(j.chest, ch, 180 + a, R + 0.03 * back, Rd + 0.06 * back, -0.05 + 0.03 * back);
  };
  for (let i = 0; i <= steps; i++) {
    const a = lerp(-112, 112, i / steps);
    const back = Math.cos(((a / 112) * Math.PI) / 2);
    const p = at(a);
    const t = norm3(sub3(at(a + 1), p));
    const r = (0.04 + 0.09 * back) * k;
    rings.push(tubeRing(p, t, r, r * 0.8, ch.u));
  }
  for (let i = 0; i < rings.length - 1; i++) pieces.push([rings[i], rings[i + 1]]);
  // The hood bag lying on the upper back.
  // The bag hangs loose on the back and lags the chest's movement.
  const bagC = add3(add3(add3(j.chest, mul3(ch.f, -(b.chest.d + 0.06))), mul3(ch.u, -0.3)), lagOf(ctx, 0.35, 0.5));
  const bag: Piece[] = [
    blob(bagC, ch, 0.07 * k, 0.24 * k, 0.24 * k),
    blob(add3(bagC, mul3(add3(ch.u, mul3(ch.f, 0.3)), 0.18)), ch, 0.1 * k, 0.12 * k, 0.27 * k),
  ];
  // Opening line along the top of the roll.
  const top: V3[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = lerp(-100, 100, i / 16);
    const back = Math.cos(((a / 100) * Math.PI) / 2);
    top.push(collarPt(j.chest, ch, 180 + a, R - 0.01, Rd + 0.01 * back, -0.01 + 0.08 * back));
  }
  const vd = viewDir(ctx);
  const opening = top.map((p) => P2(ctx, p));
  // back > 0: the chest faces the viewer, so the bag hangs behind the torso.
  return {pieces, bag, details: [{pts: opening, w: 0.55}] as Detail[], back: dot3(ch.f, vd)};
};

/** Front half of the rib collar (drawn over the neck) and the drawstrings. */
export const collar = (ctx: Ctx, sk: Skin) => {
  const {j, frames: F, body: b} = ctx.rig;
  const ch = F.chest;
  const vd = viewDir(ctx);
  // The arc of the collar that faces the viewer.
  const ac = (Math.atan2(dot3(vd, ch.l), dot3(vd, ch.f)) * 180) / Math.PI;
  // A hoodie's thick rib collar, or a t-shirt's thin crew neck that dips lower at the front.
  // A cardigan's knit neckband runs round the back and sides only (the front hangs open), and stands a little
  // off the neck so no gap shows behind it side-on.
  const tee = sk.outfit?.top === 'tee', cg = sk.outfit?.top === 'cardigan';
  const R = b.neckR + (tee ? 0.04 : cg ? 0.07 : 0.05), Rd = b.neckR + (tee ? 0.035 : cg ? 0.06 : 0.03), dipK = tee ? 0.09 : 0.05;
  const pieces: Piece[] = [];
  const steps = 14;
  // Runs of rings that face the viewer; a cardigan's band is left out at the front, where it hangs open.
  const runs: Ring[][] = [[]];
  for (let i = 0; i <= steps; i++) {
    const a = ac + lerp(-88, 88, i / steps);
    const aw = Math.abs(((((a + 180) % 360) + 360) % 360) - 180);
    // The cardigan's band thins out into the open front instead of ending in a round knob.
    // It also thins where it turns out of sight round the neck, so its ends don't show as knobs.
    const thin = cg ? smoothstep((aw - 80) / 45) * smoothstep((88 - Math.abs(a - ac)) / 30) : 1;
    if (thin < 0.15) {
      if (runs[runs.length - 1].length) runs.push([]);
      continue;
    }
    const dip = Math.max(0, Math.cos((a * Math.PI) / 180)); // lower at the front of the body
    const dy = cg ? -0.04 - 0.05 * dip : -0.03 - dipK * dip;
    const p = collarPt(j.chest, ch, a, R, Rd, dy);
    const t = norm3(sub3(collarPt(j.chest, ch, a + 1, R, Rd, dy), p));
    runs[runs.length - 1].push(tubeRing(p, t, (tee ? 0.022 : cg ? 0.055 : 0.045) * thin, (tee ? 0.018 : cg ? 0.04 : 0.035) * thin, ch.u));
  }
  // A run of only a ring or three (a sliver of band at the side of the neck) reads as a loop, not a collar.
  for (const r of runs) if (r.length >= 4) for (let i = 0; i < r.length - 1; i++) pieces.push([r[i], r[i + 1]]);
  // Drawstrings hang from the collar front.
  const strings: {pts: V2[]; tip: V2; op: number}[] = [];
  for (const s of sk.outfit?.top && sk.outfit.top !== 'hoodie' ? [] : [1, -1]) {
    const a0 = 24 * s;
    const top = collarPt(j.chest, ch, a0, R + 0.02, Rd + 0.03, -0.1);
    const nrm = norm3(add3(mul3(ch.f, Math.cos((a0 * Math.PI) / 180)), mul3(ch.l, Math.sin((a0 * Math.PI) / 180))));
    const vis = N3(ctx, nrm)[2];
    if (vis < -0.1) continue;
    // Hang straight down in the world, resting on the chest.
    // The free ends trail the chest's movement (bounce); the middle half as much.
    const midP = add3(add3(add3(top, [0, -0.2, 0]), mul3(ch.f, 0.02)), lagOf(ctx, 0.35));
    const end = add3(add3(add3(top, [0, -0.42, 0]), mul3(add3(ch.f, mul3(ch.l, s * 0.15)), 0.05)), lagOf(ctx, 1));
    strings.push({pts: [top, midP, end].map((p) => P2(ctx, p)), tip: P2(ctx, end), op: smoothstep((vis + 0.1) / 0.3)});
  }
  return {pieces, strings};
};
