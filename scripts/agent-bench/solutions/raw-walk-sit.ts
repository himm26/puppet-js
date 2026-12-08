// No library: keyframes by hand. Walk 2.4 m in 80 frames (a bob and a stepping ankle), then sit down over 40 frames.
type V3 = [number, number, number];
const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
export const track = (f: number) => {
  const walk = Math.min(f, 80) / 80, x = 2.4 * walk, sit = (f - 100) / 40, s = Math.min(1, Math.max(0, sit));
  const hx = lerp(x, 2.9, s), hy = lerp(0.81 + 0.02 * Math.sin(f / 4), 0.48, s);
  const step = Math.sin(f / 6) * (1 - s) * (f < 80 ? 1 : 0);
  const v = (a: number, b: number, c: number): V3 => [a, b, c];
  return {
    hip: v(hx, hy, 3), head: v(hx + lerp(0.05, 0, s), lerp(1.56, 1.2, s), 3),
    ankleL: v(lerp(x + 0.3 * step, 3.35, s), lerp(0.05 + Math.max(0, step) * 0.1, 0.05, s), 3.09),
    ankleR: v(lerp(x - 0.3 * step, 3.3, s), lerp(0.05 + Math.max(0, -step) * 0.1, 0.05, s), 2.91),
    wristL: v(hx + 0.1, lerp(0.79, 0.55, s), 3.2), wristR: v(hx + 0.1, lerp(0.76, 0.55, s), 2.8),
  };
};
