// Named moves: a recipe over the same public calls a scene uses (arm, hand, pose, look, built-in moves, other named
// moves). The recipe gets a cursor with its own clock from 0. See docs/adr/0001 and GLOSSARY.md (Named move).

import {Character} from './timeline';
import {controls, channelsOf, channelName, ChannelKey, AnyControl} from './controls';

/** A named move. `A` is the recipe's own arguments (after the cursor), so `.do(move, ...args)` is type checked. */
export type Move<A extends unknown[] = unknown[]> = {
  readonly name: string;
  readonly recipe: (c: Character, ...args: A) => unknown;
  /** Frames the move takes (the scene cursor moves on by it), or none: it holds until something replaces it. */
  readonly length?: number | ((...args: A) => number);
  /** Hold the last pose when a timed move ends, instead of blending back to Underneath. */
  readonly keeps: boolean;
  /** Where its beats begin, in frames from its start (`atBeat`); `end` is its length. None: only `end`. */
  readonly beats?: Record<string, number> | ((...args: A) => Record<string, number>);
  /** The arguments and a one-line description, for the agent reference (shipped moves give both). */
  readonly args?: string;
  readonly about?: string;
  /** The same move that holds its last pose at the end: `kai.do(stir.keep(), 'R')`. */
  keep(): Move<A>;
};

export type MoveOpts<A extends unknown[]> = {length?: number | ((...args: A) => number); beats?: Move<A>['beats']; keep?: boolean; args?: string; about?: string; method?: boolean};

/**
 * Define a move. `recipe(c, ...args)` writes the move on the cursor `c` (frame 0 is where `.do` is called). Also
 * available as a method, `kai.name(...args)`, in a project that declares it (see docs or playground/Stir.ts).
 */
export const defineMove = <A extends unknown[]>(name: string, recipe: (c: Character, ...args: A) => unknown, o: MoveOpts<A> = {}): Move<A> => {
  const proto = Character.prototype as unknown as Record<string, unknown>;
  // method: false leaves the method form out, for a move that shares its name with a built-in (shipped wave, drink).
  const asMethod = o.method !== false;
  if (asMethod && name in proto && !(proto[name] as {move?: boolean}).move) throw new Error(`defineMove('${name}'): Character already has a '${name}'. Pick another name.`);
  const make = (keeps: boolean): Move<A> => ({name, recipe, length: o.length, beats: o.beats, keeps, args: o.args, about: o.about, keep: () => make(true)});
  const move = make(o.keep ?? false);
  if (!asMethod) return move;
  const method = function (this: Character, ...args: A) { return this.do(move, ...args); };
  (method as unknown as {move: boolean}).move = true;
  proto[name] = method;
  return move;
};

/** What one run of a move did: its channels, where it started and ended, and the frame it handed them back (none if kept or open-ended). */
export type MoveRun = {name: string; start: number; end: number | null; channels: string[]; handedBack: number | null};
let watcher: ((r: MoveRun) => void) | null = null;
/** Call `fn` for every move run while `build` runs (used to check a move: see check.ts). */
export const watchMoves = (fn: (r: MoveRun) => void, build: () => void) => {
  const was = watcher;
  watcher = fn;
  try { build(); } finally { watcher = was; }
};

/** Run a move on a character from `start`: the recipe on a relative cursor, then the hand-back. Returns the channels it still holds (none once it has handed them back), by name. */
export const runMove = <A extends unknown[]>(ch: Character, move: Move<A>, args: A, start: number): Map<string, ChannelKey> => {
  const set = new Map<string, ChannelKey>();
  let local = 0;
  const cursor: Character = new Proxy(ch, {
    get(target, key) {
      const v = (target as unknown as Record<string | symbol, unknown>)[key];
      if (typeof v !== 'function') return v;
      if (key === 'at') return (f: number) => { local = f; return cursor; };
      if (key === 'after') return (n: number) => { local += n; return cursor; };
      return (...a: unknown[]) => {
        target.at(start + local);
        if (key === 'do') for (const [n, c] of runMove(target, a[0] as Move, a.slice(1), start + local)) set.set(n, c);
        else {
          // Which channels a call sets is in the control list (controls.ts), read here.
          for (const c of channelsOf(String(key), a)) set.set(channelName(c), c);
          const r = (v as (...x: unknown[]) => unknown).apply(target, a);
          local = target.cursor - start;
          return r === target ? cursor : r;
        }
        local = target.cursor - start;
        return cursor;
      };
    },
  });
  move.recipe(cursor, ...args);
  const len = typeof move.length === 'function' ? move.length(...args) : move.length;
  if (len === undefined) { watcher?.({name: move.name, start, end: null, channels: [...set.keys()].sort(), handedBack: null}); return set; }
  const end = start + len;
  // The end: what the move set goes back to Underneath (the arm to the body, the rest to nothing set), unless kept.
  if (!move.keeps) {
    ch.at(end);
    // Each control says how its channel goes back to Underneath (see controls.ts).
    for (const c of set.values()) (controls[c.control] as AnyControl).release(ch, c.side ?? 'R', start);
  }
  ch.at(end);
  watcher?.({name: move.name, start, end, channels: [...set.keys()].sort(), handedBack: move.keeps ? null : end});
  return move.keeps ? set : new Map();
};
