// The head, drawn around (0, 0) = the cranium centre. The parent places it and applies the roll.
// Geometry comes from shape.ts (the 3D form) and features.ts (the face); this file only paints it:
// flat cel colours, inked lines, then the scene light (shadow, glows, rim) on top.

import React, {useId} from 'react';
import {Skin} from '../types';
import {Face} from './expressions';
import {Light} from '../scene/light';
import {hairCap, hairBackPoints, lock, shineBand, combLines, napePoints, sph, LockShape, Hang, Anchors} from './hair/locks';
import {projector, faceOutline, ear, smoothHull, craniumPath, terminator} from './shape';
import {eye, brow, browCrease, nose, mouth, oval, hatches, smileFold, foreheadLines, chinCrease, freckleDots, beardArea, EyeShape} from './features';
import {mix} from '../draw/color';
import {V2, V3, norm3, closedSpline, openSpline, poly, ribbon, smoothstep, clamp, lerp, hash} from '../math';

/** Beard grain: short hairs scattered over one tile (x, y in 0..1, angle in degrees), so no grid shows. */
const HAIRS = Array.from({length: 60}, (_, i) => [hash(i, 1), hash(i, 2), 70 + hash(i, 3) * 40] as const);

export type HeadProps = {
  skin: Skin;
  /** Radians. yaw + = turned to screen right, pitch + = looking down. */
  view: {yaw: number; pitch: number};
  face: Face;
  /** In the head's own (un-rolled) frame; glow positions are px against the cranium centre. */
  light?: Light;
  /** Cranium radius in px. */
  s: number;
  /**
   * 'hang' = hair falling below the jaw onto the back (Clump.fall); 'back' = the back hair mass and a bun behind;
   * 'front' = the head; 'drape' = long locks over the shoulders (Clump.drape 'front'). See HeadLayer for the order.
   */
  layer?: HeadLayer;
  /** How long hair hangs: gravity direction in the head's frame (pass -roll) and a px sway of the free ends. */
  hang?: Hang;
  /** Shoulder and chest-top points in head-local px; long hair over the shoulders rests on them. Optional. */
  anchors?: Anchors;
};

/**
 * Draw order for a body (chest toward the viewer):
 *   'hang'  (hair falling down the back)  behind the torso, before 'back';
 *   'back'  (back hair mass, a bun behind) behind the neck and torso;
 *   ... torso, collar, neck ...
 *   'front' (the head);
 *   'drape' (long locks falling in front of the shoulders) after 'front', before the near arm.
 * Back toward the viewer: 'hang' moves in front of the torso. 'all' = all four in that order.
 */
export type HeadLayer = 'hang' | 'back' | 'front' | 'drape' | 'all';

const lockPath = (l: LockShape) => openSpline(l.left, 0.8) + openSpline(l.right, 0.8).replace('M', 'L') + 'Z';

const GREY = '#c9c4cc';
const deg95 = (95 * Math.PI) / 180;

export const Head: React.FC<HeadProps> = ({skin, view, face: given, light, s, layer = 'all', hang: hang0, anchors}) => {
  const id = 'h' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const h = skin.head;
  const lw = (skin.line * s) / 100;
  // Far away (a small head on screen) the face is drawn simpler, the way a small figure is drawn: solid dark eyes with
  // one highlight, and eye, brow and mouth lines that keep a minimum width instead of thinning to nothing.
  const far = smoothstep((26 - s) / 14), fw = Math.max(lw, 0.6 * far);
  const P = projector(h, view, s);
  const hang: Hang = {...hang0, anchors: anchors ?? hang0?.anchors};
  const url = (n: string) => `url(#${id}${n})`;
  // Grey hair mixes the hair colours toward the palette's grey.
  const g = h.grey ?? 0, grey = skin.palette.hairGrey ?? GREY;
  const pal = g > 0 ? {
    ...skin.palette, hair: mix(skin.palette.hair, grey, g), hairShade: mix(skin.palette.hairShade, mix(grey, '#6f6a78', 0.55), g),
    hairShine: mix(skin.palette.hairShine, grey, g * 0.5),
  } : skin.palette;
  // The character's resting expression rides on every face.
  const r = h.rest;
  const face = r ? {
    ...given, smile: given.smile + (r.smile ?? 0), browRaise: given.browRaise + (r.browRaise ?? 0),
    browWorry: given.browWorry + (r.browWorry ?? 0), lidL: clamp(given.lidL + (r.lid ?? 0)), lidR: clamp(given.lidR + (r.lid ?? 0)),
  } : given;
  const lockFill = (c: {grey?: number}, base: string) => (c.grey ? mix(base, grey, c.grey * 0.3) : base);

  const locks = h.clumps.filter((c) => !c.fall && !h.bald)
    .map((c) => ({c, l: lock(h, P, c, false, hang)})).sort((a, b) => a.l.depth - b.l.depth);
  /** A line along a lock, `u` of the way across from its left edge, without `a` points at the root and `b` at the tip. */
  const across = (l: LockShape, u: number, a: number, b: number) => l.left.slice(a, l.left.length - b).map((p, j): V2 => {
    const q = l.right[l.right.length - 1 - (j + a)];
    return [lerp(p[0], q[0], u), lerp(p[1], q[1], u)];
  });
  const front = locks.map(({c, l}) => ({c, l, d: lockPath(l), k: smoothstep((l.depth + 0.02) / 0.22)})).filter((f) => f.k > 0.01);

  // Bun and tie: where they sit and whether they face the viewer.
  const knot = (az: number, el: number, out: number) => {
    const p = sph(az, el).map((v) => v * out) as V3;
    return {at: P.p3(p), z: P.rot(p)[2]};
  };
  const bun = !h.bald && h.bun && {...knot(h.bun.az, h.bun.el, h.puff + h.bun.r * 0.55), r: h.bun.r * s};
  const tie = !h.bald && h.tie && knot(h.tie.az, h.tie.el, h.puff + 0.04);
  const bunEl = () => bun && (
    <g>
      <circle cx={bun.at[0]} cy={bun.at[1]} r={bun.r} fill={pal.hair} stroke={pal.line} strokeWidth={lw * 2.4} />
      <circle cx={bun.at[0]} cy={bun.at[1]} r={bun.r} fill={pal.hair} />
      <path d={`M${bun.at[0] - bun.r * 0.6} ${bun.at[1] - bun.r * 0.1}a${bun.r * 0.62} ${bun.r * 0.5} 0 0 1 ${bun.r * 1.1} ${-bun.r * 0.2}`}
        fill="none" stroke={pal.line} strokeWidth={lw * 0.5} strokeLinecap="round" />
      <path d={`M${bun.at[0] - bun.r * 0.4} ${bun.at[1] + bun.r * 0.45}a${bun.r * 0.7} ${bun.r * 0.5} 0 0 0 ${bun.r * 0.95} ${-bun.r * 0.35}`}
        fill="none" stroke={pal.line} strokeWidth={lw * 0.45} strokeLinecap="round" />
      <circle cx={bun.at[0]} cy={bun.at[1] + bun.r * 0.25} r={bun.r} fill={pal.hairShade} opacity={0.35}
        clipPath={url('bun')} />
    </g>
  );
  const tieEl = () => tie && (
    <ellipse cx={tie.at[0]} cy={tie.at[1]} rx={s * 0.07} ry={s * 0.05} fill={pal.tie ?? pal.line} stroke={pal.line} strokeWidth={lw * 0.8} />
  );

  // Long locks: every one has a solid copy in 'hang'; the ones draped over the shoulders also fade in on 'drape'.
  const falls = h.clumps.filter((c) => c.fall && !h.bald).map((c) => ({c, l: lock(h, P, c, true, hang)}));
  const drapes = falls.filter((x) => x.c.drape === 'front').map((x) => ({...x, k: smoothstep((x.l.depth + 0.05) / 0.25)}))
    .filter((x) => x.k > 0.01).sort((a, b) => a.l.depth - b.l.depth);
  const fallEl = (x: {c: {grey?: number}; l: LockShape}, fill: string, i: number, k = 1, outline = true, ow = 2.4) => {
    const L = x.l.left, R = [...x.l.right].reverse();
    // Inner strands: lines part-way across the lock, from below the head to near the tip.
    const strand = (f: number, a: number, b: number) => L.slice(a, L.length - b).map((p, j): V2 => {
      const q = R[j + a];
      return [lerp(p[0], q[0], f), lerp(p[1], q[1], f)];
    });
    return (
      <g key={i} opacity={k}>
        {outline && <path d={lockPath(x.l)} fill="none" stroke={pal.line} strokeWidth={lw * ow} strokeLinejoin="round" />}
        {/* Each lock darkens what lies under it, so overlapping locks separate without extra lines. */}
        <path d={lockPath(x.l)} fill={pal.hairShade} opacity={0.55} transform={`translate(${s * 0.03} ${s * 0.035})`} />
        <path d={lockPath(x.l)} fill={lockFill(x.c, fill)} />
        <path d={ribbon(L.slice(7), (t) => lw * 0.45 * smoothstep(t / 0.3) * (1 - t))} fill={pal.line} opacity={0.7} />
        <path d={ribbon(R.slice(9), (t) => lw * 0.4 * smoothstep(t / 0.3) * (1 - t))} fill={pal.line} opacity={0.6} />
        <path d={ribbon(strand(0.35, 10, 3), (t) => lw * 0.35 * Math.sin(Math.PI * t))} fill={pal.hairShade} opacity={0.9} />
        <path d={ribbon(strand(0.68, 13, 5), (t) => lw * 0.3 * Math.sin(Math.PI * t))} fill={pal.line} opacity={0.45} />
        <path d={ribbon(strand(0.5, 6, 9), (t) => lw * 0.5 * Math.sin(Math.PI * t))} fill={pal.hairShine} opacity={0.35} />
      </g>
    );
  };
  // The hanging mass: one outline round all long locks and a dark curtain between them, then the locks.
  const curtain = () => {
    // Without the tips: the ends hang free as separate locks instead of being joined by a straight dark edge.
    const n = (x: {l: LockShape}) => Math.round(x.l.left.length * 0.72);
    const pts = falls.flatMap((x) => x.l.left.slice(0, n(x)).concat(x.l.right.slice(-n(x)))).concat(hairBackPoints(h, P));
    return closedSpline(smoothHull(pts, 72), 0.9);
  };
  const hangHair = () => falls.length > 0 && (
    <g>
      <g fill="none" stroke={pal.line} strokeWidth={lw * 2.4} strokeLinejoin="round">
        <path d={curtain()} />
        {falls.map((x, i) => <path key={i} d={lockPath(x.l)} />)}
      </g>
      <path d={curtain()} fill={pal.hairShade} />
      {falls.map((x, i) => fallEl(x, mix(pal.hair, pal.hairShade, [0.3, 0.15, 0.4][i % 3]), i, 1, false))}
      {tie && tie.z <= 0 && tieEl()}
    </g>
  );
  // Drapes start under the hair cap: clipped to outside it, they come out from beneath its edge without a seam.
  const drapeHair = () => drapes.length > 0 && (
    <g>
      <clipPath id={`${id}nocap`}>
        <path clipRule="evenodd" d={`M${-s * 9} ${-s * 9}H${s * 9}V${s * 9}H${-s * 9}Z ${poly(hairCap(h, P))}`} />
      </clipPath>
      <g clipPath={url('nocap')}>{drapes.map((x, i) => fallEl(x, pal.hair, i, x.k, true, 2))}</g>
    </g>
  );
  const backHair = () => {
    if (h.bald) return null;
    const mass = closedSpline(smoothHull(hairBackPoints(h, P), 72), 0.9);
    const short = h.clumps.filter((c) => !c.fall).map((c) => ({c, l: lock(h, P, c, true, hang)}));
    return (
      <g>
        {bun && <clipPath id={`${id}bun`}><circle cx={bun.at[0]} cy={bun.at[1]} r={bun.r} /></clipPath>}
        {bun && bun.z <= 0 && bunEl()}
        <g fill="none" stroke={pal.line} strokeWidth={lw * 2.4} strokeLinejoin="round">
          <path d={mass} />
          {short.map((x, i) => <path key={i} d={lockPath(x.l)} />)}
        </g>
        <path d={mass} fill={pal.hairShade} />
        {short.map((x, i) => <path key={i} d={lockPath(x.l)} fill={lockFill(x.c, pal.hairShade)} />)}
      </g>
    );
  };
  if (layer === 'hang') return <g>{hangHair()}</g>;
  if (layer === 'back') return backHair();
  if (layer === 'drape') return <g>{drapeHair()}</g>;

  // ---- Shapes ----
  const facePath = closedSpline(faceOutline(P), 0.7);
  const cap = h.bald ? 'M0 0Z' : poly(hairCap(h, P));
  const softLine = (h.combed ?? 0) > 0 || (h.temple ?? 0) > 0;
  const ears = ([-1, 1] as const).map((side) => ear(h, P, side));
  const eyes = ([-1, 1] as const).map((side) => eye(h, P, face, side));
  const brows = ([-1, 1] as const).map((side) => brow(h, P, face, side));
  const N = nose(h, P);
  const M = mouth(h, P, face);

  const skinShapes = (
    <>
      <path d={craniumPath(s)} />
      <path d={facePath} />
    </>
  );
  const hairShapes = (min = 0.5) => (
    <>
      <path d={cap} />
      {front.filter((f) => f.k >= min).map((f, i) => <path key={i} d={f.d} />)}
    </>
  );

  const earEl = (e: ReturnType<typeof ear>, i: number, opacity: number) => (
    <g key={i} opacity={opacity}>
      <path d={closedSpline(e.outline, 0.8)} fill={pal.skin} stroke={pal.line} strokeWidth={lw * 0.9} strokeLinejoin="round" />
      <path d={closedSpline(e.bowl, 0.8)} fill={pal.skinShade} opacity={0.7} />
      <path d={openSpline(e.fold)} fill="none" stroke={pal.line} strokeWidth={lw * 0.45} strokeLinecap="round" />
    </g>
  );

  const eyeEl = (E: EyeShape, i: number) => {
    const side = i ? 1 : -1;
    const fade = side === near ? vis(h.eyeX + h.eyeW * 0.9, h.eyeY) : smoothstep((E.facing + 0.15) / 0.3);
    if (fade <= 0.01) return null;
    const [cx, cy] = E.irisC, [rx, ry] = E.irisR;
    const lk = h.lash ?? 1, lo = h.lowerLash ?? 1;
    const lashW = (t: number) => fw * lerp(0.35, 1.75, smoothstep(t / 0.72)) * (1 - smoothstep((t - 0.8) / 0.2)) * lk + fw * 0.05;
    return (
      <g key={i} opacity={fade}>
        <clipPath id={`${id}eye${i}`}><path d={poly(E.opening)} /></clipPath>
        <path d={closedSpline(E.opening, 0.6)} fill={pal.white} />
        <g clipPath={url(`eye${i}`)}>
          <path d={closedSpline(E.iris)} fill={url('iris')} stroke={pal.irisTop} strokeWidth={lw * 0.35} />
          <path d={closedSpline(E.pupil)} fill={pal.pupil} opacity={0.9} />
          {far > 0.01 && <path d={poly(E.opening)} fill={pal.pupil} opacity={far * 0.85} />}
          <ellipse cx={cx} cy={cy + ry * 0.55} rx={rx * 0.62} ry={ry * 0.28} fill={pal.irisBottom} opacity={0.55} />
          <path d={poly(E.lidShade)} fill={pal.line} opacity={0.2} />
          <ellipse cx={cx - rx * 0.32} cy={cy - ry * 0.36} rx={Math.max(rx * 0.3, 0.55 * far)} ry={Math.max(ry * 0.24, 0.55 * far)} fill="#fff" />
          <circle cx={cx + rx * 0.38} cy={cy + ry * 0.3} r={Math.min(rx, ry) * 0.12} fill="#fff" opacity={0.9 * (1 - far)} />
        </g>
        <path d={ribbon(E.lash, lashW)} fill={pal.line} />
        {lk > 1.05 && E.flicks.map((f, j) => (
          <path key={j} d={ribbon(f, (t) => lw * 0.9 * clamp((lk - 1) * 2) * (1 - t))} fill={pal.line} />
        ))}
        {E.open > 0.15 && (
          <path d={ribbon(E.lowerLash, (t) => fw * 0.5 * lo * Math.sin(Math.PI * clamp(t * 0.9 + 0.1)))} fill={pal.line} opacity={0.75 * smoothstep((E.open - 0.15) / 0.3) * (1 - far * 0.5)} />
        )}
        <path d={openSpline(E.crease)} fill="none" stroke={pal.line} strokeWidth={lw * 0.35} strokeLinecap="round" opacity={0.55 * (1 - far)} />
      </g>
    );
  };

  // A brow: a soft, rounded inner end, fullest a quarter of the way in, then a long taper to a sharp tail.
  const browEl = (b: V2[], i: number) => {
    const th = Math.max((h.browThick ?? 0.05) * s, 1.1 * far);
    const w = (t: number) => th * (t < 0.25 ? lerp(0.3, 1, Math.sin((t / 0.25) * Math.PI / 2)) : lerp(1, 0.12, Math.pow((t - 0.25) / 0.75, 1.3)));
    return <path key={i} d={ribbon(b, w)} fill={pal.brow} stroke={pal.brow} strokeWidth={th * 0.25} strokeLinejoin="round" />;
  };

  // Age marks and freckles: thin warm lines and dots, faded where the surface turns away.
  const lips = h.lips ?? 0;
  const mk = h.marks ?? {};
  const markC = mix(pal.skinShade, pal.line, 0.3);
  const line = (pts: V2[], k: number, w = 0.38) => k > 0.01 && (
    <path d={ribbon(pts, (t) => lw * w * Math.pow(Math.sin(Math.PI * t), 0.7))} fill={markC} opacity={clamp(k * 0.85)} />
  );
  const marks = () => (
    <g>
      {eyes.map((E, i) => {
        const v = smoothstep((E.facing + 0.1) / 0.3);
        return (
          <g key={i} opacity={v}>
            {line(E.under, mk.underEye ?? 0)}
            {E.crow.map((c, j) => <g key={j}>{line(c, (mk.crowsFeet ?? 0) * (j === 1 ? 1 : 0.8), 0.32)}</g>)}
          </g>
        );
      })}
      {([-1, 1] as const).map((side, i) => (
        <g key={i} opacity={smoothstep((P.facing(side * (h.mouthW + 0.07), h.noseY + 0.1) + 0.05) / 0.3)}>
          {line(smileFold(h, P, side), mk.smile ?? 0, 0.45)}
        </g>
      ))}
      {foreheadLines(h, P).map((f, i) => <g key={i}>{line(f, (mk.forehead ?? 0) * (i ? 0.7 : 1), 0.35)}</g>)}
      {line(chinCrease(h, P), mk.chin ?? 0, 0.35)}
      {(h.freckles ?? 0) > 0 && freckleDots(h, P).map((d, i) => (
        <circle key={i} cx={d.at[0]} cy={d.at[1]} r={d.r} fill={pal.freckle ?? markC} opacity={(h.freckles ?? 0) * 0.7} />
      ))}
    </g>
  );

  // Nose, mouth and marks go once the face has turned past profile (never through the back of the head).
  // Each feature stays while the bit of face it sits on is still on the visible side: tested at its point on the
  // side nearer the viewer (far-side points sit on the silhouette and say nothing), gone once that turns well away.
  const near = Math.sin(view.yaw) > 0 ? -1 : 1;
  const vis = (x: number, y: number) => smoothstep((P.facing(near * Math.abs(x), y) + 0.6) / 0.25);
  const featureK = Math.max(vis(h.mouthW + 0.03, h.mouthY), vis(0.12, h.noseY));
  const browK = (i: number) => ((i ? 1 : -1) === near ? vis(h.eyeX + h.eyeW * 1.1, h.browY) : vis(0, h.browY));

  // Turned away: long hair covers the skin behind the near ear (the nape), never the face.
  const yawN = Math.atan2(Math.sin(view.yaw), Math.cos(view.yaw)), yawSign = yawN >= 0 ? 1 : -1;
  const turned = smoothstep((Math.abs(yawN) - (72 * Math.PI) / 180) / ((13 * Math.PI) / 180));
  const earX = Math.sin(-yawSign * deg95 + yawN) * s;
  const napeK = smoothstep((Math.abs(yawN) - (58 * Math.PI) / 180) / ((9 * Math.PI) / 180));
  const napePts = napeK > 0.01 && !h.bald ? napePoints(h, P, napeK) : [];
  const napeMass = napePts.length > 2 ? closedSpline(smoothHull(napePts, 48, true), 0.9) : '';

  const L = light;
  const big = s * 4;
  const L3: V3 = L ? norm3([Math.cos((L.dir * Math.PI) / 180), -Math.sin((L.dir * Math.PI) / 180), 0.55]) : [0, 0, 1];
  const toward = L ? ([Math.cos((L.dir * Math.PI) / 180), -Math.sin((L.dir * Math.PI) / 180)] as V2) : ([0, 0] as V2);

  return (
    <g style={{isolation: 'isolate'}}>
      {layer === 'all' && hangHair()}
      {layer === 'all' && backHair()}
      <defs>
        <clipPath id={`${id}skin`}>{skinShapes}</clipPath>
        <clipPath id={`${id}hair`}>{hairShapes()}</clipPath>
        <clipPath id={`${id}all`}>{skinShapes}{hairShapes()}</clipPath>
        {/* The whole outline, back hair included: the rim light is cut from it, so it lands on the edge, not inside. */}
        <g id={`${id}silh`}>{skinShapes}{hairShapes()}{!h.bald && <path d={closedSpline(smoothHull(hairBackPoints(h, P), 72), 0.9)} />}</g>
        <linearGradient id={`${id}iris`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.15" stopColor={pal.irisTop} />
          <stop offset="1" stopColor={pal.irisBottom} />
        </linearGradient>
      </defs>

      {ears.map((e, i) => earEl(e, i, 1))}

      {/* The jaw's shadow on the neck: only near the neck, and the skin drawn next covers the top. */}
      <clipPath id={`${id}neck`}>
        <ellipse cx={-Math.sin(view.yaw) * s * 0.2} cy={(h.chinY - 0.05) * s} rx={s * 0.36} ry={s * 0.42} />
      </clipPath>
      <path d={facePath} transform={`translate(${-Math.sin(view.yaw) * s * 0.06} ${s * 0.16})`} fill={pal.skinShade}
        clipPath={url('neck')} style={{mixBlendMode: 'multiply'}} />

      {/* Skin: outline pass under the fill pass, so the cranium and face read as one shape. */}
      <g fill="none" stroke={pal.line} strokeWidth={lw * 2.4}>{skinShapes}</g>
      <g fill={pal.skin}>{skinShapes}</g>

      <g clipPath={url('skin')}>
        {/* The fringe's cast shadow on the forehead. */}
        <g transform={`translate(${s * 0.02} ${s * 0.075})`} fill={pal.skinShade} opacity={0.6}>
          <path d={cap} />
          {front.map((f, i) => <path key={i} d={f.d} opacity={smoothstep((f.k - 0.5) / 0.5)} />)}
        </g>
        {(h.beard ?? 0) > 0 && (() => {
          // Stubble to a short beard. The colour is the skin darkened toward the beard colour (stubble is skin with
          // hair in it, not a grey layer on top), with fine hair dots over it; thicker on the moustache and chin,
          // lips left clear. The cheek line is soft but definite, so it reads as grooming, not a smudge.
          const B = beardArea(h, P), k = clamp(h.beard ?? 0), c = pal.beard ?? pal.hair;
          // Past about 0.6 the stubble fills in to a full beard: denser and with a crisper edge.
          const full = smoothstep((k - 0.6) / 0.4);
          const tint = mix(pal.skin, c, 0.16 + 0.4 * k + 0.35 * full), dense = mix(pal.skin, c, 0.4 + 0.55 * k);
          // The grain tile follows the head size.
          const t = s * 0.12;
          return (
            <g>
              <filter id={`${id}beard`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={s * 0.018 * (1 - 0.5 * full)} /></filter>
              <filter id={`${id}beardS`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={s * 0.016} /></filter>
              <mask id={`${id}beardM`} maskUnits="userSpaceOnUse" x={-big} y={-big} width={big * 2} height={big * 2}>
                <g fill="#fff" filter={url('beard')}>{B.area.map((a, i) => <path key={i} d={closedSpline(a, 0.6)} />)}</g>
                <path d={closedSpline(B.lips, 0.8)} fill="#000" filter={url('beardS')} />
              </mask>
              <pattern id={`${id}grain`} width={t} height={t} patternUnits="userSpaceOnUse">
                {HAIRS.map(([x, y, a], i) => {
                  const r = (a * Math.PI) / 180, l = t * (0.02 + 0.05 * k);
                  return <line key={i} x1={x * t} y1={y * t} x2={x * t + Math.cos(r) * l} y2={y * t + Math.sin(r) * l} stroke={c} strokeWidth={lw * 0.16} strokeLinecap="round" />;
                })}
              </pattern>
              <g mask={url('beardM')}>
                <rect x={-big} y={-big} width={big * 2} height={big * 2} fill={tint} opacity={0.75 + 0.25 * k} />
                {B.dense.map((d, i) => <path key={i} d={closedSpline(d, 0.5)} fill={dense} filter={url('beardS')} opacity={(i ? 0.35 : 0.55) + 0.35 * k} />)}
                <rect x={-big} y={-big} width={big * 2} height={big * 2} fill={url('grain')} opacity={0.1 + 0.16 * k} />
              </g>
            </g>
          );
        })()}
        <g opacity={featureK}>
        {/* Built-in form shading: eye sockets, under the lower lip. */}
        {([-1, 1] as const).map((side, i) => (
          <path key={i} d={closedSpline(oval(P, side * (h.eyeX - h.eyeW * 0.1), h.eyeY - h.eyeH * 0.75, h.eyeW * 1.05, h.eyeH * 0.6))}
            fill={pal.skinShade} opacity={0.16} />
        ))}
        <path d={closedSpline(oval(P, 0, h.mouthY + 0.07 + M.open * 0.19, h.mouthW * 0.5, 0.022))} fill={pal.skinShade} opacity={0.55} />
        {([-1, 1] as const).map((side, i) => (
          <g key={i}>
            <path d={closedSpline(oval(P, side * (h.eyeX + 0.04), h.eyeY + h.eyeH + 0.15, 0.15, 0.065))} fill={pal.blush} opacity={face.blush * 0.5} />
            {face.blush > 0.25 && hatches(P, side * (h.eyeX + 0.04), h.eyeY + h.eyeH + 0.15, side).map((hh, j) => (
              <path key={j} d={openSpline(hh)} stroke={pal.blush} strokeWidth={lw * 0.35} strokeLinecap="round" opacity={face.blush} />
            ))}
          </g>
        ))}
        {eyes.map((E, i) => face.bags > 0.02 && (
          <g key={i} opacity={face.bags * smoothstep((E.facing + 0.15) / 0.3)}>
            <path d={ribbon(E.bag, (t) => lw * 0.4 * Math.sin(Math.PI * t))} fill={pal.bag ?? pal.skinShade} opacity={0.9} />
          </g>
        ))}
        {marks()}
        <path d={poly(N.shade)} fill={pal.skinShade} opacity={0.55 * N.shadeAmt} />
        <path d={ribbon(N.bridge, (t) => lw * 0.5 * t)} fill={pal.line} opacity={0.8 * N.bridgeAmt} />
        <path d={ribbon(N.hook, (t) => lw * 0.55 * (1 - 0.6 * t))} fill={pal.line} />
        {M.open > 0.02 && (
          <g>
            <clipPath id={`${id}mouth`}><path d={closedSpline(M.inside, 0.7)} /></clipPath>
            <path d={closedSpline(M.inside, 0.7)} fill={pal.mouth} />
            <g clipPath={url('mouth')}>
              <path d={closedSpline(M.tongue, 0.7)} fill={pal.tongue} />
              {face.smile > 0.2 && <path d={poly(M.teeth)} fill={pal.white} opacity={clamp((face.smile - 0.2) * 3)} />}
              {(face.teeth ?? 0) > 0 && <path d={poly(M.upper)} fill={pal.white} opacity={clamp(face.teeth)} />}
            </g>
            <path d={closedSpline(M.inside, 0.7)} fill="none" stroke={pal.line} strokeWidth={lw * 0.45} />
          </g>
        )}
        <path d={ribbon(M.line, (t) => fw * (0.35 + 0.45 * Math.sin(Math.PI * t)))} fill={pal.line} />
        {lips > 0 && (
          <g fill={pal.lip ?? pal.blush}>
            <path d={closedSpline(oval(P, 0, h.mouthY + 0.045 + M.open * 0.19, h.mouthW * 0.62, 0.028))} opacity={lips * 0.55} />
            <path d={closedSpline(oval(P, 0, h.mouthY - 0.016 - M.open * 0.04, h.mouthW * 0.55, 0.014))} opacity={lips * 0.35} />
          </g>
        )}
        <path d={openSpline(M.under)} fill="none" stroke={pal.line} strokeWidth={lw * (0.3 + 0.15 * lips)} strokeLinecap="round" opacity={0.3 + 0.3 * lips} />
        </g>
        {eyes.map(eyeEl)}
      </g>

      {/* Turning away: the hair under the hair sphere, down the back of the skull to the nape, covers the skin
          behind the ear (it lies behind the skin in front views). */}
      {napeMass && (
        <g>
          <path d={napeMass} fill="none" stroke={pal.line} strokeWidth={lw * 2.4} strokeLinejoin="round" />
          <path d={napeMass} fill={pal.hairShade} />
        </g>
      )}
      {ears.map((e, i) => e.vis > 0.02 && earEl(e, i, smoothstep((e.vis - 0.02) / 0.25)))}

      {/* Back views: the long hair covers the nape, so it is drawn again over the skin, under the cap. */}
      {turned > 0.01 && falls.length > 0 && (
        <g opacity={turned}>
          <clipPath id={`${id}behind`}>
            <rect x={yawSign > 0 ? -big : earX} y={-big} width={yawSign > 0 ? earX + big : big - earX} height={big * 2} />
          </clipPath>
          <g clipPath={url('behind')}>{hangHair()}</g>
        </g>
      )}
      {/* Hair: one outline around cap and locks, then fills, then strand lines and the shine band. */}
      {/* Combed-back hair and short men's cuts get a soft hairline: the full ink line only where the cap is the head's
          silhouette. */}
      {softLine && (
        <mask id={`${id}offskin`} maskUnits="userSpaceOnUse" x={-big} y={-big} width={big * 2} height={big * 2}>
          <rect x={-big} y={-big} width={big * 2} height={big * 2} fill="#fff" />
          <g fill="#000">{skinShapes}</g>
        </mask>
      )}
      <g fill="none" stroke={pal.line} strokeWidth={lw * 2.4} strokeLinejoin="round">
        <path d={cap} mask={softLine ? url('offskin') : undefined} />
        {front.map((f, i) => <path key={i} d={f.d} opacity={f.k} />)}
      </g>
      {softLine && <path d={cap} fill="none" stroke={pal.line} strokeWidth={lw * 1.1} strokeLinejoin="round" />}
      <path d={cap} fill={pal.hair} />
      {!h.bald && (h.combed ?? 0) > 0 && combLines(h, P).map((c, i) => (
        <path key={i} d={ribbon(c, (t) => lw * 0.45 * Math.sin(Math.PI * t))} fill={pal.line} opacity={(h.combed ?? 0) * 0.6} />
      ))}
      {/* Grey shows as strands of grey running with the comb, not as a sheen. */}
      {!h.bald && g > 0.05 && (h.combed ?? 0) > 0 && combLines(h, P, [-50, -28, -8, 10, 30, 50, -85, 85]).map((c, i) => (
        <path key={'g' + i} d={ribbon(c, (t) => lw * 0.5 * Math.sin(Math.PI * t))} fill={grey} opacity={clamp(0.35 + g)} />
      ))}
      {front.map((f, i) => (
        <g key={i} opacity={f.k}>
          {/* Each lock shades what lies under it, so overlapping locks separate without extra lines. */}
          <path d={f.d} fill={pal.hairShade} opacity={0.75} clipPath={url('hair')} transform={`translate(${s * 0.03} ${s * 0.045})`} />
          <path d={f.d} fill={lockFill(f.c, pal.hair)} />
          {f.c.grey ? [0.3, 0.55, 0.78].map((u, j) => (
            <path key={'g' + j} d={ribbon(f.l.left.map((p, n): V2 => {
              const q = f.l.right[f.l.right.length - 1 - n];
              return [lerp(p[0], q[0], u), lerp(p[1], q[1], u)];
            }), (t) => lw * 0.55 * Math.sin(Math.PI * t))} fill={grey} opacity={f.c.grey} />
          )) : null}
          {/* Strands along the lock, as on the long locks, so the hair shows which way it grows. */}
          <path d={ribbon(across(f.l, 0.38, 1, 2), (t) => lw * 0.38 * Math.sin(Math.PI * t))} fill={pal.hairShade} opacity={0.85} />
          <path d={ribbon(across(f.l, 0.66, 2, 3), (t) => lw * 0.28 * Math.sin(Math.PI * t))} fill={pal.line} opacity={0.35} />
          <path d={ribbon(across(f.l, 0.52, 2, 4), (t) => lw * 0.55 * Math.sin(Math.PI * t))} fill={pal.hairShine} opacity={0.5} />
          <path d={ribbon(f.l.left.slice(4), (t) => lw * 0.5 * smoothstep(t / 0.4) * (1 - t))} fill={pal.line} />
          <path d={ribbon(f.l.right.slice(0, -4), (t) => lw * 0.4 * smoothstep((1 - t) / 0.4) * t)} fill={pal.line} />
        </g>
      ))}
      {/* Hair shadow tone: the lower part of the hair mass, away from the top. */}
      <path d={`M${-big} ${-big}H${big}V${big}H${-big}Z M${-0.08 * s} ${-0.48 * s} m${-0.86 * s} 0 a${0.86 * s} ${0.86 * s} 0 1 0 ${1.72 * s} 0 a${0.86 * s} ${0.86 * s} 0 1 0 ${-1.72 * s} 0Z`}
        fillRule="evenodd" fill={pal.hairShade} opacity={0.55} clipPath={url('hair')} />

      {!h.bald && h.part !== undefined && combLines(h, P, [h.part], {az: h.part + 180, el: 62}).map((c, i) => (
        <g key={i}>
          <path d={ribbon(c, (t) => lw * 1.1 * Math.pow(1 - t, 0.6) * smoothstep(t / 0.05))} fill={pal.line} opacity={0.8} />
          <path d={ribbon(c, (t) => lw * 0.5 * Math.pow(1 - t, 0.6) * smoothstep(t / 0.05))} fill={mix(pal.skin, pal.hair, 0.3)} />
        </g>
      ))}
      {tie && tie.z > 0 && tieEl()}
      {bun && bun.z > 0 && bunEl()}
      <g clipPath={url('hair')}>
        {!h.bald && shineBand(h, P).map((b, i) => (
          <path key={i} d={closedSpline(b, 0.6)} fill={pal.hairShine} opacity={(h.combed ?? 0) > 0 ? 0.4 : 0.85} />
        ))}
      </g>

      {/* Brows sit over the fringe, the anime way, so expressions always read. */}
      <g clipPath={url('all')}>
        {brows.map((b, i) => <g key={i} opacity={browK(i)}>{browEl(b, i)}</g>)}
        {browCrease(h, P).map((c, i) => <g key={i}>{line(c, clamp(face.browAnger * 0.6 + (face.browSqueeze ?? 0)) * featureK, 0.45)}</g>)}
      </g>

      {L && (
        <g>
          {/* Shadow: a soft terminator across the head, away from the light (no hard mask edges). */}
          <linearGradient id={`${id}shg`} gradientUnits="userSpaceOnUse" x1={toward[0] * s * 0.6} y1={toward[1] * s * 0.6}
            x2={-toward[0] * s * 1.1} y2={-toward[1] * s * 1.1}>
            <stop offset="0" stopColor={L.shade} stopOpacity={0} />
            <stop offset="0.45" stopColor={L.shade} stopOpacity={0} />
            <stop offset="0.8" stopColor={L.shade} stopOpacity={L.strength * 0.6} />
            <stop offset="1" stopColor={L.shade} stopOpacity={L.strength * 0.7} />
          </linearGradient>
          <mask id={`${id}rim`} maskUnits="userSpaceOnUse" x={-big} y={-big} width={big * 2} height={big * 2}>
            <rect x={-big} y={-big} width={big * 2} height={big * 2} fill="#fff" />
            <use href={`#${id}silh`} fill="#000" transform={`translate(${-toward[0] * s * 0.055} ${-toward[1] * s * 0.055})`} />
          </mask>
          {(L.glows ?? []).map((g, i) => (
            <radialGradient key={i} id={`${id}glow${i}`} cx={g.at[0]} cy={g.at[1]} r={g.radius} gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor={g.color} stopOpacity={g.strength ?? 0.8} />
              <stop offset="0.45" stopColor={g.color} stopOpacity={(g.strength ?? 0.8) * 0.55} />
              <stop offset="1" stopColor={g.color} stopOpacity={0} />
            </radialGradient>
          ))}
          <g clipPath={url('all')}>
            <path d={poly(terminator(h, P, L3))} fill={L.shade} opacity={L.strength} clipPath={url('skin')} style={{mixBlendMode: 'multiply'}} />
            <rect x={-big} y={-big} width={big * 2} height={big * 2} fill={url('shg')} clipPath={url('hair')} style={{mixBlendMode: 'multiply'}} />
            {(L.glows ?? []).map((g, i) => (
              // Tint, don't wash: the skin is multiplied by the glow colour; skin and hair get a little of its light (screen).
              <g key={i}>
                <circle cx={g.at[0]} cy={g.at[1]} r={g.radius} fill={url(`glow${i}`)} clipPath={url('skin')} opacity={0.45} style={{mixBlendMode: 'multiply'}} />
                <circle cx={g.at[0]} cy={g.at[1]} r={g.radius} fill={url(`glow${i}`)} opacity={0.1} style={{mixBlendMode: 'screen'}} />
              </g>
            ))}
            {/* Rim: warm light on the skin; on the hair only a soft lift in the hair's own shine colour (a full-strength
                pale edge on dark hair reads as a headband). */}
            <filter id={`${id}rimSoft`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation={s * 0.012} /></filter>
            <rect x={-big} y={-big} width={big * 2} height={big * 2} fill={L.color} opacity={L.rim ?? 0.5} mask={url('rim')} clipPath={url('skin')} />
            <g clipPath={url('hair')}>
              <rect x={-big} y={-big} width={big * 2} height={big * 2} fill={pal.hairShine ?? L.color} opacity={(L.rim ?? 0.5) * 0.45}
                mask={url('rim')} filter={url('rimSoft')} />
            </g>
          </g>
        </g>
      )}
      {layer === 'all' && drapeHair()}
    </g>
  );
};
