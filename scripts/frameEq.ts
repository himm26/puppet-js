// Shared by the hygiene tests (05a, 05c, 05d): a deep comparison of two whole frames (rig, face, pose, sway, bounce, ...).
import type {Frame} from '../src/motion/timeline';

/** The first difference between two values beyond tol, as "path: a vs b", or null when they are equal. */
const firstDiff = (a: unknown, b: unknown, tol = 1e-9, path = 'frame'): string | null => {
  if (typeof a === 'number' && typeof b === 'number') return a === b || Math.abs(a - b) <= tol || (Number.isNaN(a) && Number.isNaN(b)) ? null : `${path}: ${a} vs ${b}`;
  if (typeof a === 'function' && typeof b === 'function') return null; // closures (rig.toScene) carry no numbers
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a === b ? null : `${path}: ${String(a)} vs ${String(b)}`;
  if (Array.isArray(a) !== Array.isArray(b)) return `${path}: array vs object`;
  const ka = Object.keys(a as object), kb = Object.keys(b as object);
  for (const k of new Set([...ka, ...kb])) {
    const d = firstDiff((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], tol, `${path}.${k}`);
    if (d) return d;
  }
  return null;
};
export const frameDiff = (a: Frame, b: Frame, tol = 1e-9) => firstDiff(a, b, tol);
