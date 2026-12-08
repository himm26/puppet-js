# stage-moves

A plugin for puppet-js: a moonwalk, five jump styles, three dances and a fight kit, all as named moves (`defineMove`). It
reads only the public package (`src/index`); nothing under `src/` is changed or imported from its inside.

```ts
import '../plugins/stage-moves';            // defines the moves and installs them as methods
import {character} from '../src/index';

character(kai, {facing: 70, place}).at(10).moonwalk(100).starJump().spinJump().groove(4).combo();
```

Or call them as values: `import {moonwalk} from '../plugins/stage-moves'` then `.do(moonwalk, 100)`.

## The moves

| Move | Call | Frames | What it does |
|---|---|---|---|
| moonwalk | `moonwalk(frames = 90, speed = 0.55, cycle = 26)` | frames + 24 | Turns his back to where he is going and glides that way. The legs run a forward-walk cycle (flat foot slides, the other rises on its toes). |
| starJump | `starJump(height = 1.15)` | 49 | Arms and legs thrown wide at the top. |
| tuckJump | `tuckJump(height = 1.35)` | 56 | Knees pulled up to the chest, hands on the shins. |
| spinJump | `spinJump(height = 1.2)` | 56 | A full turn in the air, arms drawn in. |
| splitLeap | `splitLeap(height = 1, forward = 1.1)` | 55 | Forward in a split, one leg ahead, one behind. |
| heroLand | `heroLand(height = 1.05)` | 67 | A drop with the arms wide, then deep onto one fist. |
| groove | `groove(beats = 8, beat = 18)` | beats x beat + 12 | A relaxed two-step bounce, shoulder roll, head nod. |
| disco | `disco(points = 4, beat = 22)` | points x beat + 10 | The point to the sky and across to the hip, swapping sides. |
| robot | `robot(steps = 8, hold = 7)` | steps x hold + 8 | Stiff snaps: head clicks round, arms square to right angles. |
| guard | `guard(len = 40)` | len | A bladed fighting stance with a small bounce. Stays on until `relax()`. |
| relax | `relax()` | 14 | Ease out of the guard. |
| jab, cross | `jab({high})`, `cross({high})` | 24 | Lead-hand and rear-hand punch from the guard. |
| kick | `kick(side = 'R', high = 1)` | 32 | A front kick from the guard. |
| block, dodge | `block(len = 26)`, `dodge('L' \| 'R')` | len + 6, 26 | Arms over the face; a weave under a punch. |
| combo | `combo()` | 140 | Guard, jab, jab, cross, kick, relax. |

Fight moves start and end in the guard, so call `guard()` first and `relax()` last (`combo()` does both).

## How it works, and what to know

- Jumps are the library's own `jump()` with its five beats given fixed lengths; a layer over the air beat adds the style.
- Fights and jump styles use `every()` (the last word on the pose) so they can time their own blends; `pose(fn, {dur})` threw until its
  argument check was fixed (it treated `pose`'s options like `arm`'s values).
- The moonwalk glide is the library's own `walk()`; the body is turned round over it with `pose`. The move ends in a
  stand and hands the head back with `look(null)`.
- A function given to `pose`, `arm` or `every` must declare all of `(under, t, f)` (the library warns about two).
- The moves are tuned on Kai and smoke-tested on Kai and Mira. Another build's arms and legs may want other angles.

## Check and preview

```sh
plugins/stage-moves/smoke.sh                    # every move, 2 skins, every frame finite
node_modules/.bin/remotion still plugins/stage-moves/preview/Root.tsx StageMoves1 out/stage-moves-1.png --frame=0 \
  --browser-executable="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"     # sheets 1..3; StageReel renders the video
```
