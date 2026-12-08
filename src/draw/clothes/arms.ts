// Arms in sleeves: long, short (bare forearm) and the cuffs.

import {V2, V3, add3, mul3, norm3, sub3, dot3, len3, lerp, clamp, smoothstep} from '../../math';
import {Side} from '../../body/pose';
import {Skin} from '../../types';
import {Ctx, Piece, Ring, tubeRing, blob, ringFront, visibleRuns, P2, N3} from '../geom';
import {Detail, bendRing, defaultOutfit, front} from './shared';

/** `rings`: the sleeve, shoulder to cuff (the top's mesh is built through them); `elbow`: which ring is at the
 *  elbow (past the end for a short sleeve). `bare`: skin under a short sleeve (upper arm below it, forearm). */
export type ArmParts = {rings: Ring[]; elbow: number; details: Detail[]; lowerDetails: Detail[]; bare?: {upper: Piece[]; lower: Piece[]}};

export const arm = (ctx: Ctx, sk: Skin, side: Side): ArmParts => {
  const {j, frames: F, body: b} = ctx.rig;
  const o = sk.outfit ?? defaultOutfit, sl = o.sleeveLoose;
  const sh = j[`shoulder${side}`], el = j[`elbow${side}`], wr = j[`wrist${side}`];
  const ua = norm3(sub3(el, sh)), fa = norm3(sub3(wr, el));
  const sg = side === 'L' ? 1 : -1;
  const out = F.chest.l.map((v) => v * sg) as V3;
  const r0 = b.upperArmR[0] + sl, r1 = b.upperArmR[1] + sl, f0 = b.forearmR[0] + sl, f1 = b.forearmR[1] + sl * 1.3;
  const ring = (c: V3, t: V3, r: number) => tubeRing(c, t, r, r, out);
  // Cloth hangs: the sleeve's lower rings sag a little toward the floor, most where it gathers above the cuff.
  const sag = (p: V3, k: number) => add3(p, [0, -k, 0]);
  const elR = bendRing(el, ua, fa, r1 * 0.95);
  const cuffR = b.forearmR[1] + 0.015;
  const cuff0 = add3(wr, mul3(fa, -o.cuff)), cuff1 = add3(wr, mul3(fa, 0.01));
  const fl = Math.max(0.2, b.forearm - o.cuff);
  const U = [ring(add3(sh, mul3(ua, b.upperArm * 0.2)), ua, r0), ring(sag(add3(sh, mul3(ua, 0.45)), 0.012), ua, r0 * 0.95), elR];
  const Lr = [
    elR,
    ring(add3(el, mul3(fa, fl * 0.25)), fa, f0 * 1.05),
    ring(sag(add3(el, mul3(fa, fl * 0.62)), 0.012), fa, f0 * 1.0),
    ring(sag(add3(cuff0, mul3(fa, -0.035)), 0.022), fa, f1 * 1.22),
    ring(cuff0, fa, cuffR),
    ring(cuff1, fa, cuffR * 0.94),
  ];
  if ((o.sleeve ?? 2) < 1.2) return shortSleeve(ctx, sk, sh, el, wr, ua, fa, out, Math.min(1, o.sleeve ?? 2));
  // Folds: an inner-elbow crease that grows with the bend, and the cuff seam.
  const bend = Math.acos(clamp(dot3(ua, fa), -1, 1));
  const inner = norm3(sub3(fa, ua)); // points into the crook of the elbow
  const details: Detail[] = [];
  const lowerDetails: Detail[] = [];
  if (bend > 0.35) {
    const k = clamp((bend - 0.35) / 1.2);
    const a = add3(add3(el, mul3(inner, r1 * 0.8)), mul3(ua, -0.07 * k));
    const c = add3(el, mul3(inner, r1 * 0.55));
    const e = add3(add3(el, mul3(inner, r1 * 0.8)), mul3(fa, 0.08 * k));
    lowerDetails.push({pts: [a, c, e].map((p) => P2(ctx, p)), w: 0.4, op: k});
  }
  // The dark inside of the cuff, where it opens toward the viewer (the hand covers most of it).
  const open = N3(ctx, fa)[2];
  if (open > 0) {
    const pts: V2[] = [];
    for (let i = 0; i < 20; i++) {
      const t = (i / 20) * Math.PI * 2;
      const rr = tubeRing(cuff1, fa, cuffR * 0.82, cuffR * 0.82, out);
      pts.push(P2(ctx, add3(add3(rr.c, mul3(rr.a, Math.cos(t))), mul3(rr.b, Math.sin(t)))));
    }
    lowerDetails.push({pts, w: 0, closed: true, fill: 'inside', op: smoothstep(open / 0.3)});
  }
  // Rib lines on the cuff.
  for (const t of [0.3, 0.65]) {
    const rr = tubeRing(add3(cuff0, mul3(fa, o.cuff * t)), fa, cuffR, cuffR, out);
    const f = ringFront(ctx, {...rr, a: rr.a, b: rr.b}, 0, 1, 24);
    lowerDetails.push(...visibleRuns(f.pts, f.vis).map((pts) => ({pts, w: 0.3, op: 0.5})));
  }
  return {rings: [...U, ...Lr.slice(1)], elbow: 2, details, lowerDetails};
};

/** A short sleeve ending part-way down the upper arm, over a bare arm. */
const shortSleeve = (ctx: Ctx, sk: Skin, sh: V3, el: V3, wr: V3, ua: V3, fa: V3, out: V3, len: number): ArmParts => {
  const {frames: F, body: b} = ctx.rig;
  const o = sk.outfit ?? defaultOutfit, sl = o.sleeveLoose;
  const ring = (c: V3, t: V3, r: number) => tubeRing(c, t, r, r, out);
  const r0 = b.upperArmR[0], r1 = b.upperArmR[1], f0 = b.forearmR[0], f1 = b.forearmR[1];
  const ul = len3(sub3(el, sh));
  // Bare arm: a slim upper arm, a soft elbow, the forearm swelling below it and narrowing to the wrist.
  const elR = bendRing(el, ua, fa, r1 * 0.95);
  const BU = [ring(add3(sh, mul3(ua, 0.08)), ua, r0 * 0.95), ring(add3(sh, mul3(ua, ul * 0.55)), ua, lerp(r0, r1, 0.5)), elR];
  const BL = [elR, ring(add3(el, mul3(fa, 0.2)), fa, f0 * 1.04), ring(add3(el, mul3(fa, b.forearm * 0.7)), fa, lerp(f0, f1, 0.6)), ring(wr, fa, f1 * 0.95)];
  const chainOf = (rs: Ring[]): Piece[] => rs.slice(0, -1).map((r, i) => [r, rs[i + 1]]);
  const bare = {
    upper: [...chainOf(BU), blob(el, F.chest, r1 * 0.92, r1 * 0.92, r1 * 0.92)],
    lower: chainOf(BL),
  };
  // The sleeve: a loose tube from the shoulder cap to its hem, which stands a little off the arm.
  const se = add3(sh, mul3(ua, ul * len));
  const S0 = ring(add3(sh, mul3(ua, ul * Math.min(0.2, len * 0.5))), ua, r0 + sl), S1 = ring(add3(se, [0, -0.01, 0]), ua, lerp(r0, r1, len * 0.6) + sl * 1.25);
  const details: Detail[] = front(ctx, ring(add3(se, mul3(ua, -0.045)), ua, lerp(r0, r1, len * 0.6) + sl * 1.2), 0.3);
  return {rings: [S0, S1], elbow: 9, details, lowerDetails: [], bare};
};
