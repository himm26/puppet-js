// Moves the library ships, as one group: `kai.do(moves.wave, 'R')`. They keep their plain names and are not added as
// methods (Character already has wave() and drink(); those stay as they are). To add one: docs/for-moves.md.

import {wave} from './wave';
import {drink} from './drink';
import {pickUp, putDown} from './pick';
import {press, write, unlock} from './touch';

export const moves = {wave, drink, pickUp, putDown, press, write, unlock};

/** Every shipped move for the agent reference: `moves.<name>`, its arguments and a one-line description, from the move itself. */
export const moveList = (): {name: string; args: string; about: string}[] =>
  Object.entries(moves).map(([key, m]) => ({name: `moves.${key}`, args: m.args ?? '', about: m.about ?? ''}));
