// Shared by the garments: the default outfit, surface lines (seams, hems), and rings for bends.

import {V2, V3, add3, norm3, sub3, dot3, clamp} from '../../math';
import {Outfit} from '../../types';
import {Ctx, Ring, tubeRing, ringFront, visibleRuns} from '../geom';

export const defaultOutfit: Outfit = {
  hoodieLoose: 0.06, hem: 0.22, hood: 1, sleeveLoose: 0.04, cuff: 0.1,
  trouserLoose: 0.03, flare: 0.02, shoeW: 0.12, shoeH: 0.22, sole: 0.06,
};

/** A surface line (seam, fold, hem) in scene px; `w` is a fraction of the line width. */
export type Detail = {pts: V2[]; w: number; color?: string; closed?: boolean; fill?: string; op?: number;
  /** Taper to points at both ends, or only at the start (a line that grows out of a form). */ taper?: boolean | 'start'};

const bisector = (a: V3, b: V3) => norm3(add3(a, b));
/** Ring at a bend: perpendicular to the bisector, widened in the bend plane so the tube keeps its thickness. */
export const bendRing = (c: V3, d1: V3, d2: V3, r: number, cap = 1.25): Ring => {
  const t = bisector(d1, d2);
  const half = Math.acos(clamp(dot3(d1, d2), -1, 1)) / 2;
  const inPlane = sub3(d1, d2);
  const k = Math.min(cap, 1 / Math.max(0.2, Math.cos(half)));
  return tubeRing(c, t, r * k, r, dot3(inPlane, inPlane) > 1e-6 ? inPlane : [0, 0, 1]);
};

export const front = (ctx: Ctx, r: Ring, w: number, from = 0, to = 1): Detail[] => {
  const f = ringFront(ctx, r, from, to, 18);
  return visibleRuns(f.pts, f.vis).map((pts) => ({pts, w, taper: true}));
};
