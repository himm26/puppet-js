// Brow styles, by name: `makeHead({brows: 'thick'})` or several at once, `brows: ['thick', 'straight']`. Each is a
// change to the brow numbers (thickness, arch, length, height), on top of what the age and shape give: a thick brow
// on a child is still a child's brow. A new brow style is a new entry here.

import type {Change} from './makeHead';

export type BrowType = 'natural' | 'straight' | 'arched' | 'thick' | 'thin' | 'short' | 'long' | 'high' | 'low';

export const BROWS: Record<BrowType, Change> = {
  natural: {d: {}, m: {}},
  straight: {d: {}, m: {browArch: 0.2}},
  arched: {d: {}, m: {browArch: 2.1}},
  thick: {d: {}, m: {browThick: 1.5}},
  thin: {d: {}, m: {browThick: 0.6}},
  short: {d: {}, m: {browLen: 0.85}},
  long: {d: {}, m: {browLen: 1.12}},
  high: {d: {browY: -0.03}, m: {}},
  low: {d: {browY: 0.025}, m: {}},
};
