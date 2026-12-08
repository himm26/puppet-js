// The face as numbers. v0.1 is minimal: eyes, lids, brows, mouth. Presets blend with mixFace.

import {lerp} from '../math';

export type Face = {
  /** Eyelids: 0 = wide open, 1 = closed. The usual resting value is about 0.15. */
  lidL: number;
  lidR: number;
  /** Where the eyes look, -1..1: x + = the character's left, y + = down. */
  lookX: number;
  lookY: number;
  /** Brows: raise -1..1 (down..up), worry 0..1 (inner ends up), anger 0..1 (inner ends down). */
  browRaise: number;
  browWorry: number;
  browAnger: number;
  /** One brow only, -1..1, added to the raise (left = the character's left). */
  browRaiseL: number;
  browRaiseR: number;
  /** The middle of the brow up (arched) or down (flat, heavy), -1..1. */
  browPeak: number;
  /** Inner ends pulled together toward the nose, with a crease between them, 0..1 (focus, frown). */
  browSqueeze: number;
  /** Mouth: smile -1..1 (frown..smile), open 0..1, width 0..1 against the skin's mouth width (1 = normal). */
  smile: number;
  open: number;
  mouthW: number;
  /** Lips rounded and pushed together ("o", "oo"), 0..1; upper teeth showing, 0..1 (talking). */
  round: number;
  teeth: number;
  /** Under-eye bags, 0..1. */
  bags: number;
  /** Cheek blush, 0..1. */
  blush: number;
};

export const neutral: Face = {
  lidL: 0.15, lidR: 0.15, lookX: 0, lookY: 0,
  browRaise: 0, browWorry: 0, browAnger: 0, browRaiseL: 0, browRaiseR: 0, browPeak: 0, browSqueeze: 0,
  smile: 0.1, open: 0, mouthW: 1, round: 0, teeth: 0, bags: 0, blush: 0,
};

export const faces: Record<string, Face> = {
  neutral,
  tired: {...neutral, lidL: 0.52, lidR: 0.56, lookY: 0.25, browRaise: -0.15, browWorry: 0.35, smile: -0.25, mouthW: 0.85, bags: 0.8},
  happy: {...neutral, lidL: 0.42, lidR: 0.42, browRaise: 0.45, smile: 1, open: 0.6, mouthW: 1.35, blush: 0.55},
  surprised: {...neutral, lidL: 0, lidR: 0, browRaise: 1, smile: -0.1, open: 1, mouthW: 0.8},
  effort: {...neutral, lidL: 0.35, lidR: 0.35, browRaise: -0.4, browAnger: 0.5, browSqueeze: 0.6, smile: -0.2, open: 0.25, mouthW: 0.9},
  guilty: {...neutral, lidL: 0.3, lidR: 0.3, lookX: -0.5, lookY: 0.4, browWorry: 0.8, smile: -0.4, mouthW: 0.8},
  angry: {...neutral, lidL: 0.3, lidR: 0.3, browRaise: -0.2, browAnger: 1, browSqueeze: 0.8, smile: -0.5, mouthW: 0.9},
  sad: {...neutral, lidL: 0.4, lidR: 0.4, lookY: 0.3, browWorry: 1, browPeak: -0.3, smile: -0.6, mouthW: 0.85},
  sceptical: {...neutral, lidL: 0.15, lidR: 0.4, lookX: 0.2, browRaiseL: 0.8, browRaiseR: -0.3, browPeak: 0.3, smile: -0.15, mouthW: 0.9},
};

export const mixFace = (a: Face, b: Face, t: number): Face => {
  const out = {} as Face;
  for (const k of Object.keys(a) as (keyof Face)[]) out[k] = lerp(a[k], b[k], t);
  return out;
};

/** Lid value added by a blink that starts at frame `at` (about 5 frames at 30 fps). */
export const blink = (frame: number, at: number, len = 5) => {
  const t = (frame - at) / len;
  return t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t);
};
