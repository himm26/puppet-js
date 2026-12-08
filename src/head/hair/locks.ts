// Hair geometry: the cap over the cranium and hairline, locks (short arcs and long falling locks), the shine band,
// comb lines and the nape. Styles (hair/styles.ts) are data for these; a new way to draw hair (braids, curls)
// gets its own file next to this one.

import {HeadShape, Clump} from '../../types';
import {V2, V3, unrotate3, lerp, clamp, deg, norm3, add3, mul3, sub3, cross3, curve1, smoothstep} from '../../math';
import {Projector} from '../shape';

/** Head-space direction for azimuth / elevation in degrees. */
export const sph = (az: number, el: number): V3 => [
  Math.cos(deg(el)) * Math.sin(deg(az)),
  -Math.sin(deg(el)),
  Math.cos(deg(el)) * Math.cos(deg(az)),
];

/** Hairline height (y on the hair sphere) for an azimuth in degrees. */
export const hairlineY = (h: HeadShape, az: number) => {
  const a = Math.abs(((az + 540) % 360) - 180);
  const f = h.hairFront, b = h.hairBack, k = h.hairArch ?? 0, t = h.temple ?? 0;
  // No sideburn: in front of the ear the hair stays at the temple's height.
  const side = lerp(lerp(f + 0.2 + k * 0.16, f + 0.3 + k * 0.16, t), h.hairSide ?? 0.1, h.sideburn ?? 1);
  // A man's temple: still high at 78 degrees, then the sideburn drops in front of the ear.
  const temple: [number, number][] = t ? [[78, lerp(lerp(f + 0.2 + k * 0.16, side, 0.85), f + 0.3 + k * 0.16, t)]] : [];
  return curve1(
    [[0, f], [35, f + 0.04 + k * 0.1], [62, f + 0.2 + k * 0.16 - 0.06 * t], ...temple, [lerp(80, 87, t), side], [95, h.earY - h.earSize * 0.7],
      // Behind the ear the hair comes down to about the lobe, so the skull never shows there.
      [112, h.earY - h.earSize * 0.15], [130, h.earY + h.earSize * 0.25], [150, lerp(h.earY + h.earSize * 0.25, b, 0.6)], [180, b]],
    a,
  );
};

export const inCap = (h: HeadShape, p: V3) => {
  const az = (Math.atan2(p[0], p[2]) * 180) / Math.PI;
  return p[1] < hairlineY(h, az);
};

/**
 * The visible hair cap in screen px: the hair sphere's disc minus the part below the hairline.
 * Built from the visible run of the hairline loop, closed along the disc edge over the top.
 */
export const hairCap = (h: HeadShape, P: Projector): V2[] => {
  const R = h.puff;
  const loop: V3[] = [];
  const M = 144;
  for (let i = 0; i < M; i++) {
    const az = -180 + (i / M) * 360;
    const y = hairlineY(h, az);
    const r = Math.sqrt(Math.max(0, R * R - y * y));
    loop.push([r * Math.sin(deg(az)), y, r * Math.cos(deg(az))]);
  }
  const v = loop.map(P.rot);
  const vis = v.map((q) => q[2] > 0);
  const circle = (a0: number, a1: number): V2[] => {
    const out: V2[] = [];
    const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / deg(3)));
    for (let i = 0; i <= n; i++) {
      const a = lerp(a0, a1, i / n);
      out.push([Math.cos(a) * R * P.s, Math.sin(a) * R * P.s]);
    }
    return out;
  };
  // Find the longest visible run (cyclic).
  let start = -1, bestLen = 0;
  for (let i = 0; i < M; i++) {
    if (!vis[i] || vis[(i - 1 + M) % M]) continue;
    let n = 0;
    while (n < M && vis[(i + n) % M]) n++;
    if (n > bestLen) [bestLen, start] = [n, i];
  }
  const capTest = (a: number) => {
    const p = unrotate3([Math.cos(a) * R, Math.sin(a) * R, 0], P.view.yaw, P.view.pitch);
    return inCap(h, p);
  };
  if (start < 0) return bestLen >= M || capTest(-Math.PI / 2) ? circle(0, Math.PI * 2) : [];
  const cross = (i: number, j: number): V2 => {
    const t = v[j][2] / (v[j][2] - v[i][2]);
    const q = add3(mul3(v[j], 1 - t), mul3(v[i], t));
    const l = Math.hypot(q[0], q[1]) || 1;
    return [(q[0] / l) * R * P.s, (q[1] / l) * R * P.s];
  };
  const run: V2[] = [cross(start, (start - 1 + M) % M)];
  for (let n = 0; n < bestLen; n++) {
    const q = v[(start + n) % M];
    run.push([q[0] * P.s, q[1] * P.s]);
  }
  const last = (start + bestLen - 1) % M;
  run.push(cross(last, (last + 1) % M));
  const a0 = Math.atan2(run[run.length - 1][1], run[run.length - 1][0]);
  let a1 = Math.atan2(run[0][1], run[0][0]);
  // Two ways round the disc edge back to the start; take the one that passes through the cap.
  let ccw = a1;
  while (ccw <= a0) ccw += Math.PI * 2;
  let cw = a1;
  while (cw >= a0) cw -= Math.PI * 2;
  a1 = capTest((a0 + ccw) / 2) ? ccw : cw;
  return run.concat(circle(a0, a1).slice(1, -1));
};

/** Every cap point on the hair sphere, for the back hair mass (drawn behind the head and neck). */
export const hairBackPoints = (h: HeadShape, P: Projector): V2[] => {
  const pts: V2[] = [];
  for (let az = -180; az < 180; az += 10) {
    const yh = hairlineY(h, az);
    for (let el = -80; el <= 90; el += 7) {
      const n = mul3(sph(az, el), h.puff);
      if (n[1] > yh) continue;
      pts.push(P.p3(n));
    }
    const r = Math.sqrt(Math.max(0, h.puff * h.puff - yh * yh));
    pts.push(P.p3([r * Math.sin(deg(az)), yh, r * Math.cos(deg(az))]));
  }
  return pts;
};

export type LockShape = {
  /** Left edge root to tip, then right edge tip to root, screen px. */
  left: V2[];
  right: V2[];
  /** How much the lock faces the viewer, -1..1 (front copies fade in above 0). */
  depth: number;
};

/**
 * How loose hair hangs. `down` is the direction of gravity in the head's frame, radians (0 = the head's own down; pass
 * minus the head roll so long hair hangs straight). `sway` is a px offset of the free ends (lag, wind), default none.
 */
export type Hang = {down?: number; sway?: V2; anchors?: Anchors};

/** Body points in head-local px (scene points rotated into the head frame), so hanging hair can rest on them. */
export type Anchors = {shoulderL: V2; shoulderR: V2; chest: V2};

/** One hair lock: a leaf that follows the hair sphere along a great circle, lifting away by `lift`. */
export const lock = (h: HeadShape, P: Projector, c: Clump, solid = false, hang: Hang = {}): LockShape => {
  if (c.fall) return fallLock(h, P, c, hang);
  const n0 = sph(c.az, c.el);
  let d = sub3([0, 1, 0], mul3(n0, n0[1]));
  if (Math.hypot(...d) < 0.05) d = [0, 0, 1];
  d = norm3(d);
  const side0 = cross3(n0, d);
  const sw = deg(c.sweep ?? 0);
  const dir = norm3(add3(mul3(d, Math.cos(sw)), mul3(side0, Math.sin(sw))));
  // Looking down, the front locks shorten and lift off the face so the eyes and brows stay readable.
  // Same when the head turns far (runs, walks): the fringe must not swallow the near eye in near-profile.
  const turn = smoothstep((Math.abs(P.view.yaw) - deg(45)) / deg(40));
  const front = clamp(Math.cos(deg(c.az)) * 1.5) * clamp((c.el - 20) / 20);
  const down = clamp(P.view.pitch / deg(30)) * front;
  // Past 30 degrees (slumped over a phone) they keep shortening and lifting, up to about 50.
  const deep = clamp((P.view.pitch - deg(30)) / deg(20)) * front;
  const len = c.len * (1 - 0.32 * Math.max(down, turn * front) - 0.2 * deep);
  const lift = (c.lift ?? 0.15) + 0.2 * down + 0.15 * deep, curl = c.curl ?? 0;
  const N = 10;
  const left: V2[] = [], right: V2[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const th = t * len / h.puff;
    const n = norm3(add3(mul3(n0, Math.cos(th)), mul3(dir, Math.sin(th))));
    const tan = norm3(add3(mul3(n0, -Math.sin(th)), mul3(dir, Math.cos(th))));
    const sd = cross3(n, tan);
    const r = h.puff * 0.97 + lift * len * t * t * 0.9;
    const spine = add3(mul3(n, r), mul3(sd, curl * len * 0.35 * t * t));
    // Leaf width: full at the root, a slight belly, a sharp tip.
    const hw = (c.w / 2) * Math.pow(1 - t, 1.15) * (1 + 0.55 * Math.sin(Math.PI * t));
    const lean = curl * 0.25;
    left.push(P.p3(add3(spine, mul3(sd, hw * (1 + lean)))));
    right.push(P.p3(add3(spine, mul3(sd, -hw * (1 - lean)))));
  }
  // Locks have volume: seen edge-on they keep a minimum screen width instead of collapsing to a stick.
  // Only for the back copies, which show where locks poke out of the silhouette.
  for (let i = 0; solid && i <= N; i++) {
    const t = i / N, a = left[i], b = right[i];
    const want = (c.w / 2) * Math.pow(1 - t, 1.15) * (1 + 0.55 * Math.sin(Math.PI * t)) * P.s * 0.6;
    const m: V2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const half = Math.hypot(a[0] - m[0], a[1] - m[1]);
    if (half >= want) continue;
    const prev = i > 0 ? [(left[i - 1][0] + right[i - 1][0]) / 2, (left[i - 1][1] + right[i - 1][1]) / 2] : m;
    const next = i < N ? [(left[i + 1][0] + right[i + 1][0]) / 2, (left[i + 1][1] + right[i + 1][1]) / 2] : m;
    let tx = next[0] - prev[0], ty = next[1] - prev[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    // Keep the side the lock already had, so it never flips.
    const sgn = (a[0] - m[0]) * ty - (a[1] - m[1]) * tx >= 0 ? 1 : -1;
    left[i] = [m[0] + ty * want * sgn, m[1] - tx * want * sgn];
    right[i] = [m[0] - ty * want * sgn, m[1] + tx * want * sgn];
  }
  const mid = norm3(add3(n0, mul3(dir, 0.3 * len)));
  return {left, right: right.reverse(), depth: P.rot(mid)[2]};
};

/**
 * The hair shine: a broken highlight band of soft-ended slivers along an arc around a fixed highlight direction in
 * view space (it is a reflection, so it stays put while the head turns). Screen px, one polygon per sliver.
 */
export const shineBand = (h: HeadShape, P: Projector, radius = 36, width = 7): V2[][] => {
  const H = norm3([-0.12, -0.3, 0.95]);
  const e1: V3 = [1, 0, 0];
  const e2 = norm3(cross3(H, e1));
  const R = h.puff * 1.002 * P.s;
  const at = (t: number, r: number): V2 => {
    const q = add3(mul3(H, Math.cos(deg(r))), mul3(add3(mul3(e1, Math.cos(deg(t))), mul3(e2, Math.sin(deg(t)))), Math.sin(deg(r))));
    return [q[0] * R, q[1] * R];
  };
  // [start, end, width scale] in degrees around the arc; -90 is the top.
  const parts: [number, number, number][] = [[-146, -116, 0.7], [-110, -74, 1], [-67, -46, 0.6]];
  return parts.map(([t0, t1, k]) => {
    const top: V2[] = [], bot: V2[] = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16, t = lerp(t0, t1, u);
      const w = width * k * Math.pow(Math.sin(Math.PI * u), 0.8);
      top.push(at(t, radius + w * 0.35));
      bot.push(at(t, radius - w * 0.65));
    }
    return top.concat(bot.reverse());
  });
};

/**
 * A long lock: an arc over the head (as for a short lock, at full width), then a fall with gravity in screen space.
 * The fall bends from the arc's direction into `down`, spreads away from the face by `flare` and carries `sway`
 * at its free end, so motion can drive it later.
 */
const fallLock = (h: HeadShape, P: Projector, c: Clump, hang: Hang): LockShape => {
  const n0 = sph(c.az, c.el);
  let d = sub3([0, 1, 0], mul3(n0, n0[1]));
  if (Math.hypot(...d) < 0.05) d = [0, 0, 1];
  d = norm3(d);
  const sw = deg(c.sweep ?? 0);
  const dir = norm3(add3(mul3(d, Math.cos(sw)), mul3(cross3(n0, d), Math.sin(sw))));
  const A = 8, F = 16, lift = c.lift ?? 0.1;
  const spine: V2[] = [], half: number[] = [];
  let nEnd = n0;
  for (let i = 0; i <= A; i++) {
    const t = i / A, th = (t * c.len) / h.puff;
    const n = norm3(add3(mul3(n0, Math.cos(th)), mul3(dir, Math.sin(th))));
    const tan = norm3(add3(mul3(n0, -Math.sin(th)), mul3(dir, Math.cos(th))));
    const sd = cross3(n, tan);
    const p = mul3(n, h.puff * 0.98 + lift * c.len * t * t * 0.6);
    const q = P.p3(p), a = P.p3(add3(p, mul3(sd, c.w / 2)));
    spine.push(q);
    // Over the head the lock lies on the hair sphere, so its screen width is just its projection.
    half.push(Math.hypot(a[0] - q[0], a[1] - q[1]) * (0.15 + 0.85 * smoothstep(t / 0.8)));
    nEnd = n;
  }
  const g: V2 = [Math.sin(hang.down ?? 0), Math.cos(hang.down ?? 0)];
  const sway = hang.sway ?? [0, 0];
  const e = spine[A], pv = spine[A - 1];
  let tx = e[0] - pv[0], ty = e[1] - pv[1];
  const tl = Math.hypot(tx, ty);
  if (tl < 1e-6) [tx, ty] = g;
  else [tx, ty] = [tx / tl, ty / tl];
  // Spread sideways along the head's own left-right axis (none in profile, where that axis points at the viewer).
  const ax = P.rot([1, 0, 0]);
  const spread = n0[0] * (c.flare ?? 0.25) * P.s;
  // The body the hair falls onto: the anchors, or a stand-in neck and shoulders under the head.
  const cy = Math.cos(P.view.yaw);
  const an: Anchors = hang.anchors ?? {
    shoulderL: [cy * 1.15 * P.s, 1.9 * P.s], shoulderR: [-cy * 1.15 * P.s, 1.9 * P.s], chest: [Math.sin(P.view.yaw) * 0.3 * P.s, 2.1 * P.s],
  };
  const mid = (an.shoulderL[0] + an.shoulderR[0]) / 2, span = Math.abs(an.shoulderL[0] - an.shoulderR[0]) / 2;
  const top = Math.min(an.shoulderL[1], an.shoulderR[1]);
  const step = (c.fall! * P.s) / F;
  let px = e[0], py = e[1];
  for (let j = 1; j <= F; j++) {
    const u = j / F, k = smoothstep(u / 0.35);
    let dx = lerp(tx, g[0], k), dy = lerp(ty, g[1], k);
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl;
    dy /= dl;
    px += dx * step;
    py += dy * step;
    const o = spread * smoothstep(u / 0.6);
    let x = px + ax[0] * o + sway[0] * u * u;
    const y = py + ax[1] * o + sway[1] * u * u;
    if (c.drape === 'front') {
      // Over a shoulder: the lock lies on it and slides toward the chest instead of passing through.
      const sh = n0[0] > 0 ? an.shoulderL : an.shoulderR;
      const k2 = smoothstep((y - sh[1] + 0.15 * P.s) / (0.45 * P.s));
      x = lerp(x, lerp(sh[0], an.chest[0], 0.3), k2 * 0.6);
    } else {
      // Down the back: below the neck the hair keeps within the body's width, so in profile it falls along the
      // neck and upper back instead of standing off behind them.
      const r = span + 0.42 * P.s, k2 = smoothstep((y - (top - 0.55 * P.s)) / (0.5 * P.s));
      x = lerp(x, clamp(x, mid - r, mid + r), k2);
    }
    spine.push([x, y]);
    // Hanging free the lock is seen side-on whatever the view: full width, blended in from the arc's end; thin tips.
    const taper = u > 0.55 ? Math.pow(Math.max(0, 1 - (u - 0.55) / 0.45), 1.3) : 1;
    half.push(lerp(half[A], (c.w / 2) * P.s * (1.05 - 0.2 * u), smoothstep(u / 0.3)) * taper);
  }
  const left: V2[] = [], right: V2[] = [];
  for (let i = 0; i < spine.length; i++) {
    const a = spine[Math.max(0, i - 1)], b = spine[Math.min(spine.length - 1, i + 1)];
    let nx = b[1] - a[1], ny = -(b[0] - a[0]);
    const nl = Math.hypot(nx, ny) || 1;
    nx /= nl;
    ny /= nl;
    const w = half[i];
    left.push([spine[i][0] + nx * w, spine[i][1] + ny * w]);
    right.push([spine[i][0] - nx * w, spine[i][1] - ny * w]);
  }
  return {left, right: right.reverse(), depth: P.rot(norm3(add3(n0, nEnd)))[2]};
};

/**
 * Combed strands for pulled-back hair: arcs on the hair sphere from the front hairline to the tie (or the crown),
 * cut to their visible runs. Screen px.
 */
export const combLines = (h: HeadShape, P: Projector, azs = [-60, -38, -18, 0, 18, 38, 60, -95, 95], to?: {az: number; el: number}): V2[][] => {
  const t = to ?? h.tie ?? {az: 180, el: 70};
  const end = norm3(sph(t.az, t.el));
  const out: V2[][] = [];
  for (const az of azs) {
    const y = hairlineY(h, az);
    const el = (Math.asin(clamp(-y / h.puff, -1, 1)) * 180) / Math.PI + 3;
    const a = sph(az, el);
    const ang = Math.acos(clamp(a[0] * end[0] + a[1] * end[1] + a[2] * end[2], -1, 1));
    let run: V2[] = [];
    for (let i = 0; i <= 20; i++) {
      const u = i / 20, k = Math.sin(ang) || 1;
      // Great-circle interpolation (slerp) from the hairline to the tie.
      const q = add3(mul3(a, Math.sin((1 - u) * ang) / k), mul3(end, Math.sin(u * ang) / k));
      const p = mul3(norm3(q), h.puff * 1.003);
      if (P.rot(p)[2] > 0.02 && u < (to ? 1 : 0.92)) run.push(P.p3(p));
      else if (run.length) { if (run.length > 2) out.push(run); run = []; }
    }
    if (run.length > 2) out.push(run);
  }
  return out;
};

/**
 * Hair below the hair sphere at the back: the lower skull down to the nape, behind the ears, on the side facing the
 * viewer. Screen px points for a hull; only needed once the head turns away (in front views it is behind the skin).
 */
/** `grow` 0..1 brings the mass down from the hairline (so it can appear smoothly without fading). */
export const napePoints = (h: HeadShape, P: Projector, grow = 1, nape = h.hairBack + 0.18): V2[] => {
  const pts: V2[] = [];
  for (let az = 118; az <= 242; az += 6) {
    // Just behind the ear the hair stops near the hairline; it comes lowest at the centre of the nape.
    const y0 = hairlineY(h, az);
    const y1 = lerp(y0 - 0.1, lerp(y0 + 0.06, nape, smoothstep((Math.abs(180 - az) < 75 ? 75 - Math.abs(180 - az) : 0) / 55)), grow);
    for (let y = y0 - 0.12; y <= y1 + 1e-6; y += 0.04) {
      const k = clamp(1 - (y / (h.puff * 1.2)) ** 2);
      const r = h.puff * Math.sqrt(k) * (1 - 0.12 * smoothstep((y - 0.5) / 0.4));
      const p: V3 = [r * Math.sin(deg(az)), y, r * Math.cos(deg(az))];
      if (P.rot(p)[2] > -0.05) pts.push(P.p3(p));
    }
  }
  return pts;
};
