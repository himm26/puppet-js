// Old spellings: where two spellings mean one idea, one is canonical (GLOSSARY.md, docs/adr/0002) and the other keeps
// working, warns once and names the canonical one. All the old-to-canonical rules live here.

import type {Side} from '../body/pose';
import {nearest, unknownName} from './names';

const told = new Set<string>();
/** Warn once per message (per process); tests clear it with forgetWarnings(). */
export const warnOnce = (msg: string) => {
  if (told.has(msg)) return;
  told.add(msg);
  console.warn(`puppet-js: ${msg}`);
};
export const forgetWarnings = () => told.clear();

/** A side: 'L' or 'R' are canonical; 'left' and 'right' still work. */
export const canonSide = (s: Side | 'left' | 'right'): Side => {
  if (s === 'L' || s === 'R') return s;
  const c: Side = s === 'left' ? 'L' : 'R';
  warnOnce(`side '${s}' is now '${c}'`);
  return c;
};

/** A side as a scene writes it. */
export type SideName = Side | 'left' | 'right';
/**
 * The canonical side for a name a call was given. 'left' and 'right' still work (with a warning); anything else throws,
 * naming the call and frame, listing only 'L' and 'R', and suggesting the canonical one a typo of 'left' / 'right' means.
 */
export const sideOf = (s: SideName, call = 'side', frame?: number): Side => {
  if (s === 'L' || s === 'R' || s === 'left' || s === 'right') return canonSide(s);
  const old = nearest(String(s), ['left', 'right']);
  return unknownName('side', s, ['L', 'R'], call, frame, nearest(String(s), ['L', 'R']) ?? (old === undefined ? undefined : old === 'left' ? 'L' : 'R'));
};

/** stand({at}) is now stand({to}): the scene point to step to (walk and reach already say `to`). */
export const standOpts = <O extends {to?: unknown; at?: unknown}>(o: O): Omit<O, 'at'> => {
  if (o.at === undefined) return o;
  warnOnce(`stand({at}) is now stand({to})`);
  const {at, ...rest} = o;
  return {...rest, to: o.to ?? at};
};
