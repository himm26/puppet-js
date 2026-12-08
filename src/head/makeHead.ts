// The head generator: a small human-readable spec in, a full HeadShape out.
// It works as deltas from a base head drawn by hand (Kai by default numbers): the spec the base was drawn as
// (`REF`) gives zero change, so `makeHead({})` returns the reference head and every hand-tuned head stays exact.

import {HeadShape, AgeMarks} from '../types';
import {clamp, lerp} from '../math';
import {HAIR, HairFields, HairStyle} from './hair/styles';
import {EYES, EyeType} from './eyes';
import {BROWS, BrowType} from './brows';

export type AgeName = 'infant' | 'toddler' | 'child' | 'teen' | 'adult' | 'older' | 'elder';
export type FaceType = 'oval' | 'round' | 'long' | 'square' | 'heart';

export type HeadSpec = {
  /** A stage or years. Stages: infant 0.5, toddler 3, child 7, teen 14, adult 24, older 52, elder 75. */
  age?: AgeName | number;
  /** Masculine -1 .. feminine +1 ('masc' = -0.7, 'fem' = 0.7, 'neutral' = 0). */
  shape?: 'masc' | 'fem' | 'neutral' | number;
  face?: FaceType;
  /** Eye shapes (head/eyes.ts); several combine, e.g. ['almond', 'narrow']. */
  eyes?: EyeType | EyeType[];
  /** Brow styles (head/brows.ts); several combine, e.g. ['thick', 'straight']. */
  brows?: BrowType | BrowType[];
  /** Age-mark strength multiplier (1 = what the age gives, 0 = none). */
  marks?: number;
  /** Grey hair 0..1; leave out to take it from the age. */
  grey?: number;
  /** Hair: a preset name or the hair fields themselves (clumps and hairline). Leave out to keep the base's hair. */
  hair?: HairStyle | HairFields;
  /** The head the deltas start from, and the spec it was drawn as. */
  base?: HeadShape;
  ref?: HeadSpec;
  /** Final word: any HeadShape field. */
  set?: Partial<HeadShape>;
};

export const AGES: Record<AgeName, number> = {infant: 0.5, toddler: 3, child: 7, teen: 14, adult: 24, older: 52, elder: 75};
const SHAPES = {masc: -0.7, fem: 0.7, neutral: 0};

/** The spec the reference head (below) was drawn as. */
export const REF: HeadSpec = {age: 22, shape: -0.4, face: 'oval', eyes: 'almond'};

/** Reference head: Kai's face numbers (hair left to the style presets). */
export const REF_HEAD: HeadShape = {
  cheek: 0.87, jaw: 0.6, chin: 0.24, chinY: 1.18, depth: 1.06,
  eyeX: 0.41, eyeY: 0.24, eyeW: 0.25, eyeH: 0.195, iris: 0.84, eyeTilt: 0.14,
  browY: -0.07, browThick: 0.075, noseY: 0.6, noseLen: 0.08, mouthY: 0.84, mouthW: 0.145,
  earY: 0.36, earSize: 0.36, hairFront: -0.45, hairSide: 0.38, hairBack: 0.9, puff: 1.08, clumps: [],
};

// ---------- The changes, as functions of the spec ----------

/** Additive changes (d) and multipliers (m) for every number the generator touches. */
export type Change = {d: Record<string, number>; m: Record<string, number>};

const years = (a: HeadSpec['age']) => (typeof a === 'number' ? a : AGES[a ?? 'adult']);
const femOf = (s: HeadSpec['shape']) => (typeof s === 'number' ? clamp(s, -1, 1) : SHAPES[s ?? 'neutral']);

// Age keys in years; each row gives a value per key.
const AK = [0.5, 3, 7, 14, 22, 52, 75];
/** Piecewise linear (a spline would overshoot and put faint marks on a 25-year-old). */
const row = (vals: number[], y: number) => {
  const t = clamp(y, AK[0], AK[AK.length - 1]);
  let i = 0;
  while (i < AK.length - 2 && t > AK[i + 1]) i++;
  return lerp(vals[i], vals[i + 1], (t - AK[i]) / (AK[i + 1] - AK[i]));
};

const ageChange = (y: number): Change => ({
  d: {
    // The face grows down out of the cranium: a short face under a big skull in infants.
    chinY: row([-0.32, -0.24, -0.15, -0.05, 0, 0.01, 0.02], y),
    eyeY: row([0.06, 0.05, 0.035, 0.01, 0, 0, 0.005], y),
    cheek: row([0.07, 0.06, 0.04, 0.01, 0, 0, 0.01], y),
    jaw: row([0.13, 0.11, 0.07, 0.02, 0, 0.03, 0.05], y),
    chin: row([0.12, 0.1, 0.06, 0.015, 0, 0.03, 0.05], y),
    eyeRound: row([0.7, 0.6, 0.4, 0.12, 0, -0.05, -0.12], y),
    eyeTilt: row([-0.06, -0.05, -0.03, 0, 0, -0.03, -0.06], y),
    hood: row([0, 0, 0, 0, 0, 0.35, 0.6], y),
    browY: row([-0.03, -0.025, -0.015, 0, 0, 0.01, 0.02], y),
    puff: row([-0.05, -0.02, 0, 0, 0, -0.01, -0.03], y),
  },
  m: {
    eyeW: row([1.2, 1.16, 1.1, 1.03, 1, 0.97, 0.95], y),
    eyeH: row([1.35, 1.28, 1.17, 1.05, 1, 0.92, 0.86], y),
    iris: row([1.12, 1.1, 1.07, 1.02, 1, 0.97, 0.95], y),
    noseLen: row([0.35, 0.45, 0.6, 0.88, 1, 1.12, 1.2], y),
    noseSize: row([0.6, 0.68, 0.8, 0.95, 1, 1.08, 1.12], y),
    mouthW: row([0.75, 0.8, 0.87, 0.96, 1, 1.02, 1.02], y),
    browThick: row([0.4, 0.5, 0.68, 0.9, 1, 1, 0.88], y),
    earSize: row([0.92, 0.94, 0.96, 0.99, 1, 1.05, 1.1], y),
  },
});

const shapeChange = (f: number): Change => ({
  d: {jaw: -0.05 * f, chin: -0.035 * f, cheek: 0.012 * f, browY: -0.02 * f, eyeTilt: 0.02 * f},
  m: {
    browThick: 1 - 0.32 * f, browArch: 1 + 0.45 * f, eyeH: 1 + 0.05 * f, noseLen: 1 - 0.12 * f, noseSize: 1 - 0.1 * f,
    mouthW: 1 - 0.04 * f,
  },
});

const FACES: Record<FaceType, Change> = {
  oval: {d: {}, m: {}},
  round: {d: {cheek: 0.04, jaw: 0.1, chin: 0.09, chinY: -0.06}, m: {}},
  long: {d: {chinY: 0.1, cheek: -0.03, jaw: -0.03, chin: -0.01}, m: {}},
  square: {d: {jaw: 0.12, chin: 0.1, cheek: 0.01}, m: {}},
  heart: {d: {cheek: 0.035, jaw: -0.06, chin: -0.05}, m: {}},
};

/** 0 until 30, `mid` at 52, `old` at 75. */
const late = (mid: number, old: number, y: number) =>
  y <= 30 ? 0 : y <= 52 ? (mid * (y - 30)) / 22 : lerp(mid, old, clamp((y - 52) / 23));

/** Age marks by years: none before 30, warm and light at 50, clear by 75. */
export const ageMarks = (y: number): AgeMarks => ({
  underEye: late(0.45, 0.8, y), smile: late(0.5, 0.85, y), forehead: late(0.35, 0.75, y),
  crowsFeet: late(0.4, 0.8, y), chin: late(0.08, 0.4, y),
});
const greyOf = (y: number) => late(0.22, 0.85, y);

const total = (spec: HeadSpec): Change => {
  const parts = [ageChange(years(spec.age)), shapeChange(femOf(spec.shape)), FACES[spec.face ?? 'oval']];
  const eyes = spec.eyes === undefined ? ['almond' as EyeType] : ([] as EyeType[]).concat(spec.eyes);
  eyes.forEach((e) => parts.push(EYES[e]));
  ([] as BrowType[]).concat(spec.brows ?? []).forEach((b) => parts.push(BROWS[b]));
  const out: Change = {d: {}, m: {}};
  parts.forEach((p) => {
    Object.entries(p.d).forEach(([k, v]) => (out.d[k] = (out.d[k] ?? 0) + v));
    Object.entries(p.m).forEach(([k, v]) => (out.m[k] = (out.m[k] ?? 1) * v));
  });
  return out;
};

/** Defaults the renderer uses for optional fields; a result equal to its default is left out. */
const OPTIONAL: Record<string, number> = {eyeRound: 0, hood: 0, browArch: 1, browLen: 1, noseSize: 1, eyeTilt: 0.1, browThick: 0.05};

/** Spec in, HeadShape out. `makeHead({})` = the base head exactly. */
export const makeHead = (given: HeadSpec = {}): HeadShape => {
  const base = given.base ?? REF_HEAD, ref = given.ref ?? REF;
  // Anything the spec leaves out is as the base was drawn.
  const spec: HeadSpec = {...ref, ...given};
  const a = total(spec), r = total(ref);
  const out: Record<string, unknown> = {...base};
  const get = (k: string) => (out[k] as number | undefined) ?? OPTIONAL[k] ?? 0;
  const keys = new Set([...Object.keys(a.d), ...Object.keys(r.d), ...Object.keys(a.m), ...Object.keys(r.m)]);
  keys.forEach((k) => {
    const dd = (a.d[k] ?? 0) - (r.d[k] ?? 0), mm = (a.m[k] ?? 1) / (r.m[k] ?? 1);
    if (Math.abs(dd) < 1e-9 && Math.abs(mm - 1) < 1e-9) return;
    const v = (get(k) + dd) * mm;
    if (out[k] === undefined && k in OPTIONAL && Math.abs(v - OPTIONAL[k]) < 1e-9) return;
    out[k] = v;
  });
  const h = out as HeadShape;
  // The lower face scales with the face height under the eyes: nose and mouth keep their proportions.
  if (h.chinY !== base.chinY || h.eyeY !== base.eyeY) {
    const k = (h.chinY - h.eyeY) / (base.chinY - base.eyeY);
    h.noseY = h.eyeY + (base.noseY - base.eyeY) * k;
    h.mouthY = h.eyeY + (base.mouthY - base.eyeY) * k;
    h.earY = base.earY + (h.eyeY - base.eyeY) + (k - 1) * 0.06;
  }
  // Optional extras by age and shape (only when they differ from the reference spec).
  const y = years(spec.age), f = femOf(spec.shape);
  const yr = years(ref.age), fr = femOf(ref.shape);
  if (y !== yr || spec.marks !== undefined) {
    const m = ageMarks(y), k = spec.marks ?? 1;
    const marks: AgeMarks = {};
    (Object.keys(m) as (keyof AgeMarks)[]).forEach((n) => { if ((m[n] ?? 0) * k > 0.01) marks[n] = (m[n] ?? 0) * k; });
    if (Object.keys(marks).length) h.marks = marks;
  }
  const grey = spec.grey ?? (y !== yr ? greyOf(y) : 0);
  if (grey > 0.01) h.grey = grey;
  if (f !== fr) {
    // Lash and lip emphasis grow toward the feminine end; never below the plain default.
    const lash = 1 + Math.max(0, f - fr) * 0.55, lips = clamp((f - fr) * 0.45);
    if (lash > 1.01) h.lash = lash;
    if (lash > 1.01) h.lowerLash = 1 + (lash - 1) * 0.6;
    if (lips > 0.01) h.lips = lips;
  }
  if (spec.hair !== undefined) Object.assign(h, typeof spec.hair === 'string' ? HAIR[spec.hair] : spec.hair);
  return {...h, ...spec.set};
};
