// Holding a thing. The thing says what the held part is like (a bar, a slab or a ball, and how thick) and how to hold
// it (where in the hand, which fingers, what the thumb does); the hand closes on it, and the drawing goes where the
// held part sits. A new way of holding is a new grip on the thing, not new code; HandTweak bends any joint by hand.

import React from 'react';
import {checkName, unknownName} from '../motion/names';
import {V2, V3, mix3, add3, sub3, mul3, norm3} from '../math';
import {Solved} from '../body/skeleton';
import {Side, Finger, HandTweak} from '../body/pose';
import type {Pair} from '../motion/env';
import {Shape, BuiltHand, HANDS, KN, LEN, SEG, FINGERS, THUMB, thumbward, palmward, tweak, tipsIn} from './hand';

type Thumb = Shape['thumb'];

/**
 * How a thing is held, in its drawing's units (drawn for a character at scale 100). The thing says what the held part
 * is like; the hand closes on it.
 * - shape: 'bar' (a handle, a neck, a strap, a pen), 'slab' (a phone, a book, a card) or 'ball' (an apple, a knob).
 * - size: how thick it is (a bar's or ball's diameter, a slab's thickness).
 * - at: the held part's centre on the drawing.
 * - axis: the direction (degrees, SVG: 0 = +x, 90 = +y) on the drawing that lies toward the thumb: a bar's length, a
 *   phone's top. Default -90 (up).
 * - from: the side of the drawing (axis up) the hand comes from; the fingers point across to the other. Default 'left'.
 * - in: where in the hand: 'palm' (closed round it: a mug's body, a bottle; a slab against the palm), 'fingers' (hung in
 *   the fingers past the knuckles: a strap, a mug's handle), 'tips' (between thumb and fingertips: a pen). Default 'palm'.
 * - fingers: the fingers that close on it (default all four; in the tips, the index). The others curl in, or with
 *   rest: 'open', stay loose.
 * - thumb: 'around' (round the other side), 'top' (pressed on it), 'along' (along a slab's edge), 'loose' or 'tip'
 *   (meeting the fingertips). Default: by where it is held.
 * - hand: fine control over the hand (HandTweak).
 */
export type Grip = {
  shape: 'bar' | 'slab' | 'ball'; size: number; at: V2; axis?: number; from?: 'left' | 'right';
  in?: 'palm' | 'fingers' | 'tips'; fingers?: Finger[]; rest?: 'curl' | 'open';
  thumb?: 'around' | 'top' | 'along' | 'loose' | 'tip'; hand?: HandTweak;
};

/**
 * A thing that can be held: its drawing and the ways to hold it, by name (the first grip is the default). back: a
 * slab's other side (a phone's back), drawn over the same outline as if seen through the front; shown when the front
 * faces away. A slab's front faces the way the palm does (the palm is on its back).
 */
export type Thing = {draw: React.ReactNode; back?: React.ReactNode; /** Seen from the side (x along the way he faces), for a thing held in both hands when he is seen side-on: front-on it would be edge-on. */ side?: React.ReactNode; grips: Record<string, Grip>; /** How far below the drawing's origin it rests (drawing units, default 0): pickUp and putDown name the surface it lies on, and the origin sits this far above it. */ base?: number; /** Named points on the drawing (same units as a grip's `at`): `tip` on a pen or a key. `with: 'tip'` lands that point on a reach target. */ points?: Record<string, V2>};

const FR = 0.06; // finger radius, hand lengths
const PALM = 0.11; // palm surface below the hand's centre line

/**
 * Finger curls that lay finger i round a bar of radius r centred at c ([along the fingers, out of the back of the
 * hand]): each joint turns just enough for the next bone to touch the bar.
 */
const round = (i: number, c: V2, r: number): [number, number, number] => {
  let p: V2 = [KN[i][0] - 0.03, 0], th = 0;
  const out: number[] = [];
  for (let k = 0; k < 3; k++) {
    const s = LEN[i] * SEG[k];
    let a = 0;
    // The first angle at which the bone's end reaches the bar (bones that miss it stay straight).
    for (; a < 110; a += 2) {
      const t = ((th + a) * Math.PI) / 180, e: V2 = [p[0] + s * Math.cos(t), p[1] - s * Math.sin(t)];
      if (Math.hypot(e[0] - c[0], e[1] - c[1]) <= r + FR) break;
    }
    if (a >= 110) a = 0;
    th += a;
    out.push(a);
    p = [p[0] + s * Math.cos((th * Math.PI) / 180), p[1] - s * Math.sin((th * Math.PI) / 180)];
  }
  return out as [number, number, number];
};

// Fingers not holding: curled in under the holding ones, or loose.
export const CURLED: [number, number, number][] = [[75, 90, 55], [78, 90, 55], [80, 90, 55], [85, 90, 55]];
const LOOSE: [number, number, number][] = [[6, 14, 8], [18, 28, 14], [32, 40, 18], [46, 48, 22]];
// A slab against the palm: the fingers run along its back and hook round the far edge, the last joints bending
// further round a thicker edge (a book) than a phone's.
const EDGE: [number, number, number][] = [[10, 75, 40], [14, 78, 40], [18, 80, 40], [24, 80, 40]];
const edge = (i: number, d: number): [number, number, number] => {
  const k = Math.min(1, Math.max(0, (d - 0.07) / 0.4));
  return [EDGE[i][0], EDGE[i][1] + 15 * k, EDGE[i][2] + 40 * k];
};
// In the tips: the holding fingers bend a little to meet the thumb.
export const TIPS: [number, number, number][] = [[30, 35, 15], [40, 45, 20], [48, 50, 22], [55, 55, 25]];

const THUMBS: Record<NonNullable<Grip['thumb']>, (d: number) => Thumb> = {
  // The thinner the thing, the further round it the thumb bends.
  around: (d) => {
    const b = 40 * Math.max(0, 1 - d / 0.6);
    return {ab: 26, opp: 0.9, bend: [10 + b, 14 + b]};
  },
  top: () => ({ab: 8, opp: 0.55, bend: [4, 10]}),
  along: () => ({ab: 88, opp: 0.05, bend: [0, 0]}),
  loose: () => ({ab: 20, opp: 0.3, bend: [8, 14]}),
  tip: () => ({ab: 40, opp: 0.85, bend: [15, 20]}),
};
// How far the hand turns about its fingers for each thumb: a slab lies flat on the palm.
const TURN: Record<NonNullable<Grip['thumb']>, number> = {around: 85, top: 80, along: 0, loose: 70, tip: 60};

const meets = new Map<string, Thumb>();
/**
 * The thumb whose tip meets the index fingertip from the other side of a part d thick (a pen between them): searched
 * once for each finger shape and size.
 */
export const meetThumb = (sh: Shape, d: number): Thumb => {
  const key = `${sh.curl[0].join()} ${sh.spread[0]} ${d.toFixed(3)}`;
  const hit = meets.get(key);
  if (hit) return hit;
  const {index} = tipsIn(sh);
  // Across the part from the fingertip, toward the thumb's root, a pad's width further.
  const to = add3(index, mul3(norm3(sub3(THUMB.root, index)), d + 0.09));
  let best = sh.thumb, bd = Infinity;
  for (let ab = 0; ab <= 90; ab += 5)
    for (let opp = 0.2; opp <= 1.001; opp += 0.1)
      for (let b = 0; b <= 60; b += 5) {
        const th: Thumb = {ab, opp, bend: [b, b * 1.2]};
        const e = sub3(tipsIn({...sh, thumb: th}).thumb, to), dd = e[0] * e[0] + e[1] * e[1] + e[2] * e[2];
        if (dd < bd) (bd = dd), (best = th);
      }
  meets.set(key, best);
  return best;
};

/**
 * The hand for a grip on a part `d` hand lengths thick: its shape, and where the held part's centre sits (character
 * space, from the built hand).
 */
export const gripHand = (g: Grip, d: number): {shape: Shape; seat: (h: Pick<BuiltHand, 'at' | 'tips'>) => V3; /** The held part's centre in the hand's frame: along the fingers, out of the back of the hand (hand lengths). */ c: V2} => {
  const where = g.in ?? 'palm';
  const thumb = g.thumb ?? (g.shape === 'slab' ? 'along' : where === 'tips' ? 'tip' : where === 'fingers' ? 'loose' : 'around');
  const uses = g.fingers ?? (where === 'tips' ? ['index'] : FINGERS);
  // The held part's centre in the hand's frame: in the palm under the finger roots, or one bone past the knuckles.
  const c: V2 = where === 'fingers' ? [0.5 + LEN[1] * SEG[0], -FR - d / 2] : g.shape === 'slab' ? [0.5, -PALM - d / 2] : [0.38, -PALM - d / 2];
  const curl = FINGERS.map((f, i) => !uses.includes(f) ? (g.rest === 'open' ? LOOSE : CURLED)[i]
    : where === 'tips' ? TIPS[i] : g.shape === 'slab' && where === 'palm' ? edge(i, d) : round(i, c, d / 2));
  let shape = tweak({pro: TURN[thumb], curl, spread: [3, 0, -3, -6], thumb: THUMBS[thumb](d)}, g.hand);
  // A thumb meeting the fingertips goes where they are (unless the grip sets it by hand).
  if (thumb === 'tip' && !g.hand?.thumb) shape = {...shape, thumb: meetThumb(shape, d)};
  const seat = (h: Pick<BuiltHand, 'at' | 'tips'>) => (where === 'tips' ? mix3(h.tips.f0, h.tips.thumb, 0.5) : h.at(c[0], c[1], 0));
  return {shape, seat, c};
};

/**
 * What a hand holds: the thing, the grip to hold it by (default: its first), and how far it is kept upright (0: it
 * turns with the hand, a phone; 1: level, a full cup; Frame.level).
 */
export type Holding = {thing: Thing; by?: string; /** Held in both hands as one placed thing (see Frame.pair): where it is, drawn once. */ pair?: Pair; /** The call that named `by` and its scene frame (from the Frame), so an unknown grip is reported there. */ src?: {call: string; frame: number}; level?: number; /** Changes to the grip for this moment only. */ grip?: Partial<Grip>;
  /** Tilt: degrees the held thing's tip leans forward, the way the character faces, whichever way that is (a pen leaning 45 degrees to the paper). Default 0. */ angle?: number;
  /** Roll about its own axis (the grip's axis), degrees: 0 as drawn, 90 edge-on (a key turning in a lock), 180 its back. Same either way he faces. Default 0. */ turn?: number};

/** What a motion frame's hands hold, ready to draw: `things` are the drawings by the names the script uses. */
export const heldIn = (fr: {held: Partial<Record<Side, string>>; pair?: Pair & {thing: string}; by: Partial<Record<Side, string>>; byCall?: Partial<Record<Side, {call: string; frame: number}>>; level: Record<Side, number>; angle?: Record<Side, number>; turn?: Record<Side, number>}, things: Record<string, Thing>) => {
  const one = (s: Side): Holding | null => {
    const name = fr.held[s];
    if (name === undefined) return null;
    const t = things[name] ?? unknownName('thing', name, Object.keys(things), 'heldIn');
    return {thing: t, by: fr.by[s], src: fr.byCall?.[s], level: fr.level[s], angle: fr.angle?.[s], turn: fr.turn?.[s], ...(fr.pair && fr.pair.thing === name ? {pair: {at: fr.pair.at, tilt: fr.pair.tilt}} : {})};
  };
  return {L: one('L'), R: one('R')};
};

/** The grip in use and its held part's thickness in hand lengths (`hand`: the body's hand length, head units). */
export const gripOf = (h: Holding, hand: number) => {
  const base = h.by ? h.thing.grips[checkName('grip', h.by, Object.keys(h.thing.grips), h.src?.call ?? 'hold', h.src?.frame)] : Object.values(h.thing.grips)[0];
  const g: Grip = h.grip ? {...base, ...h.grip, hand: {...base.hand, ...h.grip.hand}} : base;
  return {g, d: g.size / (hand * 100)};
};

type M6 = [number, number, number, number, number, number];
/** A after B for SVG matrices [a b c d e f]: B first, then A. */
const compose = (A: M6, B: M6): M6 => [
  A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3],
  A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5],
];
const rot = (deg: number): M6 => { const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180); return [c, s, -s, c, 0, 0]; };

/**
 * Where the drawing goes: the held part's centre on the grip's seat, the grip axis toward the thumb and across the
 * hand along the fingers, mirrored when the hand shows its other side (so one drawing fits either hand), sized with
 * the character. A level thing turns upright about the seat instead. z: the seat's scene depth. `angle` tilts it about
 * the seat and `turn` rolls it about the grip's axis (flattening it, and showing its back past 90 degrees).
 * m: the drawing's own units to scene px as an SVG matrix, so a named point on the drawing can be found in the scene.
 */
export const placeHolding = (rig: Solved, side: Side, h: Holding, g: Grip, seat: V3, sh: Shape) => {
  const s = rig.toScene(seat);
  const w = rig.s[`wrist${side}`], e = rig.s[`hand${side}`];
  const t = rig.dirToScene(thumbward(rig.frames[`hand${side}`], side, sh));
  const a = (Math.atan2(e[1] - w[1], e[0] - w[0]) * 180) / Math.PI;
  // The hand's frame has the fingers along +x; the drawing's axis goes to the thumb's side of it. With the thumb at
  // -y that is a turn; at +y, a mirror: written as a turn and a flip across the drawing's own vertical.
  // From the right: the drawing mirrored across its axis (a turn the other way, then a flip of its own x).
  const mx = g.from === 'right';
  const b = (mx ? -1 : 1) * (-90 - (g.axis ?? -90));
  const mxs = mx ? 'scale(-1 1) ' : '';
  const k = rig.place.scale / 100;
  const lv = h.level ?? 0;
  // Tilt is the way he faces: + leans the tip forward, which is clockwise on screen facing left, counter-clockwise facing right.
  const fw = rig.dirToScene([1, 0, 0])[0] / (0.35 * rig.place.scale), ang = -(h.angle ?? 0) * Math.max(-1, Math.min(1, fw)), tiltOn = (h.angle ?? 0) !== 0, roll = h.turn ?? 0, cr = Math.cos((roll * Math.PI) / 180);
  const tilted = tiltOn || roll !== 0;
  // Tilt about the seat, then (in the drawing's own frame) roll about the grip's axis: flat across it by cos(turn).
  const ax = g.axis ?? -90, cc = Math.abs(cr) < 0.04 ? (cr < 0 ? -0.04 : 0.04) : cr;
  const tilt = (lin: M6): {m: M6; transform: string} => {
    const inner = compose(rot(ax), compose([1, 0, 0, cc, 0, 0], compose(rot(-ax), [1, 0, 0, 1, -g.at[0], -g.at[1]])));
    const m = compose([1, 0, 0, 1, s[0], s[1]], compose(rot(ang), compose(lin, inner)));
    return {m, transform: `matrix(${m.join(' ')})`};
  };
  const show = cr >= 0;
  if (g.shape === 'slab' && lv === 0) {
    // A slab lies in the plane of the fingers and the thumb: drawn there, it narrows as it turns, and shows
    // its back when the front faces away.
    const F = rig.frames[`hand${side}`], f = rig.dirToScene(F.f);
    const c = Math.cos((b * Math.PI) / 180), sn = Math.sin((b * Math.PI) / 180);
    // The drawing turned by b (its axis to -y), then x along the fingers and -y toward the thumb; per drawing unit.
    const X = [f[0] / 100, f[1] / 100], Y = [-t[0] / 100, -t[1] / 100];
    const m = [c * X[0] + sn * Y[0], c * X[1] + sn * Y[1], -sn * X[0] + c * Y[0], -sn * X[1] + c * Y[1]];
    if (mx) (m[0] = -m[0]), (m[1] = -m[1]);
    const front = rig.dirToScene(palmward(F, side, sh))[2] > 0;
    const plain: M6 = [m[0], m[1], m[2], m[3], s[0] - (m[0] * g.at[0] + m[2] * g.at[1]), s[1] - (m[1] * g.at[0] + m[3] * g.at[1])];
    const tl = tilted ? tilt([m[0], m[1], m[2], m[3], 0, 0]) : null;
    return {z: s[2], front: front === show, m: tl ? tl.m : plain, transform: tl ? tl.transform : `translate(${s[0]} ${s[1]}) matrix(${m.join(' ')} 0 0) translate(${-g.at[0]} ${-g.at[1]})`};
  }
  const flip = (e[0] - w[0]) * t[1] - (e[1] - w[1]) * t[0] >= 0;
  const psi = flip ? a - b + 180 : a + b;
  const turn = (((psi % 360) + 540) % 360 - 180) * (1 - lv);
  const sx = flip ? -k : k;
  // translate(s) rotate(turn) scale(sx k) [scale(-1 1)] translate(-at), as one matrix.
  const lin = compose(rot(turn), [sx * (mx ? -1 : 1), 0, 0, k, 0, 0]);
  const plain = compose([1, 0, 0, 1, s[0], s[1]], compose(lin, [1, 0, 0, 1, -g.at[0], -g.at[1]]));
  const tl = tilted ? tilt(lin) : null;
  return {z: s[2], front: show, m: tl ? tl.m : plain, transform: tl ? tl.transform : `translate(${s[0]} ${s[1]}) rotate(${turn}) scale(${flip ? -k : k} ${k}) ${mxs}translate(${-g.at[0]} ${-g.at[1]})`};
};

let pinch: HandTweak | undefined;
/**
 * The hand shape of a pinch: the index bent a little, the other fingers curled in, the thumb where its tip meets the
 * index fingertip. As a tweak over a relaxed hand (Hand.shape).
 */
export const pinchHand = (): HandTweak => {
  if (pinch) return pinch;
  const curl = {index: TIPS[0], middle: CURLED[1], ring: CURLED[2], little: CURLED[3]};
  const base = tweak(HANDS.relaxed, {curl});
  const th = meetThumb(base, -0.09);
  return (pinch = {curl, thumb: {ab: th.ab, opp: th.opp, bend: th.bend}});
};

/**
 * Where a thing held in both hands is drawn: its drawing's origin at `pair.at` (character space), its x along his left
 * and up along his up (as seen from in front of him), turned by `tilt` degrees (+ = the right of the drawing goes up).
 * Narrows as he turns, and shows `back` (else the same drawing, mirrored) when he faces away. z: its scene depth.
 */
export const placePair = (rig: Solved, h: Holding) => {
  const {at, tilt} = h.pair!, a = (tilt * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const o = rig.toScene(at), X = rig.dirToScene([0, s, c]), Y = rig.dirToScene([0, -c, s]);
  const F = rig.dirToScene([1, 0, 0]), front = F[2] >= 0;
  // Seen side-on the front drawing is edge-on: a thing with a side drawing shows that instead (x forward; a tilt rolls about it).
  if (h.thing.side && Math.abs(F[0]) > Math.abs(X[0]))
    return {z: o[2], front: true, side: true, transform: `matrix(${F[0] / 100} ${F[1] / 100} ${Y[0] / 100} ${Y[1] / 100} ${o[0]} ${o[1]})`};
  return {z: o[2], front, side: false, transform: `matrix(${X[0] / 100} ${X[1] / 100} ${Y[0] / 100} ${Y[1] / 100} ${o[0]} ${o[1]})`};
};
