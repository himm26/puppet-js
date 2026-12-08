# How to promote a named move into the library

A move that works in a project (made with `defineMove`, called with `.do(...)`) can be shipped so every project and
agent gets it (docs/adr/0003). Shipped moves live in `src/moves/`, one file each, exported together as `moves`:
`kai.do(moves.wave, 'R')`. The agent reference lists them from `moveList()`, so it can't drift.

## The gate

A move gets in when all of these hold:

1. Its contact sheet and miss report are clean (`checkMove`, `scripts/checkMove.ts`: no target misses above the
   threshold, the channels it holds and its hand-back frame are the ones you mean).
2. Numbers tests pin it (`scripts/numbers.ts`, a block named for the move: its frames, and its hand-back).
3. The human has approved its renders (a playground sheet next to the reference photos). Do not ship on your own say.
4. It uses only the public calls and controls, and has `args` and `about` (one line) in its `defineMove` options.

## The steps

1. Move the file into `src/moves/<name>.ts`; import from `../motion/moves`, `../motion/kit` and `../motion/timeline`.
2. Give it `args` (as you would write them in the signature) and `about` (one line). If the name is also a method of
   `Character` (`wave`, `drink`, `hold`...), pass `method: false` so `defineMove` doesn't throw; it keeps its plain name
   and is called as `moves.<name>`. A move with a new name may leave the method form on.
3. Add it to the `moves` group in `src/moves/index.ts`.
4. Point the playground sheet and the numbers test at `moves.<name>` from `src/index`.
5. Run `scripts/check.sh` and render the sheet (`scripts/still.sh <Sheet> 0`); send the renders for sign-off.
