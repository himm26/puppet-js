// Draws one part: an ink outline behind a flat fill (so overlapping pieces merge into one form), then the
// shadow, rim and glow layers and the detail lines, all clipped to the fill.

import React from 'react';
import {V2, openSpline, closedSpline} from '../math';
import {Light} from '../scene/light';
import {Shape} from './geom';
import {Detail} from './clothes/shared';
import {mix, multiply} from './color';

/** A stroke as a filled shape that is full width in the middle and tapers to points at both ends. */
const taperPath = (pts: V2[], w: number, startOnly = false): string => {
  // Catmull-Rom through the points, then offset each side by the width profile.
  const P: V2[] = [];
  const n = pts.length, at = (i: number) => pts[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let k = 0; k < 6; k++) {
      const t = k / 6, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      P.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  P.push(pts[n - 1]);
  const L: V2[] = [], R: V2[] = [];
  P.forEach((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    const u = i / (P.length - 1);
    const h = (w / 2) * (startOnly ? Math.pow(Math.min(1, u / 0.35), 0.6) : Math.pow(Math.sin(Math.PI * u), 0.6)) + w * 0.06;
    L.push([p[0] - (dy / d) * h, p[1] + (dx / d) * h]);
    R.push([p[0] + (dy / d) * h, p[1] - (dx / d) * h]);
  });
  const r = (p: V2) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
  return 'M' + [...L, ...R.reverse()].map(r).join('L') + 'Z';
};

export type PaintCtx = {uid: string; line: string; light?: Light; glowIds: string[]; accent: string; inside: string; inner: string};

export const Part: React.FC<{
  id: string;
  shapes: Shape[];
  color: string;
  /** Built-in cel shadow colour (always drawn); defaults to a darker self-multiply of `color`. */
  bake?: string;
  lw: number;
  pc: PaintCtx;
  details?: Detail[];
  /** Ink drawn over the part (filled line shapes) instead of an outline round it (cloth from a mesh: its contours). */
  lines?: string;
  /** Skin: a glow lights it (fills its shadow, then a soft-light tint and a little screen) instead of multiplying it toward grey. */
  skin?: boolean;
  children?: React.ReactNode;
}> = ({id, shapes, color, bake, lw, pc, details, lines, skin, children}) => {
  const fills = shapes.map((s) => s.fill).filter(Boolean);
  if (!fills.length) return null;
  const cid = `${pc.uid}-${id}`;
  const L = pc.light;
  const shade = L ? multiply(color, L.shade, L.strength) : color;
  const bakeC = bake ?? multiply(color, color, 0.45);
  const fillOf = (f?: string) => (f === 'lit' ? mix(color, '#ffffff', 0.13) : f === 'shade' ? bakeC : f === 'inside' ? pc.inside : f === 'inner' ? pc.inner : f ?? 'none');
  const nearGlow = L?.glows?.map((g, i) => ({g, i})) ?? [];
  return (
    <g>
      <defs>
        <clipPath id={cid}>
          {fills.map((d, i) => <path key={i} d={d} />)}
        </clipPath>
        {skin ? nearGlow.map(({g, i}) => (
          <radialGradient key={'f' + i} id={`${cid}-fill${i}`} cx={g.at[0]} cy={g.at[1]} r={g.radius} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={color} stopOpacity={Math.min(1, (g.strength ?? 0.8) * 1.25)} />
            <stop offset="0.5" stopColor={color} stopOpacity={Math.min(1, (g.strength ?? 0.8) * 1.25) * 0.6} />
            <stop offset="1" stopColor={color} stopOpacity={0} />
          </radialGradient>
        )) : null}
      </defs>
      {/* Cloth from a mesh spreads its own colour a hair past its edge, so no light seam shows where pieces meet. */}
      {fills.map((d, i) => (lines !== undefined
        ? <path key={i} d={d} fill={color} stroke={color} strokeWidth={lw * 0.5} strokeLinejoin="round" />
        : <path key={i} d={d} fill={pc.line} stroke={pc.line} strokeWidth={lw * 2} strokeLinejoin="round" />))}
      <g clipPath={`url(#${cid})`}>
        {shapes.map((s, i) => <path key={i} d={s.fill} fill={color} />)}
        {shapes.map((s, i) => (s.bake ? <path key={'b' + i} d={s.bake} fill={bakeC} /> : null))}
        {L ? shapes.map((s, i) => (s.shade ? <path key={'s' + i} d={s.shade} fill={shade} /> : null)) : null}
        {L ? shapes.map((s, i) => (s.rim ? <path key={'r' + i} d={s.rim} fill={L.color} opacity={L.rim ?? 0.5} /> : null)) : null}
        {/* Skin near a glow is lit by it: the glow fills in the shadow before it tints. */}
        {skin ? nearGlow.map(({g, i}) => <circle key={'f' + i} cx={g.at[0]} cy={g.at[1]} r={g.radius} fill={`url(#${cid}-fill${i})`} />) : null}
        {nearGlow.map(({g, i}) => (
          <circle key={'g' + i} cx={g.at[0]} cy={g.at[1]} r={g.radius} fill={`url(#${pc.glowIds[i]})`} opacity={skin ? 0.2 : 0.6} style={{mixBlendMode: skin ? 'soft-light' : 'multiply'}} />
        ))}
        {nearGlow.map(({g, i}) => (
          <circle key={'h' + i} cx={g.at[0]} cy={g.at[1]} r={g.radius} fill={`url(#${pc.glowIds[i]})`} opacity={skin ? 0.1 : 0.3} style={{mixBlendMode: skin ? 'screen' : 'soft-light'}} />
        ))}
        {details?.map((d, i) =>
          d.pts.length < 2 ? null : d.taper ? (
            <path key={'d' + i} d={taperPath(d.pts, lw * d.w, d.taper === 'start')} fill={d.color === 'accent' ? pc.accent : d.color ?? pc.line} opacity={d.op ?? 1} />
          ) : (
            <path
              key={'d' + i}
              d={d.closed ? closedSpline(d.pts) : openSpline(d.pts)}
              fill={fillOf(d.fill)}
              stroke={d.color === 'accent' ? pc.accent : d.color ?? pc.line}
              strokeWidth={lw * d.w}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={d.op ?? 1}
            />
          ),
        )}
        {children}
      </g>
      {lines ? <path d={lines} fill={pc.line} /> : null}
    </g>
  );
};
