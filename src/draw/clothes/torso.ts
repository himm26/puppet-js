// Torso (hoodie, tee, cardigan) as rings, hem to neckline (the top's mesh runs through them), and the neck.

import {V2, V3, add3, mul3, norm3, sub3, dot3, cross3, len3, lerp, mix3, clamp, smoothstep, hullOwned} from '../../math';
import {Basis} from '../../body/skeleton';
import {Skin} from '../../types';
import {Ctx, Piece, Ring, lagOf, tubeRing, frameRing, mixBasis, P2, N3} from '../geom';
import {collarPt} from './hood';
import {Detail, defaultOutfit, front} from './shared';

export const torso = (ctx: Ctx, sk: Skin) => {
  const {j, frames: F, body: b} = ctx.rig;
  const o = sk.outfit ?? defaultOutfit, lo = o.hoodieLoose;
  const pel = F.pelvis, bel = F.belly, ch = F.chest, mid = mixBasis(pel, bel, 0.5), up = mixBasis(bel, ch, 0.5);
  // When the thighs come forward (sitting, crouching) the hem rides up at the front and lies on the lap.
  const thighAng = (s: 'L' | 'R') => {
    const th = norm3(sub3(j[`knee${s}`], j[`hip${s}`]));
    return Math.atan2(dot3(th, pel.f), -dot3(th, pel.u));
  };
  const lap = clamp((thighAng('L') + thighAng('R')) / 2 / (Math.PI / 2), 0, 1.1);
  const top = o.top ?? 'hoodie', bust = b.bust ?? 0, belly = b.belly ?? 0;
  const yS = Math.min(-0.04, -b.shoulderDrop + (b.upperArmR[0] + o.sleeveLoose) * 0.8);
  // A long top (below the hips) must clear the thighs; a fitted one follows the waist.
  const tucked = top === 'tee';
  let hw = Math.max(b.hips.w, o.hem > 0.3 ? b.hipW + b.thighR[0] * 0.95 : 0), hd = b.hips.d + (o.hem > 0.3 ? 0.03 : 0);
  // A tucked top only shows down to the waistband, so below the waist it stays waist-narrow.
  if (tucked) [hw, hd] = [lerp(b.waist.w, b.hips.w, 0.4), lerp(b.waist.d, b.hips.d, 0.4)];
  // A ribbed hem (hoodie) gathers in under a blouson; an open cardigan falls straight from the chest and eases
  // in a little at the waist, a soft A-line rather than a box.
  const cg = top === 'cardigan';
  const [h0, h1, h2, wk] = cg ? [1.25, 1.3, 1.2, 0.9] : [0.4, 0.6, 1.9, 1.6];
  // Sitting, the front of the hem lies on the lap (the tops of the thighs) while the sides still hang beside them:
  // the ring's front-back axis tips up by the rise. Seen from the front the thighs then come out from under it.
  const lapK = clamp(lap), tt = b.thighR[0] + o.trouserLoose + lo * 0.5;
  // The back rests on the seat (under the thighs), so the ring rises to sit between the lap and the seat.
  const seatY = -b.thighR[0] - 0.02;
  const lapRing = (r: Ring, up: number, target: number): Ring => {
    const cy = Math.max(up, (target + seatY) / 2), rise = Math.max(0, target - cy);
    return {...r, c: add3(r.c, mul3(pel.u, lapK * (cy - up))), b: add3(r.b, mul3(pel.u, lapK * rise))};
  };
  const u0 = -o.hem + lap * 0.03, u1 = -o.hem + 0.09 + lap * 0.03, u2 = -o.hem + 0.2;
  const rings: Ring[] = [
    lapRing(frameRing(j.hip, pel, u0, hw + lo * h0, hd + lo * (cg ? 0.9 : 0.6) + lap * 0.04, lap * 0.03), u0, tt),
    lapRing(frameRing(j.hip, pel, u1, hw + lo * h1, hd + lo * (cg ? 1 : 0.8) + lap * 0.04, lap * 0.03), u1, tt + 0.05),
    lapRing(frameRing(j.hip, pel, u2, hw + lo * h2, hd + lo * (cg ? 1 : 1.6), 0.03), u2, tt + 0.12),
    frameRing(j.belly, mid, -0.12, b.waist.w + lo * wk, b.waist.d + belly + lo * (cg ? 0.9 : 1.4), 0.04 + belly * 0.6),
    // Under the bust a fitted top comes in again; a loose one falls straight from it.
    frameRing(j.belly, up, 0.26, lerp(b.waist.w, b.chest.w, tucked ? 0.4 : 0.55) + lo * 1.2,
      lerp(b.waist.d, b.chest.d, tucked ? 0.4 : 0.6) + belly * 0.5 + lo + (tucked ? 0 : bust * 0.4), 0.04 + belly * 0.3),
    // The bust pushes the chest ring forward and deeper.
    frameRing(j.chest, ch, -0.3 - bust, b.chest.w + lo * 1.1, b.chest.d + bust * 1.1 + lo, 0.04 + bust * 1.1),
    // The armholes run from the ring above (under the arm) to the shoulder seam, as tall as the sleeve is wide.
    frameRing(j.chest, ch, lerp(-0.3 - bust, yS, 0.5), b.chest.w + lo, b.chest.d * 0.97 + bust * 0.8 + lo * 0.9, 0.02 + bust * 0.75),
    // The shoulder seam, over the top of the arm; then the cloth slopes up to the neckline.
    frameRing(j.chest, ch, yS, b.shoulderW - 0.02, b.chest.d * 0.85 + lo * 0.6, -0.01, 2.2),
    frameRing(j.chest, ch, lerp(yS, 0.02, 0.6), lerp(b.shoulderW, b.neckR + 0.12, 0.6), lerp(b.chest.d * 0.85, b.neckR + 0.08, 0.6) + lo * 0.3, -0.02),
    frameRing(j.chest, ch, 0.02, b.neckR + 0.12, b.neckR + 0.08, -0.03),
  ];
  // A long top gets a ring at the seat, so the trousers' seat never bulges out past it.
  if (o.hem > 0.3) {
    const tl = o.trouserLoose + 0.03;
    rings.splice(3, 0, lapRing(frameRing(j.hip, pel, 0.1, Math.max(hw, b.hips.w + tl) + lo * 1.1, Math.max(hd, b.hips.d + tl) + lo * 0.9, 0), 0.1, tt + 0.16));
  }
  // A long hem (a cardigan) trails the body's movement: most at the hem, fading up to the waist.
  const kh = clamp((o.hem - 0.3) / 0.25, 0, 1);
  if (kh > 0) [0.75, 0.6, 0.3].forEach((k, i) => (rings[i] = {...rings[i], c: add3(rings[i].c, lagOf(ctx, k * kh, 0.35))}));
  // A long top seated: its fronts lie on the lap, and what is left of its length falls beside the thighs.
  const dropL = (o.hem - 0.3) * lapK;
  const drop: Piece[] = [];
  if (dropL > 0.02) {
    const r0 = rings[0], dn: V3 = [0, -1, 0];
    for (const sg of [-1, 1]) {
      const side = mul3(r0.a, sg), top = add3(add3(r0.c, mul3(side, 0.9)), mul3(r0.b, 0.15));
      const out = norm3(side), w = len3(r0.b) * 0.55, th = lo * 0.8 + 0.03;
      const t0 = tubeRing(top, dn, th, w, out), t1 = tubeRing(add3(add3(top, mul3(dn, dropL * 0.55)), mul3(out, 0.02)), dn, th, w * 0.95, out);
      const t2 = tubeRing(add3(add3(top, mul3(dn, dropL)), mul3(out, 0.04)), dn, th * 0.8, w * 0.9, out);
      drop.push([t0, t1, t2]);
    }
  }

  // Details: the hem rib, a kangaroo pocket, folds at the waist.
  const details: Detail[] = top === 'hoodie' ? [...front(ctx, rings[1], 0.4)] : [];
  const surf = (ri: Ring, ang: number, k = 1): V3 =>
    add3(add3(ri.c, mul3(ri.a, Math.sin((ang * Math.PI) / 180) * k)), mul3(ri.b, Math.cos((ang * Math.PI) / 180) * k));
  // Pocket: on the belly front between the hem rib and the waist.
  const pk = (r0: Ring, r1: Ring, t: number, ang: number): V3 => {
    const ri: Ring = {c: mix3(r0.c, r1.c, t), a: mix3(r0.a, r1.a, t), b: mix3(r0.b, r1.b, t)};
    return surf(ri, ang, 1.0);
  };
  const facing = (ang: number, ri: Ring) => N3(ctx, norm3(add3(mul3(norm3(ri.a), Math.sin((ang * Math.PI) / 180)), mul3(norm3(ri.b), Math.cos((ang * Math.PI) / 180)))))[2];
  const pocket: [number, number, number][] = [
    [-42, 0.05, 1], [-30, 0.55, 2], [30, 0.55, 2], [42, 0.05, 1],
  ];
  const vis = top === 'hoodie' ? Math.min(...pocket.map(([a, t, ri]) => facing(a, rings[ri]))) : -1;
  if (vis > -0.05) {
    const pts = pocket.map(([a, t, ri]) => P2(ctx, pk(rings[ri], rings[ri + 1], t, a)));
    const op = smoothstep((vis + 0.05) / 0.25);
    // The dark inside of each hand opening, then the pocket outline.
    for (const sg of [-1, 1]) {
      const at = (a: number, t: number, ri: number) => P2(ctx, pk(rings[ri], rings[ri + 1], t, a * sg));
      const inner = [at(40, 0.3, 1), at(30, 0.55, 2), at(27, 0.5, 2), at(34, 0.36, 1)];
      details.push({pts: inner, w: 0, closed: true, fill: 'shade', op});
    }
    details.push({pts, w: 0.42, op});
  }
  if (top === 'cardigan') details.push(...cardiganFront(ctx, rings, ch));
  if (top === 'tee') details.push(...front(ctx, rings[0], 0.3));
  // The collar's drop shadow on the chest.
  if (top !== 'cardigan') {
    const R = b.neckR + 0.07, Rd = b.neckR + 0.06;
    const top: V3[] = [], bot: V3[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = lerp(-80, 80, i / 12), dip = Math.cos((a * Math.PI) / 180);
      top.push(collarPt(j.chest, ch, a, R, Rd, -0.04 - 0.05 * dip));
      bot.push(collarPt(j.chest, ch, a, R + 0.01, Rd + 0.02, -0.08 - 0.1 * dip));
    }
    const op = smoothstep((N3(ctx, ch.f)[2] + 0.1) / 0.4);
    if (op > 0) details.unshift({pts: [...top, ...bot.reverse()].map((p) => P2(ctx, p)), w: 0, closed: true, fill: 'shade', op});
  }
  // The hem opening: what is inside (the legs) shows through it when it faces the viewer.
  let hn = norm3(cross3(rings[0].a, rings[0].b));
  if (dot3(hn, pel.u) > 0) hn = mul3(hn, -1);
  const hemOpen = N3(ctx, hn)[2];
  return {drop, details, rings, hemOpen, lap};
};

/** Cardigan worn open: the inner top shows in a V from the neck to the hem, edged by the front bands. */
const cardiganFront = (ctx: Ctx, rings: Ring[], ch: Basis): Detail[] => {
  const n = rings.length;
  // Opening half-angle (deg) at each ring, hem to neck: wide at the hem where it hangs open, narrow at the bust,
  // wide again at the neck.
  const open = [24, 22, 20, 17, 15, 19, 25, 32, 48, 66];
  if (n > open.length) open.splice(3, 0, 18);
  const at = (ri: Ring, a: number) => {
    const r = (a * Math.PI) / 180;
    return add3(add3(ri.c, mul3(ri.a, Math.sin(r))), mul3(ri.b, Math.cos(r)));
  };
  // The hem ring pushed a little past the hem, so the panel's bottom edge falls outside the cardigan and clips clean.
  const ext = rings.map((ri, i) => (i ? ri : {...ri, c: add3(ri.c, mul3(sub3(ri.c, rings[1].c), 0.8))}));
  const L = ext.map((ri, i) => P2(ctx, at(ri, open[Math.min(i, open.length - 1)])));
  const Rr = ext.map((ri, i) => P2(ctx, at(ri, -open[Math.min(i, open.length - 1)])));
  const op = smoothstep((N3(ctx, ch.f)[2] + 0.15) / 0.35);
  if (op <= 0) return [];
  const band = (pts: V2[]): V2[] => pts.slice(0, n - 1);
  return [
    {pts: [...band(L), ...band(Rr).reverse()], w: 0, closed: true, fill: 'inner', op},
    {pts: band(L), w: 0.5, op},
    {pts: band(Rr), w: 0.5, op},
    // Soft knit folds falling from the bust to the hem on each front.
    ...[58, -58].map((a) => ({pts: [P2(ctx, at(rings[n - 5], a * 0.9)), P2(ctx, at(rings[n - 7], a)), P2(ctx, at(rings[0], a * 1.1))], w: 0.26, op: op * 0.8, taper: true})),
  ];
};

/** The hoodie hem's shadow on the trousers: the hem ring swept down a little. */
export const hemShadow = (ctx: Ctx, hemRing: Ring, op = 0.9): Detail => {
  const pts: V2[] = [];
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * Math.PI * 2;
    const p = add3(add3(hemRing.c, mul3(hemRing.a, Math.cos(t) * 0.97)), mul3(hemRing.b, Math.sin(t) * 0.97));
    pts.push(P2(ctx, p), P2(ctx, add3(p, [0, -0.13, 0])));
  }
  return {pts: hullOwned(pts), w: 0, closed: true, fill: 'shade', op};
};

// ---------------------------------------------------------------- neck


export const neck = (ctx: Ctx): Piece[] => {
  const {j, frames: F, body: b} = ctx.rig;
  const d = norm3(sub3(j.neck, j.chest));
  const r = b.neckR;
  const base = add3(j.chest, mul3(F.chest.u, -0.06));
  // The neck is a little deeper than wide, and its top runs forward under the jaw (the throat slopes), so side-on
  // it reads as a neck, not a pole behind the head.
  const topOld = add3(add3(j.neck, mul3(d, 0.12)), mul3(F.chest.f, 0.05));
  // When the head tips far from the neck's line (looking up, a flip) a straight tube would end in the open, in front
  // of the jaw. The neck then bends toward the head's axis and its top runs up into the skull, which is drawn over it.
  const hu = F.head.u;
  const ang = Math.acos(Math.max(-1, Math.min(1, d[0] * hu[0] + d[1] * hu[1] + d[2] * hu[2])));
  const w = smoothstep((ang - 0.35) / 0.5);
  const top = w > 0 ? mix3(topOld, add3(j.neck, mul3(F.head.f, -0.04)), w) : topOld;
  const dTop = w > 0 ? norm3(mix3(d, hu, w * 0.6)) : d;
  const midP = add3(mix3(base, j.neck, 0.5), mul3(F.chest.f, 0.015));
  const dMid = w > 0 ? norm3(mix3(d, hu, w * 0.25)) : d;
  const out: Piece[] = [
    [tubeRing(base, F.chest.u, r * 1.25, r * 1.15, F.chest.l), tubeRing(midP, dMid, r * 1.02, r * 1.1, F.chest.l)],
    [tubeRing(midP, dMid, r * 1.02, r * 1.1, F.chest.l), tubeRing(top, dTop, r * 0.95, r * 1.12 * (1 - 0.35 * w), F.chest.l)],
  ];
  if (w > 0) {
    const inside = mix3(top, add3(add3(j.neck, mul3(hu, 0.26)), mul3(F.head.f, -0.02)), w);
    out.push([tubeRing(top, dTop, r * 0.95, r * 1.12 * (1 - 0.35 * w), F.chest.l), tubeRing(inside, hu, r * lerp(0.95, 0.9, w), r * lerp(1.12 * (1 - 0.35 * w), 0.6, w), F.head.l)]);
  }
  return out;
};
