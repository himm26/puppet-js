// Colour helpers for the light layers: parse, mix and multiply hex colours.

type RGB = [number, number, number];

const parse = (c: string): RGB => {
  let h = c.replace('#', '');
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const hex = (c: RGB) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');

/** a → b by t. */
export const mix = (a: string, b: string, t: number) => {
  const x = parse(a), y = parse(b);
  return hex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
};

/** Multiply blend (a * b), then blended back toward a by 1 - t. */
export const multiply = (a: string, b: string, t = 1) => {
  const x = parse(a), y = parse(b);
  return mix(a, hex([(x[0] * y[0]) / 255, (x[1] * y[1]) / 255, (x[2] * y[2]) / 255]), t);
};
