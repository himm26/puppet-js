// Scene light. The renderer tints shadow and rim layers with it.

import {V2} from '../math';

/** A local coloured glow (a phone screen, a fridge). It tints what it hits; it does not wash it pale. */
export type Glow = {at: V2; color: string; radius: number; strength?: number};

export type Light = {
  /** Where the main light comes from, degrees: 0 = screen right, 90 = above, 180 = screen left. */
  dir: number;
  /** Light colour, used for the rim edge. */
  color: string;
  /** Shadow tint, multiplied over the base colours. */
  shade: string;
  /** 0..1: how strong the shadow layer is. */
  strength: number;
  /** 0..1: how strong the rim edge is. */
  rim?: number;
  glows?: Glow[];
};

export const daylight: Light = {dir: 120, color: '#fff4d6', shade: '#5b4a7a', strength: 0.35, rim: 0.5};
