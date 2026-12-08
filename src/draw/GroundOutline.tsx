// The outlines of the scene's ground, for the Debug view and the contact sheet (the library draws no ground otherwise).
// Flat scene: the side-on profile of the heights along X, drawn at the feet's level. With a camera: the edges between
// patches of different height, projected, each as a line at the upper and at the lower height with posts between.

import React from 'react';
import type {Solved} from '../body/skeleton';
import type {Ground} from '../scene/ground';
import {project} from '../scene/camera';

const CELL = 0.05; // metres: the grid the camera view is read on (shape edges on multiples of it come out exact)

/** The side-on profile of a flat scene's ground over x0..x1 (px): [x, height] points, steps as vertical pairs. */
export const profile = (g: Ground, x0: number, x1: number, step: number): [number, number][] => {
  const cuts = g.edges([x0, 0], [x1, 0]).map((e) => e.x), xs = [x0, ...cuts, x1], out: [number, number][] = [];
  const eps = 1e-6;
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i] + (i ? eps : 0), b = xs[i + 1] - (i + 2 < xs.length ? eps : 0), n = Math.max(1, Math.ceil((b - a) / step));
    for (let k = 0; k <= n; k++) { const x = a + ((b - a) * k) / n; out.push([x, g.heightAt(x)]); }
  }
  return out;
};

export type Seg3 = [number, number, number, number, number, number];

/**
 * The edges of a camera scene's ground over x0..x1, z0..z1 (metres) as segments [x, y, z, x, y, z], read on a grid.
 * Where two neighbouring cells differ in height there is an edge at the upper height, one at the lower, and a post at
 * each end of the run.
 */
export const edges3 = (g: Ground, x0: number, x1: number, z0: number, z1: number): Seg3[] => {
  const ni = Math.ceil((x1 - x0) / CELL), nj = Math.ceil((z1 - z0) / CELL), gx = Math.floor(x0 / CELL), gz = Math.floor(z0 / CELL);
  const H: number[][] = [];
  for (let i = 0; i < ni; i++) { H.push([]); for (let j = 0; j < nj; j++) H[i].push(g.heightAt((gx + i + 0.5) * CELL, (gz + j + 0.5) * CELL)); }
  const out: Seg3[] = [];
  const same = (a: number, b: number) => Math.abs(a - b) < 1e-6;
  for (const axis of ['x', 'z'] as const) {
    const nA = axis === 'x' ? ni - 1 : nj - 1, nB = axis === 'x' ? nj : ni;
    for (let a = 0; a < nA; a++) {
      let run: {b0: number; lo: number; hi: number} | undefined;
      const flush = (b1: number) => {
        if (!run) return;
        const c = (axis === 'x' ? gx + a + 1 : gz + a + 1) * CELL;
        const p = (b: number): [number, number] => (axis === 'x' ? [c, (gz + b) * CELL] : [(gx + b) * CELL, c]);
        const s = p(run.b0), e = p(b1);
        for (const h of [run.lo, run.hi]) out.push([s[0], h, s[1], e[0], h, e[1]]);
        for (const q of [s, e]) out.push([q[0], run.lo, q[1], q[0], run.hi, q[1]]);
        run = undefined;
      };
      for (let b = 0; b < nB; b++) {
        const h1 = axis === 'x' ? H[a][b] : H[b][a], h2 = axis === 'x' ? H[a + 1][b] : H[b][a + 1];
        if (same(h1, h2)) { flush(b); continue; }
        const lo = Math.min(h1, h2), hi = Math.max(h1, h2);
        if (run && same(run.lo, lo) && same(run.hi, hi)) continue;
        flush(b);
        run = {b0: b, lo, hi};
      }
      flush(nB);
    }
  }
  return out;
};

/** The ground outline of a solved frame (nothing with no scene ground). `span`: half-width drawn around him, px (flat) or metres (camera). */
export const GroundOutline: React.FC<{rig: Solved; color?: string; span?: number}> = ({rig, color = '#0f766e', span}) => {
  const g = rig.place.ground, cam = rig.place.cam;
  if (!g || g.empty) return null;
  const hip = rig.toWorld(rig.j.hip), x = hip[0], z = hip[2], S = rig.place.scale;
  let d: string;
  if (!cam) {
    const half = span ?? 6 * S;
    d = profile(g, x - half, x + half, S / 30).map(([px, h], i) => `${i ? 'L' : 'M'}${px.toFixed(2)} ${(rig.place.y - h).toFixed(2)}`).join('');
  } else {
    const half = span ?? 3;
    d = edges3(g, x - half, x + half, Math.max(0.5, z - half), z + half)
      .map(([ax, ay, az, bx, by, bz]) => { const a = project(cam.stage, [ax, ay, az]), b = project(cam.stage, [bx, by, bz]); return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}`; }).join('');
  }
  if (!d) return null;
  return <path d={d} fill="none" stroke={color} strokeWidth={S * 0.015} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />;
};
