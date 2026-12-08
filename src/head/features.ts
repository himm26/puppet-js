// Face features as curves on the head surface: eyes, brows, nose, mouth, blush, bags.
// Each feature is laid out in front-view face coordinates and mapped through the projector, so it turns,
// foreshortens and slides to the edge with the head. Output is screen px around the cranium centre.

import {HeadShape} from '../types';
import {Face} from './expressions';
import {Projector} from './shape';
import {V2, lerp, clamp, curve1, smoothstep} from '../math';

const range = (a: number, b: number, n: number) => Array.from({length: n + 1}, (_, i) => lerp(a, b, i / n));

export type EyeShape = {
  /** The opening (white of the eye), closed polygon. */
  opening: V2[];
  /** Upper lid line from the inner corner past the outer corner (the lash line). */
  lash: V2[];
  lowerLash: V2[];
  crease: V2[];
  /** Shadow the upper lid casts on the eyeball: a band under the lash line. */
  lidShade: V2[];
  iris: V2[];
  pupil: V2[];
  /** Iris centre and screen radius (for highlights, which stay flat to the screen). */
  irisC: V2;
  irisR: V2;
  bag: V2[];
  /** Fine line below the eye (age), crow's feet at the outer corner, outer-corner lash flicks. */
  under: V2[];
  crow: V2[][];
  flicks: V2[][];
  /** 0..1: how open the eye is (0 = closed line only). */
  open: number;
  /** How much the eye faces the viewer, -1..1. */
  facing: number;
};

/** side -1 = the character's right eye (screen left in front view), +1 = left eye. */
export const eye = (h: HeadShape, P: Projector, f: Face, side: -1 | 1): EyeShape => {
  const lid = clamp(side > 0 ? f.lidL : f.lidR, 0, 1);
  const tilt = h.eyeTilt ?? 0.1;
  const UP: [number, number][] = [[-1, 0.06], [-0.68, -0.55], [-0.15, -0.93], [0.4, -0.95], [0.8, -0.66], [1, tilt - 0.08]];
  const LOW: [number, number][] = [[-1, 0.06], [-0.5, 0.6], [0.15, 0.8], [0.65, 0.66], [1, tilt - 0.02]];
  const rnd = h.eyeRound ?? 0, hood = h.hood ?? 0;
  const U = (u: number) => curve1(UP, u) * (1 + 0.22 * rnd), D = (u: number) => curve1(LOW, u) * (1 + 0.2 * rnd);
  const closedK = 0.72;
  const close = smoothstep((lid - 0.5) / 0.5);
  const up = (u: number) => {
    const a = U(u), b = D(u);
    return lerp(a, lerp(a, b, closedK), lid);
  };
  const low = (u: number) => {
    const a = U(u), b = D(u);
    return lerp(b, lerp(a, b, closedK), close);
  };
  const ex = side * h.eyeX;
  const at = (u: number, v: number, lift = 0) => P.face(ex + side * u * h.eyeW, h.eyeY + v * h.eyeH, lift);
  const us = range(-1, 1, 18);
  const opening = us.map((u) => at(u, up(u))).concat(us.slice(1, -1).reverse().map((u) => at(u, low(u))));
  // The lash line runs on past the outer corner and flicks down a little.
  const tail = up(1);
  const lash = range(-0.9, 1, 14).map((u) => at(u, up(u))).concat([at(1.12, tail + 0.12), at(1.2, tail + 0.3)]);
  const lowerLash = range(0.05, 0.98, 8).map((u) => at(u, low(u) + 0.04));
  const crease = range(-0.35, 0.85 + hood * 0.15, 8).map((u) => at(u, U(u) - 0.36 * (1 - 0.6 * hood) + lid * 0.14 * (1 - hood)));
  const lidShade = range(-1, 1, 12).map((u) => at(u, up(u)))
    .concat(range(-1, 1, 12).reverse().map((u) => at(u, up(u) + 0.38 * (1 - Math.abs(u) * 0.3))));
  const ri = h.iris * h.eyeH;
  const icx = ex + f.lookX * h.eyeW * 0.42, icy = h.eyeY + h.eyeH * (0.06 + f.lookY * 0.32);
  const ring = (r: number, dy = 0) => range(0, Math.PI * 2, 28).slice(0, -1)
    .map((a) => P.face(icx + Math.cos(a) * r * 0.92, icy + dy + Math.sin(a) * r));
  const iris = ring(ri);
  const pupil = ring(ri * 0.46, -ri * 0.04);
  const c = P.face(icx, icy), cx = P.face(icx + ri, icy), cy = P.face(icx, icy + ri);
  const irisR: V2 = [Math.abs(cx[0] - c[0]), Math.abs(cy[1] - c[1])];
  const bag = range(-0.35, 0.95, 8).map((u) => at(u, D(u) + 0.42 + 0.05 * u));
  const under = range(-0.15, 0.9, 8).map((u) => at(u, D(u) + 0.66 + 0.08 * u));
  const t0 = U(1);
  const crow: V2[][] = [
    [at(1.24, t0 - 0.12), at(1.4, t0 - 0.3), at(1.56, t0 - 0.42)],
    [at(1.27, t0 + 0.18), at(1.45, t0 + 0.2), at(1.64, t0 + 0.24)],
    [at(1.22, t0 + 0.48), at(1.38, t0 + 0.64), at(1.52, t0 + 0.82)],
  ];
  const flicks: V2[][] = [0.62, 0.84, 1].map((u, i) => [at(u, up(u)), at(u + 0.1 + i * 0.04, up(u) - 0.3 + i * 0.04)]);
  const openAmt = 1 - lid;
  return {opening, lash, lowerLash, crease, lidShade, iris, pupil, irisC: c, irisR, bag, under, crow, flicks, open: openAmt,
    facing: P.facing(ex, h.eyeY)};
};

/** Brow spine from the inner to the outer end. Neutral sits level and soft: the inner end never dips by default.
 *  Three handles move it: the inner end (up, down, and in toward the nose), the middle and the outer end (up, down);
 *  every brow slider is a mix of those. Each side has its own raise. */
export const brow = (h: HeadShape, P: Projector, f: Face, side: -1 | 1): V2[] => {
  const ex = side * h.eyeX;
  const len = h.browLen ?? 1, archK = h.browArch ?? 1;
  const r = f.browRaise + (side > 0 ? f.browRaiseL ?? 0 : f.browRaiseR ?? 0), up = Math.max(0, r);
  const w = f.browWorry, a = f.browAnger, q = f.browSqueeze ?? 0, pk = f.browPeak ?? 0;
  // Handle moves (face units, + = down). A big raise also arches the middle, as surprise does.
  const inner = -0.09 * r - 0.13 * w + 0.13 * a + 0.03 * q;
  const mid = -0.09 * r - 0.07 * up - 0.03 * w + 0.01 * a - 0.06 * pk;
  const outer = -0.08 * r + 0.03 * w - 0.04 * a;
  const pull = 0.05 * clamp(a + q);
  const u0 = -0.95, u1 = -0.95 + 2.05 * len;
  return range(u0, u1, 12).map((u) => {
    const t = (u - u0) / (u1 - u0), bi = (1 - t) * (1 - t), bm = 2 * t * (1 - t), bo = t * t;
    const arch = (-0.03 * (1 - Math.pow((u - 0.2) / 1.2, 2))) * archK + 0.018 * u;
    const y = h.browY + arch + inner * bi + mid * bm + outer * bo;
    return P.face(ex + side * (u * h.eyeW * 1.1 - pull * bi), y, 0.03);
  });
};

/** The crease between frowning brows: two short lines over the nose. */
export const browCrease = (h: HeadShape, P: Projector) =>
  ([-1, 1] as const).map((sd) => [P.face(sd * 0.05, h.browY - 0.01, 0.03), P.face(sd * 0.035, h.browY + 0.1, 0.03)]);

/** Nose: the tip hook (always) and the bridge line, which shows as the head turns. */
export const nose = (h: HeadShape, P: Projector) => {
  const t = Math.sin(P.view.yaw);
  const far = Math.sign(t), near = -far * clamp(Math.abs(t) * 4);
  const L = h.noseLen, k = h.noseSize ?? 1;
  const tip = P.face(far * 0.004, h.noseY, L);
  const hook = [tip, P.face(near * 0.02 * k, h.noseY + 0.04 * k, L * 0.55), P.face(near * 0.055 * k, h.noseY + 0.045 * k, L * 0.15)];
  const bridge = [P.face(far * 0.012, h.noseY - 0.2, L * 0.4), P.face(far * 0.01, h.noseY - 0.08, L * 0.78), tip];
  const shade = [P.face(near * 0.012, h.noseY - 0.16, L * 0.4), tip, P.face(near * 0.06, h.noseY + 0.035, L * 0.1)];
  return {hook, bridge, bridgeAmt: clamp(Math.abs(t) * 2.2), shade, shadeAmt: clamp(Math.abs(t) * 3)};
};

export const mouth = (h: HeadShape, P: Projector, f: Face) => {
  // Rounding narrows the mouth and makes its opening an O (taller in the middle for its width).
  const rd = clamp(f.round ?? 0), mw = h.mouthW * f.mouthW * (1 - 0.45 * rd);
  const sm = f.smile * (1 - rd), op = clamp(f.open);
  const line = (u: number) => h.mouthY - sm * 0.075 * u * u + sm * 0.02;
  const us = range(-1, 1, 14);
  const pt = (u: number, y: number) => P.face(u * mw, y, 0.01);
  const lip = us.map((u) => pt(u, line(u) - op * 0.045 * (1 - u * u) * (1 - 0.6 * clamp(sm))));
  const lower = us.map((u) => pt(u, line(u) + op * 0.2 * Math.pow(1 - u * u, 0.7 - 0.25 * rd) * (1 + 0.2 * clamp(sm))));
  const inside = lip.concat(lower.slice(1, -1).reverse());
  const tongue = range(-0.6, 0.6, 8).map((u) => pt(u, line(u) + op * 0.2 * Math.pow(1 - u * u, 0.7) * 0.5))
    .concat(range(-0.6, 0.6, 8).reverse().map((u) => pt(u, line(u) + op * 0.21 * Math.pow(1 - u * u, 0.7) * 1.1)));
  const teeth = us.map((u) => pt(u, line(u) - op * 0.02 * (1 - u * u)))
    .concat(us.slice().reverse().map((u) => pt(u, line(u) + op * 0.035 * (1 - u * u))));
  // Talking: a band of upper teeth under the top lip (clipped to the opening).
  const upper = us.map((u) => pt(u, line(u) - 0.06 * (1 - u * u)))
    .concat(us.slice().reverse().map((u) => pt(u, line(u) + Math.min(op * 0.12, 0.04) * (1 - u * u))));
  const under = range(-0.28, 0.28, 4).map((u) => pt(u, line(0) + 0.075 + op * 0.19));
  return {line: lip, inside, tongue, teeth, upper, under, open: op};
};

/** A soft oval on the face surface, e.g. blush. */
export const oval = (P: Projector, x: number, y: number, rx: number, ry: number): V2[] =>
  range(0, Math.PI * 2, 24).slice(0, -1).map((a) => P.face(x + Math.cos(a) * rx, y + Math.sin(a) * ry));

/** Short diagonal hatch strokes for blush. */
export const hatches = (P: Projector, x: number, y: number, side: -1 | 1): V2[][] =>
  [-1, 0, 1].map((i) => [P.face(x + i * 0.045 + side * 0.012, y - 0.022), P.face(x + i * 0.045 - side * 0.012, y + 0.022)]);

// ---------- Character marks: age lines and freckles ----------

/** Nasolabial fold: from beside the nose wing down and out to beyond the mouth corner. */
export const smileFold = (h: HeadShape, P: Projector, side: -1 | 1): V2[] => {
  const mw = h.mouthW;
  // It stays outside the mouth corner and stops level with it, so it never reads as a second mouth line.
  return [
    P.face(side * 0.11, h.noseY + 0.01), P.face(side * (mw + 0.06), h.noseY + 0.08),
    P.face(side * (mw + 0.1), h.mouthY - 0.05), P.face(side * (mw + 0.1), h.mouthY + 0.01),
  ];
};

/** Two soft forehead lines (usually under the fringe; they show when the hair is pulled back). */
export const foreheadLines = (h: HeadShape, P: Projector): V2[][] =>
  [0, 1].map((i) => range(-0.26 + i * 0.05, 0.26 - i * 0.05, 8)
    .map((x) => P.face(x, h.browY - 0.17 - i * 0.07 - 0.03 * (1 - (x / 0.26) ** 2))));

/** The small crease between the lower lip and the chin. */
export const chinCrease = (h: HeadShape, P: Projector): V2[] =>
  range(-0.06, 0.06, 6).map((x) => P.face(x, h.mouthY + 0.12 - 0.02 * (1 - (x / 0.06) ** 2)));

/**
 * Beard on the face surface. `area` (one outline per side): sideburns down from the hair in front of the ear, along the jaw to the chin,
 * the cheek line running from the sideburn down to beside the mouth, and a moustache under the nose; it closes well
 * below the chin (the clip to the skin trims it). `dense`: moustache and chin, where stubble grows thicker. `lips`:
 * the hole the lips show through.
 */
export const beardArea = (h: HeadShape, P: Projector): {area: V2[][]; dense: V2[][]; lips: V2[]} => {
  const mw = h.mouthW, top = h.noseY + 0.075, m = h.mouthY;
  // Cheek line: high by the ear, sloping down to beside the mouth.
  // The sideburn and the back of the jaw sit just in front of the ear, off the face surface, so they are placed in
  // head space; on a side turned away they fall back to face-surface points (which slide to the silhouette).
  const seen = (side: -1 | 1) => smoothstep((P.rot([side, 0, -0.1])[2] + 0.1) / 0.3);
  const blend = (side: -1 | 1, head: V2[], face: V2[]) => {
    const k = seen(side);
    return head.map((p, i): V2 => [lerp(face[i][0], p[0], k), lerp(face[i][1], p[1], k)]);
  };
  // The top runs up under the side hair, so the sideburn grows out of the hair instead of stopping short of it. A
  // man's cut (`temple`) brings the hair down only as a narrow sideburn: the beard starts just under its tip.
  // Without sideburns (`sideburn` 0) it starts at the corner of the jaw, below the ear, apart from the hair.
  const t = h.temple ?? 0, sb = h.sideburn ?? 1, burnTop = lerp(h.earY + 0.12, lerp(h.earY - 0.65, (h.hairSide ?? 0.1) - 0.14, t), sb);
  const burn = (side: -1 | 1) => blend(side,
    [P.p3([side * 0.92, burnTop, lerp(0.06, 0.04, t)]), P.p3([side * 0.9, lerp(h.earY + 0.2, h.earY - 0.1, sb), lerp(0.2, 0.1, t)]), P.p3([side * 0.88, lerp(h.earY + 0.28, h.earY + 0.15, sb), lerp(0.27, 0.22, t)])],
    [P.face(side * 0.95, h.earY - 0.2), P.face(side * 0.95, h.earY - 0.05), P.face(side * 0.93, h.earY + 0.1)]);
  const half = (side: -1 | 1): V2[] => [
    ...burn(side), P.face(side * 0.84, h.noseY - 0.03),
    P.face(side * 0.6, h.noseY + 0.08), P.face(side * (mw + 0.12), m - 0.06), P.face(side * (mw + 0.04), top + 0.02),
    P.face(side * 0.05, top),
  ];
  // Several rows down the jaw: past the face edge the surface points are slid onto the outline, so the edge follows
  // the jaw's curve instead of cutting across the cheek.
  const jawY = [h.earY - 0.12, h.earY + 0.15, h.noseY + 0.2, h.mouthY, h.chinY - 0.1];
  const jaw = (side: -1 | 1) => blend(side,
    [P.p3([side * 0.93, burnTop, 0.02]), P.p3([side * 0.93, h.earY + 0.2, -0.03]), P.p3([side * 0.88, h.earY + 0.5, -0.12]),
      P.p3([side * 0.8, h.chinY + 0.2, -0.25]), P.p3([side * 0.7, h.chinY + 0.4, -0.3])],
    jawY.map((y) => P.face(side * 1.2, y)));
  const below = (side: -1 | 1) => [1, 0.5, 0].map((x) => P.face(side * x * 0.95, h.chinY + 0.5));
  // Moustache: under the nose, along the upper lip, down past the corners.
  const moustache = [
    P.face(-0.04, top - 0.005), P.face(-mw * 0.75, top + 0.02), P.face(-(mw + 0.045), m - 0.035), P.face(-(mw + 0.05), m + 0.03),
    P.face(-(mw + 0.01), m + 0.005), P.face(-mw * 0.7, m - 0.03), P.face(0, m - 0.04), P.face(mw * 0.7, m - 0.03),
    P.face(mw + 0.01, m + 0.005), P.face(mw + 0.05, m + 0.03), P.face(mw + 0.045, m - 0.035), P.face(mw * 0.75, top + 0.02),
    P.face(0.04, top - 0.005),
  ];
  // Chin: from the mouth corners round the chin (closing below it), with a small patch under the lower lip.
  const chin = [
    P.face(-(mw + 0.04), m + 0.03), P.face(-(mw + 0.12), m + 0.12), P.face(-0.34, h.chinY - 0.1), P.face(-0.3, h.chinY + 0.3),
    P.face(0.3, h.chinY + 0.3), P.face(0.34, h.chinY - 0.1), P.face(mw + 0.12, m + 0.12), P.face(mw + 0.04, m + 0.03),
    P.face(mw * 0.7, m + 0.07), P.face(0.035, m + 0.08), P.face(0.03, m + 0.13), P.face(-0.03, m + 0.13), P.face(-0.035, m + 0.08),
    P.face(-mw * 0.7, m + 0.07),
  ];
  return {
    // One simple outline per side (a single outline crosses itself where the far cheek folds behind the face).
    area: ([-1, 1] as const).map((sd) => [P.face(0, top), ...half(sd).reverse(), ...jaw(sd), ...below(sd)]),
    dense: [moustache, chin],
    lips: oval(P, 0, m + 0.008, mw * 0.85, 0.026),
  };
};

/** Fixed freckle dots across the nose bridge and upper cheeks: [centre, radius in cranium radii]. */
const FRECKLES: [number, number, number][] = [
  [-0.1, 0.48, 0.011], [-0.04, 0.45, 0.009], [0.03, 0.46, 0.01], [0.09, 0.49, 0.011], [-0.2, 0.5, 0.012],
  [0.19, 0.51, 0.011], [-0.27, 0.46, 0.01], [0.26, 0.45, 0.01], [-0.15, 0.55, 0.009], [0.14, 0.56, 0.01],
  [-0.32, 0.52, 0.009], [0.31, 0.53, 0.009], [-0.23, 0.58, 0.008], [0.23, 0.59, 0.008],
];
export const freckleDots = (h: HeadShape, P: Projector): {at: V2; r: number}[] =>
  FRECKLES.map(([x, y, r]) => ({at: P.face(x, h.noseY - 0.62 + y), r: r * P.s}));
