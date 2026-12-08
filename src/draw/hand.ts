// Hands as small 3D models (palm, four fingers, thumb) built in the hand frame and projected, so one pose
// reads right for near and far hands and for any facing. Units: hand lengths, scaled by body.hand.

import {V3, add3, mul3, norm3, lerp} from '../math';
import {Basis} from '../body/skeleton';
import {HandPose, HandShape, Finger, Side} from '../body/pose';
import {Ctx, Piece, tubeRing, blob, Z, N3} from './geom';

/** Finger curls per joint (deg), spread (deg), and thumb: abduction, opposition, bends. Pronation turns the palm. */
export type Shape = {pro: number; curl: [number, number, number][]; spread: number[]; thumb: {ab: number; opp: number; bend: [number, number]}};

const fistC: [number, number, number] = [88, 100, 65];
export const HANDS: Record<HandPose, Shape> = {
  // Fingers together, each curled a little more than the last (index straightest), thumb resting by the index.
  relaxed: {pro: 70, curl: [[6, 14, 8], [18, 28, 14], [32, 40, 18], [46, 48, 22]], spread: [6, 1, -5, -11], thumb: {ab: 20, opp: 0.3, bend: [8, 14]}},
  open: {pro: 30, curl: [[2, 4, 2], [0, 3, 2], [2, 4, 2], [4, 6, 3]], spread: [13, 2, -11, -23], thumb: {ab: 58, opp: 0.1, bend: [0, 6]}},
  fist: {pro: 75, curl: [fistC, fistC, fistC, fistC], spread: [3, 0, -3, -6], thumb: {ab: 12, opp: 0.85, bend: [35, 30]}},
  // Round a cup: the fingers make a C, the thumb comes round the other side.
  grip: {pro: 85, curl: [[45, 55, 30], [48, 56, 30], [52, 56, 30], [56, 56, 30]], spread: [3, 0, -3, -6], thumb: {ab: 26, opp: 0.9, bend: [10, 14]}},
  // A phone: the fingers run along its back and hook round the far edge at the last joints, the thumb lies along
  // the near edge.
  hold: {pro: 0, curl: [[10, 75, 40], [14, 78, 40], [18, 80, 40], [24, 80, 40]], spread: [3, 0, -3, -7], thumb: {ab: 88, opp: 0.05, bend: [0, 0]}},
  point: {pro: 70, curl: [[0, 4, 2], fistC, fistC, fistC], spread: [2, 0, -3, -6], thumb: {ab: 15, opp: 0.85, bend: [30, 28]}},
};

// Knuckle positions [x along, z across toward the thumb], lengths and radii, in hand lengths.
// Slim fingers on knuckles spread wide enough that each reads as its own finger, not glued to the next.
export const KN: [number, number][] = [[0.5, 0.16], [0.52, 0.053], [0.5, -0.055], [0.455, -0.155]];
export const LEN = [0.4, 0.45, 0.42, 0.31];
const RAD = [0.058, 0.061, 0.057, 0.05];
export const SEG = [0.46, 0.31, 0.23];

/**
 * Where the index fingertip and the thumb tip of a shape end up, in the hand's frame (hand lengths: along the fingers,
 * out of the back of the hand, toward the thumb). The same bones as hand() builds, without a rig.
 */
export const tipsIn = (sh: Shape): {index: V3; thumb: V3} => {
  const N = (x: number, y: number, z: number): V3 => norm3([x, y, z]);
  const sp = (sh.spread[0] * Math.PI) / 180, fx = Math.cos(sp), fz = Math.sin(sp);
  let p: V3 = [KN[0][0] - 0.03, 0.005, KN[0][1]], ang = 0;
  for (let k = 0; k < 3; k++) {
    ang += (sh.curl[0][k] * Math.PI) / 180;
    p = add3(p, mul3(N(fx * Math.cos(ang), -Math.sin(ang), fz * Math.cos(ang)), LEN[0] * SEG[k]));
  }
  const index = add3(p, mul3(N(fx * Math.cos(ang), -Math.sin(ang), fz * Math.cos(ang)), RAD[0] * 0.74 * 0.85));
  const th = sh.thumb, abr = (th.ab * Math.PI) / 180, to = N(...THUMB.bendTo);
  let d = N(Math.cos(abr), -th.opp * 0.8, Math.sin(abr) * (1 - th.opp * 0.4)), q = THUMB.root;
  THUMB.lens.forEach((len, k) => {
    const b = ((th.bend[k] + 10) * Math.PI) / 180;
    d = norm3(add3(mul3(d, Math.cos(b)), mul3(to, Math.sin(b))));
    q = add3(q, mul3(d, len));
  });
  return {index, thumb: add3(q, mul3(d, THUMB.r * 0.66 * 0.85))};
};

/** Rings closing a finger of radius `r` ending at `c` (pointing along `d`) in a round tip. */
const dome = (c: V3, d: V3, r: number, up: V3) =>
  [[0.3, 0.95], [0.6, 0.8], [0.85, 0.5]].map(([x, k]) => tubeRing(add3(c, mul3(d, r * x)), d, r * k, r * k, up));

export const FINGERS: Finger[] = ['index', 'middle', 'ring', 'little'];
/** The thumb's bones in the hand's frame (hand lengths): its root on the thenar pad, the way its joints bend, its two
 *  bone lengths and its radius. */
export const THUMB = {root: [0.2, -0.06, 0.17] as V3, bendTo: [0.2, -0.7, -1] as V3, lens: [0.22, 0.17], r: 0.08};
const lerpShape = (a: Shape, b: Shape, w: number): Shape => {
  const l = (x: number, y: number) => x + (y - x) * w;
  return {
    pro: l(a.pro, b.pro),
    curl: a.curl.map((c, i) => c.map((v, k) => l(v, b.curl[i][k])) as [number, number, number]),
    spread: a.spread.map((v, i) => l(v, b.spread[i])),
    thumb: {ab: l(a.thumb.ab, b.thumb.ab), opp: l(a.thumb.opp, b.thumb.opp), bend: [l(a.thumb.bend[0], b.thumb.bend[0]), l(a.thumb.bend[1], b.thumb.bend[1])]},
  };
};

/** A shape with shape changes over it (a tweak's joints, tweaks in turn, or a blend of two, eased joint by joint). */
export const tweak = (sh: Shape, tw?: HandShape): Shape => {
  if (!tw) return sh;
  if (Array.isArray(tw)) return tw.reduce<Shape>((s, t) => tweak(s, t), sh);
  if ('mix' in tw) return lerpShape(tweak(sh, tw.mix[0]), tweak(sh, tw.mix[1]), tw.mix[2]);
  return {
    pro: tw.turn ?? sh.pro,
    curl: FINGERS.map((f, i) => tw.curl?.[f] ?? sh.curl[i]),
    spread: FINGERS.map((f, i) => tw.spread?.[f] ?? sh.spread[i]),
    thumb: {...sh.thumb, ...tw.thumb},
  };
};

/** Toward the thumb side of a hand of a shape, in character space. */
export const thumbward = (F: Basis, side: Side, sh: Shape): V3 => {
  const sg = side === 'L' ? 1 : -1;
  const a = (sg * sh.pro * Math.PI) / 180;
  return mul3(add3(mul3(F.l, Math.cos(a)), mul3(F.u, -Math.sin(a))), sg);
};

/** Out of the palm of a hand of a shape, in character space. */
export const palmward = (F: Basis, side: Side, sh: Shape): V3 => {
  const a = ((side === 'L' ? 1 : -1) * sh.pro * Math.PI) / 180;
  return mul3(add3(mul3(F.u, Math.cos(a)), mul3(F.l, Math.sin(a))), -1);
};

/** `facing` (palm only): > 0 when the palm faces the viewer. */
export type HandPart = {key: string; pieces: Piece[]; depth: number; palm?: boolean; facing?: number};

/**
 * A built hand: its parts; `at` maps a point in the hand's frame (hand lengths: along the fingers from the wrist, out of
 * the back of the hand, toward the thumb) to character space; `tips` are the fingertips (f0 index .. f3, thumb).
 */
export type BuiltHand = {parts: HandPart[]; at: (x: number, y: number, z: number) => V3; tips: Record<string, V3>};

/**
 * A hand's frame in a solved rig without building it: `at` maps hand-frame points to character space (as BuiltHand.at),
 * `tips` are the index and thumb tips of a shape. Used to aim a fingertip or a held part before anything is drawn.
 */
export const handFrame = (rig: {j: Record<string, V3>; frames: Record<string, Basis>}, side: Side, sh: Shape, size: number) => {
  const {at} = axesOf(rig, side, sh, size);
  const tp = tipsIn(sh);
  return {at, tips: {f0: at(...tp.index), thumb: at(...tp.thumb)}};
};

const axesOf = ({j, frames}: {j: Record<string, V3>; frames: Record<string, Basis>}, side: Side, sh: Shape, S: number) => {
  const F: Basis = frames[`hand${side}`];
  const sg = side === 'L' ? 1 : -1;
  // Pronate: turn the palm around the finger axis.
  const a = (sg * sh.pro * Math.PI) / 180;
  const u = add3(mul3(F.u, Math.cos(a)), mul3(F.l, Math.sin(a)));
  const l = add3(mul3(F.l, Math.cos(a)), mul3(F.u, -Math.sin(a)));
  const t = mul3(l, sg); // toward the thumb
  const w = j[`wrist${side}`];
  const at = (x: number, y: number, z: number): V3 => add3(add3(add3(w, mul3(F.f, x * S)), mul3(u, y * S)), mul3(t, z * S));
  return {F, u, l, t, w, at};
};

export const hand = (ctx: Ctx, side: Side, sh: Shape, size: number): BuiltHand => {
  const {F, u, t, at} = axesOf(ctx.rig, side, sh, size);
  const S = size;
  const dir = (x: number, y: number, z: number): V3 => norm3(add3(add3(mul3(F.f, x), mul3(u, y)), mul3(t, z)));
  const hb: Basis = {f: F.f, u, l: t};
  const parts: HandPart[] = [];
  const tips: Record<string, V3> = {};

  // Palm: wrist stub, palm body, knuckle line, thenar pad.
  const pr = (x: number, w0: number, th: number, z = 0.01) => ({c: at(x, 0, z), a: mul3(t, w0 * S), b: mul3(u, th * S), sq: 2.6});
  const palm: Piece[] = [
    [tubeRing(at(-0.2, 0, 0), F.f, 0.14 * S, 0.11 * S, t), pr(0.02, 0.17, 0.11)],
    [pr(0.02, 0.17, 0.11), pr(0.28, 0.24, 0.12)],
    [pr(0.28, 0.24, 0.12), pr(0.5, 0.23, 0.095, 0.005)],
    blob(at(0.2, -0.05, 0.14), hb, 0.16 * S, 0.1 * S, 0.11 * S),
  ];
  parts.push({key: 'palm', pieces: palm, depth: Z(ctx, at(0.28, 0, 0)), palm: true, facing: N3(ctx, mul3(u, -1))[2]});

  // Fingers.
  for (let i = 0; i < 4; i++) {
    const [kx, kz] = KN[i];
    const sp = (sh.spread[i] * Math.PI) / 180;
    const fx = Math.cos(sp), fz = Math.sin(sp);
    let p = at(kx - 0.03, 0.005, kz);
    let ang = 0;
    const r = RAD[i] * S;
    const rings = [tubeRing(p, dir(fx, 0, fz), r * 1.05, r * 1.05, t)];
    for (let k = 0; k < 3; k++) {
      ang += (sh.curl[i][k] * Math.PI) / 180;
      const d = dir(fx * Math.cos(ang), -Math.sin(ang), fz * Math.cos(ang));
      p = add3(p, mul3(d, LEN[i] * SEG[k] * S));
      const rr = r * lerp(1, 0.74, (k + 1) / 3);
      rings.push(tubeRing(p, d, rr, rr, t));
    }
    // A rounded tip past the last joint, not a cut-off end.
    const td = dir(fx * Math.cos(ang), -Math.sin(ang), fz * Math.cos(ang));
    rings.push(...dome(rings[rings.length - 1].c, td, r * 0.74, t));
    tips[`f${i}`] = rings[rings.length - 1].c;
    const pieces: Piece[] = [];
    for (let k = 0; k < rings.length - 1; k++) pieces.push([rings[k], rings[k + 1]]);
    const mid = rings[2].c;
    parts.push({key: `f${i}`, pieces, depth: Z(ctx, mid)});
  }

  // Thumb: from the thenar pad, abducted toward the thumb side and opposed toward the palm.
  const th = sh.thumb;
  const abr = (th.ab * Math.PI) / 180;
  let d = dir(Math.cos(abr), -th.opp * 0.8, Math.sin(abr) * (1 - th.opp * 0.4));
  let p = at(...THUMB.root);
  const bendTo = dir(...THUMB.bendTo);
  const r = THUMB.r * S;
  // Rounded at the root too, so no straight edge shows where it leaves the palm.
  const tr = [...dome(p, mul3(d, -1), r * 1.15, u).reverse(), tubeRing(p, d, r * 1.15, r * 1.15, u)];
  // Never quite straight: a thumb at rest keeps a little bend at each joint. It narrows toward the tip.
  for (let k = 0; k < 2; k++) {
    const b = ((th.bend[k] + 10) * Math.PI) / 180;
    d = norm3(add3(mul3(d, Math.cos(b)), mul3(bendTo, Math.sin(b))));
    p = add3(p, mul3(d, THUMB.lens[k] * S));
    tr.push(tubeRing(p, d, r * (1 - 0.17 * (k + 1)), r * (1 - 0.17 * (k + 1)), u));
  }
  tr.push(...dome(p, d, r * 0.66, u));
  const tp: Piece[] = tr.slice(0, -1).map((x, k) => [x, tr[k + 1]]);
  parts.push({key: 'thumb', pieces: tp, depth: Z(ctx, tr[1].c)});
  tips.thumb = tr[tr.length - 1].c;
  return {parts, at, tips};
};
