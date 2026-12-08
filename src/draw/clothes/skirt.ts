// Skirt over the legs.

import {V3, add3, mul3, norm3, sub3, dot3, cross3, len3, lerp, mix3, smoothstep} from '../../math';
import {Skin} from '../../types';
import {Ctx, Piece, Ring, lagOf, tubeRing, frameRing, mixBasis, perpTo, P2, N3, Z} from '../geom';
import {lowerArc} from './legs';
import {Detail, defaultOutfit, front} from './shared';

export const skirt = (ctx: Ctx, sk: Skin) => {
  const {j, frames: F, body: b} = ctx.rig;
  const o = sk.outfit ?? defaultOutfit;
  const L = o.skirtLen ?? b.thigh * 1.3, fl = o.skirtFlare ?? 0.12;
  const pel = F.pelvis, mid = mixBasis(pel, F.belly, 0.5);
  const legPt = (s: 'L' | 'R') => {
    const hp = j[`hip${s}`], kn = j[`knee${s}`], an = j[`ankle${s}`];
    if (L <= b.thigh) return mix3(hp, kn, L / b.thigh);
    return mix3(kn, an, Math.min(0.92, (L - b.thigh) / b.shin));
  };
  const pL = legPt('L'), pR = legPt('R'), c = mix3(pL, pR, 0.5);
  const hipC = mix3(j.hipL, j.hipR, 0.5);
  const dn = norm3(sub3(c, hipC));
  const span = sub3(pL, pR);
  // Hem axes: across the legs (toward the left, like the pelvis) and front-back (toward the front).
  const a = perpTo(dn, dot3(span, pel.l) > 1e-3 ? span : pel.l);
  let bb = cross3(dn, a);
  if (dot3(bb, pel.f) < 0) bb = mul3(bb, -1);
  const halfW = len3(span) / 2 + b.shinR[0] + fl, halfD = b.hips.d * 0.95 + fl * 0.7;
  // The hem swings behind the body's movement.
  const hem: Ring = {c: add3(add3(c, mul3(dn, 0.02)), lagOf(ctx, 0.7, 0.3)), a: mul3(a, halfW), b: mul3(bb, halfD)};
  const waist = frameRing(j.belly, mid, -0.14, b.waist.w + 0.02, b.waist.d + (b.belly ?? 0) + 0.02, 0.04);
  // The widest point sits a little below the hip joints, so the curve from the waist reads as hips.
  const hip = frameRing(j.hip, pel, -0.06, b.hips.w + 0.05, b.hips.d + 0.045, 0.02);
  const midR: Ring = {c: mix3(hip.c, hem.c, 0.45), a: mix3(hip.a, hem.a, 0.45), b: mix3(hip.b, hem.b, 0.45)};
  let pieces: Piece[] = [[waist, hip], [hip, midR], [midR, hem]];
  const lapDetails: Detail[] = [];
  if (L > b.thigh) {
    // Below the knee the cloth drapes over the knees: a ring through both knees, at least as wide as the A-line
    // there, keeps a raised or bent knee inside the skirt.
    const kL = j.kneeL, kR = j.kneeR, kc = mix3(kL, kR, 0.5), ks = sub3(kL, kR);
    const kd = norm3(sub3(kc, hipC));
    const ka = perpTo(kd, dot3(ks, pel.l) > 1e-3 ? ks : pel.l);
    let kb = cross3(kd, ka);
    if (dot3(kb, pel.f) < 0) kb = mul3(kb, -1);
    const t = b.thigh / L;
    const kw = Math.max(len3(ks) / 2 + b.thighR[1] + 0.05, lerp(len3(hip.a), halfW, t));
    const kdp = Math.max(b.thighR[1] + 0.06, lerp(len3(hip.b), halfD, t));
    const knee: Ring = {c: add3(kc, lagOf(ctx, 0.25, 0.3)), a: mul3(ka, kw), b: mul3(kb, kdp)};
    // The hip-to-hem piece fills the hollow under a bent knee: the cloth falls straight there.
    // The seat: cloth round the buttocks, so a thigh's top never shows behind the skirt when sitting.
    const sitK = smoothstep(dot3(kd, pel.f) / 0.8);
    const seatR = frameRing(j.hip, pel, -0.16, b.hips.w * lerp(0.85, 1, sitK) + 0.03 * sitK, b.hips.d * lerp(0.8, 1, sitK) + 0.05 * sitK, -0.02);
    // Unshaded and not chained to the hip ring: it only fills the outline, the surface over it carries the shading.
    pieces = [[waist, hip], [hip, hem], [hip, knee], [knee, hem], Object.assign([{...hip}, seatR], {blob: true})];
    // Seated, seen from the front: the lap is a lit top plane running out to the knees, whose lower edge shows
    // where the cloth turns down over them.
    const fwd = (Z(ctx, kc) - Z(ctx, hipC)) / (b.thigh * ctx.rig.place.scale);
    // Only for a lap (thighs near level), not legs bent forward under a hanging skirt.
    const kOp = smoothstep((fwd - 0.35) / 0.3) * smoothstep((0.55 - Math.abs(kd[1])) / 0.25);
    if (kOp > 0) {
      const upK = perpTo(kd, [0, 1, 0]), acr = norm3(ka);
      const lapPt = (base: V3, across: number, up: number) => P2(ctx, add3(add3(base, mul3(acr, across)), mul3(upK, up)));
      const hf = add3(hip.c, mul3(hip.b, 0.7));
      lapDetails.push({
        pts: [lapPt(hf, -len3(hip.a) * 0.7, 0.05), lapPt(hf, len3(hip.a) * 0.7, 0.05), lapPt(kc, kw * 0.8, kdp * 0.75), lapPt(kc, -kw * 0.8, kdp * 0.75)],
        w: 0, closed: true, fill: 'lit', op: kOp * 0.85,
      });
      for (const s of ['L', 'R'] as const) {
        const kn = j[`knee${s}`], kr = tubeRing(kn, sub3(kn, j[`hip${s}`]), b.thighR[1] + 0.06, b.thighR[1] + 0.06, acr);
        lapDetails.push({pts: lowerArc(ctx, kr, kn, j[`ankle${s}`]), w: 0.5, op: kOp, taper: true});
      }
    }
  }
  const details: Detail[] = [...lapDetails];
  // Waistband line, hem line, and soft folds falling from the hips to the hem.
  details.push(...front(ctx, frameRing(j.belly, mid, -0.2, b.waist.w + 0.022, b.waist.d + (b.belly ?? 0) + 0.022, 0.04), 0.35));
  const at = (r: Ring, deg: number) => {
    const t = (deg * Math.PI) / 180;
    return add3(add3(r.c, mul3(r.a, Math.sin(t))), mul3(r.b, Math.cos(t)));
  };
  const fwd = 0;
  for (const d of [-55, -20, 25, 60]) {
    const n = N3(ctx, norm3(sub3(at(hem, d + fwd), hem.c)))[2];
    if (n < 0.05) continue;
    details.push({pts: [P2(ctx, at(midR, d * 0.8 + fwd)), P2(ctx, at(hem, d + fwd))], w: 0.3, op: smoothstep(n / 0.3), taper: true});
  }
  return {pieces, details, hem};
};

/** Sneaker: upper and sole along the foot frame. */
