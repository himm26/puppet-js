// Loud errors for names: one helper that builds "what was given, what is allowed, the nearest match, which call".
// Shared by every place that takes a name (face, mood, side, grip, ...). See docs/adr/0002.

/** Edit distance between two strings (case ignored). */
const dist = (a: string, b: string) => {
  a = a.toLowerCase(); b = b.toLowerCase();
  let row = Array.from({length: b.length + 1}, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
};

/** The allowed name closest to `given`, or undefined when none is close enough to be a likely typo. */
export const nearest = (given: string, allowed: readonly string[]): string | undefined => {
  let best: string | undefined, d = Infinity;
  for (const a of allowed) { const x = dist(given, a); if (x < d) { d = x; best = a; } }
  return best !== undefined && d <= Math.max(2, Math.floor(best.length / 2)) ? best : undefined;
};

/**
 * Throw for a name that is not allowed. `what`: the kind of name ('face'); `call`: the call it came to ('face',
 * 'hold'); `frame`: the scene frame of the call, when known; `suggest`: the nearest match when the caller knows a better one than the allowed names give.
 */
export const unknownName = (what: string, given: unknown, allowed: readonly string[], call: string, frame?: number, suggest?: string): never => {
  const near = suggest ?? (typeof given === 'string' ? nearest(given, allowed) : undefined);
  throw new Error(
    `${call}()${frame === undefined ? '' : ` at frame ${frame}`}: unknown ${what} ${JSON.stringify(given)}.` +
    (near ? ` Did you mean '${near}'?` : '') + ` Allowed ${what}s: ${allowed.map((a) => `'${a}'`).join(', ')}.`,
  );
};

/** `given` when it is one of `allowed`, else a loud error. */
export const checkName = <T extends string>(what: string, given: unknown, allowed: readonly T[], call: string, frame?: number): T =>
  (allowed as readonly unknown[]).includes(given) ? (given as T) : unknownName(what, given, allowed, call, frame);

/** Throw for a number outside its allowed range: what was given, the range, the call and frame. See docs/adr/0002. */
export const outOfRange = (what: string, given: number, lo: number, hi: number, call: string, frame?: number): never => {
  throw new Error(`${call}()${frame === undefined ? '' : ` at frame ${frame}`}: ${what} ${given} is out of range. Allowed ${what}: ${lo}..${hi}.`);
};
