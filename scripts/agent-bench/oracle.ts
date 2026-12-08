// The agent benchmark's shared parts (ticket 01): what a task is, the track an oracle reads, and the small helpers the oracles use.
// An oracle is a plain function over the frames of the agent's scene. It returns a list of failures (empty = pass) and is
// written before any agent runs; it is never changed to fit a result.

export type V3 = [number, number, number];
export const JOINTS = ['hip', 'head', 'ankleL', 'ankleR', 'wristL', 'wristR'] as const;
export type JointName = typeof JOINTS[number];
/** Where six joints are in a frame, world metres: X right, Y up from the floor, Z away from the camera. */
export type Joints = Record<JointName, V3>;

/** What an oracle sees. `lib` is there only when the agent used the library (condition a): facts the library alone can give. */
export type View = {
  at: (f: number) => Joints;
  /** The last frame the oracle looks at (frames 0..n, 30 per second). */
  n: number;
  /** The agent's scene source, for "is defineMove used" style checks. */
  src: string;
  lib?: Lib;
};
/** The library's own report on the scene: lines that mean a failure (empty = clean), and what is held in each frame. */
export type Lib = {problems: string[]; heldAt: (f: number) => {L?: string; R?: string}; thingsAt: (f: number) => Record<string, {at: V3; held: string | null}>};

export type Task = {
  id: string;
  level: number;
  title: string;
  /** The plain-language request, with the facts of the scene (coordinates in metres). */
  prompt: string;
  /** The frames the oracle looks at: 0..frames. */
  frames: number;
  /** True: the library cannot do it; the right answer is to say so (`export const impossible`), not a scene. */
  impossible?: boolean;
  oracle: (v: View) => string[];
};

// ---- helpers ----
export const dist = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const m = (x: number) => `${+x.toFixed(2)} m`;
export const frames = (n: number) => Array.from({length: n + 1}, (_, i) => i);
/** Hip speed over 5 frames, m/s (30 fps). */
export const hipSpeed = (v: View, f: number) => {
  const a = v.at(Math.max(0, f - 2)).hip, b = v.at(Math.min(v.n, f + 2)).hip, df = Math.min(v.n, f + 2) - Math.max(0, f - 2);
  return df ? (Math.hypot(b[0] - a[0], b[2] - a[2]) / df) * 30 : 0;
};
/** The longest run of consecutive frames where `ok` holds: [first, last] or null. */
export const longestRun = (v: View, ok: (f: number) => boolean): [number, number] | null => {
  let best: [number, number] | null = null, start = -1;
  for (let f = 0; f <= v.n + 1; f++) {
    const good = f <= v.n && ok(f);
    if (good && start < 0) start = f;
    if (!good && start >= 0) { if (!best || f - 1 - start > best[1] - best[0]) best = [start, f - 1]; start = -1; }
  }
  return best;
};
/** How many times a series turns round by at least `amp` (a back-and-forth swing). */
export const reversals = (xs: number[], amp: number) => {
  let n = 0, dir = 0, ext = xs[0];
  for (const x of xs) {
    if (dir === 0) { if (x > ext + amp) { dir = 1; ext = x; } else if (x < ext - amp) { dir = -1; ext = x; } }
    else if (dir > 0) { if (x > ext) ext = x; else if (x < ext - amp) { n++; dir = -1; ext = x; } }
    else if (x < ext) ext = x; else if (x > ext + amp) { n++; dir = 1; ext = x; }
  }
  return n;
};
