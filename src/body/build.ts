// Body generator: a short human spec (height, age, build, masculine-feminine) in, a full BodyShape and a default
// posture out. Lengths come from the heads-tall ratio and each age's proportions; widths from the build and the
// shape axis. Height in cm only sets the drawing scale (see placeScale), so one scene scale fits a whole cast.

import {BodyShape, HeadShape, Posture, Skin, craniumR} from '../types';
import {Pose, Limb} from './pose';
import {POSTURES, PostureName} from './postures';

export type Build = 'slim' | 'average' | 'broad' | 'heavy';
export type AgeName = 'infant' | 'toddler' | 'child' | 'teen' | 'adult' | 'older' | 'elder';

export type BodySpec = {
  /** Standing height, crown to floor, cm. */
  height: number;
  /** A preset name or an age in years (in-between ages blend the neighbouring presets). Default 'adult'. */
  age?: AgeName | number;
  /** Heads tall; defaults to the age's ratio. */
  heads?: number;
  build?: Build;
  /** 0 = masculine, 1 = feminine; anything between. Children blend toward neutral on their own. Default 0. */
  fem?: number;
  /** Crown above the cranium centre in head heights (craniumR of the head); default fits Kai's head. */
  crown?: number;
  /** Any output number by hand. */
  over?: Partial<BodyShape>;
  /** Posture added on top of the age/build default: a name (body/postures.ts), numbers, or several of either. */
  posture?: PostureName | Posture | (PostureName | Posture)[];
};

/** Per-age proportions. Shares are fractions of total height; w = width scale, fat = limb radius scale. */
type AgeRow = {
  years: number; heads: number; leg: number; neck: number; arm: number; hand: number; foot: number;
  w: number; fat: number; belly: number; sex: number; headUp: number; posture: Posture;
};
export const AGES: Record<AgeName, AgeRow> = {
  infant: {years: 1, heads: 3.0, leg: 0.3, neck: 0.02, arm: 0.25, hand: 0.1, foot: 0.15, w: 0.8, fat: 1.35, belly: 0.1, sex: 0, headUp: 0.36,
    posture: {pelvis: -6, knee: 14, stance: 0.12, armOut: 14, armFwd: 12}},
  toddler: {years: 3, heads: 3.6, leg: 0.35, neck: 0.03, arm: 0.265, hand: 0.09, foot: 0.15, w: 0.8, fat: 1.2, belly: 0.07, sex: 0, headUp: 0.38,
    posture: {pelvis: -8, spine: -3, knee: 5, stance: 0.08, armOut: 9}},
  child: {years: 7, heads: 4.4, leg: 0.43, neck: 0.045, arm: 0.28, hand: 0.082, foot: 0.14, w: 0.84, fat: 1.0, belly: 0.03, sex: 0.15, headUp: 0.41,
    posture: {stance: 0.03, armOut: 5}},
  teen: {years: 15, heads: 5.0, leg: 0.48, neck: 0.06, arm: 0.29, hand: 0.078, foot: 0.14, w: 0.93, fat: 0.92, belly: 0, sex: 0.8, headUp: 0.42,
    posture: {neck: 4, chest: 2}},
  adult: {years: 25, heads: 5.42, leg: 0.483, neck: 0.063, arm: 0.295, hand: 0.0775, foot: 0.1365, w: 1, fat: 1, belly: 0, sex: 1, headUp: 0.42,
    posture: {}},
  older: {years: 50, heads: 5.36, leg: 0.478, neck: 0.058, arm: 0.295, hand: 0.077, foot: 0.136, w: 1.0, fat: 1.06, belly: 0.05, sex: 1, headUp: 0.42,
    posture: {chest: 4, neck: 5, headPitch: -2}},
  elder: {years: 82, heads: 5.1, leg: 0.47, neck: 0.05, arm: 0.29, hand: 0.078, foot: 0.14, w: 0.95, fat: 0.93, belly: 0.05, sex: 1, headUp: 0.42,
    posture: {spine: 5, chest: 16, neck: 12, headPitch: -16, knee: 9, stance: 0.04, armFwd: 8, armOut: 3}},
};

/** Build multipliers: shoulders, chest, waist, hips (width; depth gets d), limbs, neck. */
type BuildRow = {sh: number; ch: number; chD: number; wa: number; waD: number; hi: number; limb: number; neck: number; stance: number};
export const BUILDS: Record<Build, BuildRow> = {
  slim: {sh: 0.96, ch: 0.94, chD: 0.93, wa: 0.92, waD: 0.92, hi: 0.95, limb: 0.9, neck: 0.94, stance: 0},
  average: {sh: 1, ch: 1, chD: 1, wa: 1, waD: 1, hi: 1, limb: 1, neck: 1, stance: 0},
  broad: {sh: 1.12, ch: 1.08, chD: 1.08, wa: 1.03, waD: 1.04, hi: 1.02, limb: 1.1, neck: 1.1, stance: 0.02},
  heavy: {sh: 1.05, ch: 1.16, chD: 1.28, wa: 1.32, waD: 1.45, hi: 1.2, limb: 1.24, neck: 1.18, stance: 0.05},
};

/** Feminine end of the shape axis, as multipliers on the masculine numbers. */
const FEM = {sh: 0.86, ch: 0.9, wa: 0.8, waD: 0.92, hi: 1.12, hiD: 1.08, hipW: 1.08, neck: 0.84, arm: 0.96, thigh: 1.06, shin: 0.95,
  hand: 0.9, foot: 0.88, leg: -0.004, neckLen: 0.004, drop: 1.1};

/** Average masculine adult widths, head heights. */
const BASE = {
  shoulderW: 0.5625, hipW: 0.24, shoulderDrop: 0.17, chest: {w: 0.51, d: 0.29}, waist: {w: 0.4, d: 0.25}, hips: {w: 0.39, d: 0.265},
  neckR: 0.175, upperArmR: [0.142, 0.115], forearmR: [0.118, 0.08], thighR: [0.21, 0.14], shinR: [0.142, 0.085],
};

const ORDER: AgeName[] = ['infant', 'toddler', 'child', 'teen', 'adult', 'older', 'elder'];
const mixN = (a: number, b: number, t: number) => a + (b - a) * t;
const mixPosture = (a: Posture, b: Posture, t: number): Posture => {
  const out: Posture = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Posture>) out[k] = mixN(a[k] ?? 0, b[k] ?? 0, t);
  return out;
};
/** The age row for a preset or for a number of years (blending the two nearest presets). */
export const ageRow = (age: AgeName | number = 'adult'): AgeRow => {
  if (typeof age === 'string') return AGES[age];
  const rows = ORDER.map((n) => AGES[n]);
  if (age <= rows[0].years) return rows[0];
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i], b = rows[i + 1];
    if (age <= b.years) {
      const t = (age - a.years) / (b.years - a.years);
      const r = {} as AgeRow;
      for (const k of Object.keys(a) as (keyof AgeRow)[]) (r as Record<string, unknown>)[k] = k === 'posture' ? mixPosture(a.posture, b.posture, t) : mixN(a[k] as number, b[k] as number, t);
      return r;
    }
  }
  return rows[rows.length - 1];
};

const r2 = (v: number) => Math.round(v * 1000) / 1000;

/** The full body numbers for a spec. */
export const makeBody = (spec: BodySpec): BodyShape => {
  const A = ageRow(spec.age), B = BUILDS[spec.build ?? 'average'];
  const f = Math.min(1, Math.max(0, spec.fem ?? 0)) * A.sex;
  const m = (k: keyof typeof FEM) => mixN(1, FEM[k], f);
  const H = spec.heads ?? A.heads, crown = spec.crown ?? 0.46;
  // Lengths from shares of the full height.
  const leg = (A.leg + FEM.leg * f) * H;
  const neck = (A.neck + FEM.neckLen * f) * H;
  const spineAll = H - leg - crown - A.headUp - neck;
  const arm = A.arm * H * m('arm') ** 0.15;
  const W = A.w, fat = A.fat * B.limb;
  const pair = (p: number[], k: number): [number, number] => [r2(p[0] * k), r2(p[1] * k)];
  const body: BodyShape = {
    ankle: r2(leg * 0.0458), shin: r2(leg * 0.458), thigh: r2(leg * 0.4962),
    lowerSpine: r2(spineAll * 0.494), upperSpine: r2(spineAll * 0.506), neck: r2(neck),
    headUp: A.headUp, headFwd: 0.06,
    upperArm: r2(arm * 0.538), forearm: r2(arm * 0.462), hand: r2(A.hand * H * m('hand')), foot: r2(A.foot * H * m('foot')),
    shoulderW: r2(BASE.shoulderW * W * B.sh * m('sh')), hipW: r2(BASE.hipW * W * m('hipW') * Math.sqrt(B.hi)),
    shoulderDrop: r2(BASE.shoulderDrop * W * m('drop')),
    chest: {w: r2(BASE.chest.w * W * B.ch * m('ch')), d: r2(BASE.chest.d * W * B.chD)},
    waist: {w: r2(BASE.waist.w * W * B.wa * m('wa')), d: r2(BASE.waist.d * W * B.waD * m('waD') * (1 + A.belly))},
    hips: {w: r2(BASE.hips.w * W * B.hi * m('hi')), d: r2(BASE.hips.d * W * B.hi * m('hiD'))},
    neckR: r2(BASE.neckR * W * B.neck * m('neck') * Math.sqrt(A.fat)),
    upperArmR: pair(BASE.upperArmR, W * fat * m('arm')), forearmR: pair(BASE.forearmR, W * fat * m('arm')),
    thighR: pair(BASE.thighR, W * fat * m('thigh')), shinR: pair(BASE.shinR, W * fat * m('shin')),
    bust: r2(0.07 * f * Math.sqrt(B.chD)),
    belly: r2(Math.max(0, A.belly + (B.waD - 1) * 0.12)),
  };
  return {...body, ...spec.over};
};

const addPosture = (a: Posture, b: Posture): Posture => {
  const out: Posture = {...a};
  for (const k of Object.keys(b) as (keyof Posture)[]) out[k] = (a[k] ?? 0) + (b[k] ?? 0);
  return out;
};

/** The default posture for a spec: the age's habit plus the build, plus the spec's own. */
export const makePosture = (spec: BodySpec): Posture => {
  const A = ageRow(spec.age), B = BUILDS[spec.build ?? 'average'];
  const p = addPosture(A.posture, {stance: B.stance, armOut: B.stance * 60});
  return ([] as (PostureName | Posture)[]).concat(spec.posture ?? []).reduce<Posture>((a, b) => addPosture(a, typeof b === 'string' ? POSTURES[b] : b), p);
};

/** Heads tall of a built body with its head (hip height + spine + neck + head up + crown). */
export const headsTall = (b: BodyShape, h?: HeadShape) =>
  b.ankle + b.shin + b.thigh + b.lowerSpine + b.upperSpine + b.neck + b.headUp + (h ? craniumR(h) : 0.46);

/** Placement.scale (px per head height) for a skin, from a scene scale in px per metre and the skin's height. */
export const placeScale = (skin: Skin, pxPerMetre: number) =>
  (pxPerMetre * (skin.height ?? 170)) / 100 / headsTall(skin.body, skin.head);

/**
 * Adds a habitual posture to a pose. Apply it to the final pose of each frame (after blending), before solve:
 * spine and head angles add; angle-set arms get out/forward; angle-set legs soften at the knee; target legs
 * step wider and the hips drop to keep the soles planted.
 */
export const applyPosture = (pose: Pose, p?: Posture): Pose => {
  if (!p) return pose;
  const arm = (l: Limb): Limb => ('up' in l ? {...l, up: l.up + (p.armFwd ?? 0), out: (l.out ?? 0) + (p.armOut ?? 0)} : l);
  const leg = (l: Limb, sg: number): Limb => {
    if ('up' in l) return {...l, up: l.up + (p.knee ?? 0) / 2, bend: l.bend + (p.knee ?? 0)};
    if ('to' in l && (l.space ?? 'anchor') === 'anchor') return {...l, to: [l.to[0], l.to[1], l.to[2] + sg * (p.stance ?? 0)]};
    return l;
  };
  // Soft knees on planted (target) legs: lower the hips a little and let the IK bend them.
  const planted = 'to' in pose.legL && 'to' in pose.legR;
  const kneeDrop = planted ? (1 - Math.cos(((p.knee ?? 0) * Math.PI) / 180)) * 2.2 : 0;
  return {
    ...pose,
    root: [pose.root[0], pose.root[1] - kneeDrop, pose.root[2]],
    pelvis: pose.pelvis + (p.pelvis ?? 0),
    spine: pose.spine + (p.spine ?? 0),
    chest: pose.chest + (p.chest ?? 0),
    neck: pose.neck + (p.neck ?? 0),
    head: {...pose.head, pitch: pose.head.pitch + (p.headPitch ?? 0)},
    armL: arm(pose.armL), armR: arm(pose.armR),
    legL: leg(pose.legL, 1), legR: leg(pose.legR, -1),
  };
};
