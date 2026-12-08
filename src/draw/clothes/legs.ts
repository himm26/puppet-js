// Legs in trousers, and the seat between them.

import {V2, V3, add3, mul3, norm3, norm2, sub3, dot3, lerp, clamp, smoothstep} from '../../math';
import {Side} from '../../body/pose';
import {Skin} from '../../types';
import {Ctx, Piece, Ring, tubeRing, frameRing, perpTo, P2, N3, Z} from '../geom';
import {Detail, bendRing, defaultOutfit, front} from './shared';

export const seat = (ctx: Ctx, sk: Skin): Piece[] => {
  const {j, frames: F, body: b} = ctx.rig;
  const tl = (sk.outfit ?? defaultOutfit).trouserLoose;
  const pel = F.pelvis;
  return [
    [frameRing(j.hip, pel, 0.12, b.hips.w + tl, b.hips.d + tl), frameRing(j.hip, pel, -0.12, b.hips.w + tl * 0.8, b.hips.d + tl)],
    [frameRing(j.hip, pel, -0.12, b.hips.w + tl * 0.8, b.hips.d + tl), frameRing(j.hip, pel, -0.24, b.hips.w * 0.55, b.hips.d * 0.8)],
  ];
};

export const leg = (ctx: Ctx, sk: Skin, side: Side) => {
  const {j, frames: F, body: b} = ctx.rig;
  const o = sk.outfit ?? defaultOutfit, bare = o.bottom === 'skirt', tl = bare ? 0 : o.trouserLoose;
  const hp = j[`hip${side}`], kn = j[`knee${side}`], an = j[`ankle${side}`];
  const th = norm3(sub3(kn, hp)), sh = norm3(sub3(an, kn));
  const sg = side === 'L' ? 1 : -1;
  const out = F.pelvis.l.map((v) => v * sg) as V3;
  const t0 = b.thighR[0] + tl, t1 = b.thighR[1] + tl, s0 = b.shinR[0] + tl, s1 = b.shinR[1] * (bare ? 0.8 : 1) + tl + (bare ? 0 : o.flare);
  const top = add3(hp, mul3(F.pelvis.u, 0.05));
  const hem = add3(an, mul3(sh, -0.01));
  // The hem rests on the shoe: its ring tips so the front sits higher than the back.
  const ft = F[`foot${side}`].f;
  const hemT = norm3(sub3(sh, mul3(ft, 0.35)));
  // Thigh, knee and calf under the cloth: the thigh is fuller at the front, the knee narrows, the calf swells at
  // the back, then the leg tapers to the ankle.
  const tf = perpTo(th, F.pelvis.f), sf = perpTo(sh, F[`foot${side}`].f);
  const ring = (c: V3, t: V3, r: number, fw: V3, k = 0, ry = r): Ring => tubeRing(add3(c, mul3(fw, k)), t, r, ry, out);
  const R: Ring[] = [
    ring(top, th, t0 * 1.04, tf, 0, t0),
    ring(add3(hp, mul3(th, 0.3)), th, t0, tf, 0.015),
    ring(add3(hp, mul3(th, 0.68)), th, lerp(t0, t1, 0.6), tf, 0.01),
    // The knee as three rings (just above, at the bend, just below): a deep bend rounds over instead of
    // coming to a square corner.
    ring(add3(kn, mul3(th, -0.1)), th, lerp(t0, t1, 0.9), tf, 0.008),
    bendRing(add3(kn, mul3(tf, 0.005)), th, sh, t1 * 0.94, 1.12),
    ring(add3(kn, mul3(sh, 0.1)), sh, lerp(t1 * 0.94, s0 * 1.05, 0.5), sf, -0.008),
    ring(add3(kn, mul3(sh, 0.3)), sh, s0 * (bare ? 1.12 : 1.05), sf, bare ? -0.035 : -0.02),
    ring(add3(kn, mul3(sh, 0.68)), sh, lerp(s0, s1, 0.55), sf, -0.005),
    tubeRing(hem, hemT, s1, s1 * 1.05, out),
  ];
  if (bare) R[R.length - 1] = tubeRing(add3(an, mul3(sh, -0.04)), sh, s1, s1, out);
  const pieces: Piece[] = R.slice(0, -1).map((r, i) => [r, R[i + 1]]);
  const thighFwd = (Z(ctx, kn) - Z(ctx, hp)) / (b.thigh * ctx.rig.place.scale);
  // A thigh coming at the viewer (a lap seen from the front): the knee is the nearest form, so its lower edge is
  // drawn over the top of the shin.
  const knee: Detail[] = [];
  const kOp = smoothstep((thighFwd - 0.35) / 0.3);
  const levelK = smoothstep((0.55 - Math.abs(th[1])) / 0.25);
  if (kOp > 0) {
    const run = lowerArc(ctx, R[4], kn, an);
    // The lap: the top plane of the thigh catches the light from above, a shade lighter than the shin's front.
    const upT = perpTo(th, [0, 1, 0]), side = perpTo(th, upT);
    const lr = (t: number) => lerp(t0, t1, t) * 0.92;
    const at = (t: number, k: number) => P2(ctx, add3(add3(add3(hp, mul3(th, b.thigh * t)), mul3(upT, lr(t) * 0.85)), mul3(side, lr(t) * k)));
    const ts = [0.15, 0.4, 0.65, 0.9];
    knee.unshift({pts: [...ts.map((t) => at(t, 0.62)), at(1.02, 0), ...ts.slice().reverse().map((t) => at(t, -0.62))], w: 0, closed: true, fill: 'lit', op: kOp * levelK * 0.9});
    knee.push({pts: run, w: 0.6, op: kOp, taper: true});
  }
  if (bare) return {pieces, details: knee, thighFwd};
  const details: Detail[] = [...knee];
  // Back-of-knee crease and a couple of hem breaks.
  const bend = Math.acos(clamp(dot3(th, sh), -1, 1));
  if (bend > 0.3) {
    const k = clamp((bend - 0.3) / 1.2);
    const inner = norm3(sub3(sh, th)); // into the crook behind the knee
    const seen = smoothstep((N3(ctx, inner)[2] + 0.35) / 0.3);
    const a = add3(add3(kn, mul3(inner, t1 * 0.75)), mul3(th, -0.12 * k));
    const c = add3(kn, mul3(inner, t1 * 0.3));
    const e = add3(add3(kn, mul3(inner, t1 * 0.75)), mul3(sh, 0.12 * k));
    details.push({pts: [a, c, e].map((p) => P2(ctx, p)), w: 0.4, op: k * seen, taper: true});
    // Fold lines across the front of the thigh near the hip when sitting.
    const f1 = tubeRing(add3(hp, mul3(th, 0.3)), th, t0 * 0.98, t0 * 0.98, out);
    details.push(...front(ctx, f1, 0.3, 0.1, 0.3).map((d) => ({...d, op: k})));
  }
  // Short arcs on the front of a surface ring (angle 90 = straight ahead), from a to b degrees.
  const fold = (c: V3, t: V3, fw: V3, r: number, a: number, b: number, tilt: number, w = 0.3): Detail[] => {
    const tt = norm3(add3(t, mul3(fw, tilt)));
    const rr: Ring = {c, a: mul3(perpTo(tt, out), r), b: mul3(perpTo(tt, fw), r)};
    return front(ctx, rr, w, a / 360, b / 360);
  };
  // Knee: two soft folds above and below the kneecap that open as the knee bends.
  const kk = 1 - clamp((bend - 0.3) / 1.2);
  details.push(...fold(add3(kn, mul3(th, -0.07)), th, tf, t1 * 1.02, 60, 112, 0.35, 0.28).map((d) => ({...d, op: kk})));
  details.push(...fold(add3(kn, mul3(sh, 0.09)), sh, sf, s0 * 1.02, 74, 128, -0.3, 0.26).map((d) => ({...d, op: kk})));
  // Ankle break: the hem gathers on the shoe in two folds.
  details.push(...fold(add3(hem, mul3(sh, -0.11)), sh, sf, s1 * 1.0, 40, 130, 0.25, 0.3));
  details.push(...fold(add3(hem, mul3(sh, -0.21)), sh, sf, s1 * 0.97, 90, 150, -0.3, 0.26));
  // The inner side of the leg, toward the other one, in shadow from the crotch down.
  const inn = mul3(out, -1);
  const wedge = [
    add3(top, mul3(inn, t0 * 1.1)), add3(add3(hp, mul3(th, 0.62)), mul3(inn, lerp(t0, t1, 0.6) * 1.1)),
    add3(add3(hp, mul3(th, 0.35)), mul3(inn, t0 * 0.55)), add3(top, mul3(inn, t0 * 0.35)),
  ];
  details.unshift({pts: wedge.map((p) => P2(ctx, p)), w: 0, closed: true, fill: 'shade', op: 0.85});
  return {pieces, details, thighFwd};
};

/** The half of a ring's outline that faces from `c` toward `to` on screen (a knee's lower edge over the shin). */
export const lowerArc = (ctx: Ctx, r: Ring, c: V3, to: V3, k = 1.02): V2[] => {
  const c2 = P2(ctx, c), t2 = P2(ctx, to), dir = norm2([t2[0] - c2[0], t2[1] - c2[1]]);
  const N = 24, pts: V2[] = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    pts.push(P2(ctx, add3(add3(r.c, mul3(r.a, Math.cos(t) * k)), mul3(r.b, Math.sin(t) * k))));
  }
  const along = pts.map((p) => (p[0] - c2[0]) * dir[0] + (p[1] - c2[1]) * dir[1]);
  const i0 = along.indexOf(Math.max(...along));
  const run: V2[] = [pts[i0]];
  for (let i = 1; i < 8; i++) run.unshift(pts[(i0 - i + N) % N]), run.push(pts[(i0 + i) % N]);
  return run;
};

/** A-line skirt from a high waist. The hem ring spans both legs at the skirt's length along each leg, so it
 * follows the thighs when sitting or striding and never lets a leg through. */
