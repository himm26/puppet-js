// Test things for two-handed holds (plan 4, ticket 04): a moving box and a serving tray. Drawn upright for a character at
// scale 100 (his head is 100 units; Kai's whole body is about 3.7 heads, so 1 unit is about 0.5 cm of a person), as seen
// from in front of him (his left hand is on the drawing's right), origin at the middle.

import React from 'react';
import type {Thing} from '../src/draw/grips';

const ink = '#2b2233';

/** A moving box, about 40 x 30 cm: 90 wide, 66 tall; the hands on the middle of the two sides, a little below half height. */
export const box: Thing = {
  draw: (
    <g>
      <rect data-thing="box" x={-45} y={-33} width={90} height={66} rx={3} fill="#c79a62" stroke={ink} strokeWidth={2.5} strokeLinejoin="round" />
      <rect x={-45} y={-33} width={90} height={14} fill="#b0844f" stroke={ink} strokeWidth={2.5} />
      <rect x={-12} y={-33} width={24} height={14} fill="#e9e2d0" stroke={ink} strokeWidth={2} />
      <path d="M-34 -2 L34 -2 M-34 6 L20 6" stroke="#9a6f3e" strokeWidth={2.5} strokeLinecap="round" />
      <rect x={-36} y={8} width={14} height={9} rx={4.5} fill="#8a6234" stroke={ink} strokeWidth={1.5} />
      <rect x={22} y={8} width={14} height={9} rx={4.5} fill="#8a6234" stroke={ink} strokeWidth={1.5} />
    </g>
  ),
  side: (
    <g>
      <rect data-thing="box" x={-33} y={-33} width={66} height={66} rx={3} fill="#b9895a" stroke={ink} strokeWidth={2.5} strokeLinejoin="round" />
      <rect x={-33} y={-33} width={66} height={14} fill="#a47749" stroke={ink} strokeWidth={2.5} />
      <path d="M-24 -2 L24 -2" stroke="#8a6234" strokeWidth={2.5} strokeLinecap="round" />
    </g>
  ),
  base: 33,
  grips: {
    L: {shape: 'slab', size: 4, at: [45, 6], axis: -90, from: 'left', thumb: 'top'},
    R: {shape: 'slab', size: 4, at: [-45, 6], axis: -90, from: 'left', thumb: 'top'},
  },
};

/** A serving tray, about 45 x 35 cm, seen from a little above: 100 wide, its top surface a flat oval-cornered slab with a cup and a plate on it; held under the two short edges. */
export const tray: Thing = {
  draw: (
    <g>
      <path d="M-50 4 L-44 14 L44 14 L50 4 Z" fill="#6f7479" stroke={ink} strokeWidth={2} strokeLinejoin="round" />
      <path d="M-40 -26 Q-40 -30 -35 -30 L35 -30 Q40 -30 40 -26 L52 2 Q52 6 47 6 L-47 6 Q-52 6 -52 2 Z" fill="#a9aeb3" stroke={ink} strokeWidth={2} strokeLinejoin="round" />
      <path d="M-33 -23 L33 -23 L43 0 L-43 0 Z" fill="#c9cdd1" stroke="#7d8287" strokeWidth={1.5} strokeLinejoin="round" />
      <ellipse cx={-16} cy={-9} rx={15} ry={6} fill="#efe9dd" stroke={ink} strokeWidth={1.5} />
      <path d="M12 -8 L28 -8 L26 -26 L14 -26 Z" fill="#e9e2d0" stroke={ink} strokeWidth={1.5} strokeLinejoin="round" />
      <ellipse cx={20} cy={-26} rx={6} ry={2} fill="#6b4a3a" stroke={ink} strokeWidth={1} />
    </g>
  ),
  side: (
    <g>
      <path d="M-38 6 L-34 14 L34 14 L38 6 Z" fill="#6f7479" stroke={ink} strokeWidth={2} strokeLinejoin="round" />
      <path d="M-40 -4 L40 -4 L40 6 L-40 6 Z" fill="#a9aeb3" stroke={ink} strokeWidth={2} strokeLinejoin="round" />
      <path d="M-14 -4 L-14 -22 L4 -22 L4 -4 Z" fill="#e9e2d0" stroke={ink} strokeWidth={1.5} strokeLinejoin="round" />
    </g>
  ),
  base: 14,
  grips: {
    L: {shape: 'slab', size: 4, at: [50, 8], axis: -90, from: 'left', thumb: 'top'},
    R: {shape: 'slab', size: 4, at: [-50, 8], axis: -90, from: 'left', thumb: 'top'},
  },
};
