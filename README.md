# puppet-js

**A 2D character library for code-made video.** Define a character once as data, then direct it with short, frame-pure calls. Think "three.js for characters".

Hand-animating characters in 2D motion videos is slow, and the movement kept coming out wrong. Here a scene only says *what happens* (walk, sit, drink, run); the library works out the body.

Status: **v0.4, experimental.** The API may still change.

- **Docs:** [spec](docs/spec.md) (the whole vocabulary in about 1,000 tokens) · [reference](docs/for-agents.md) · [writing your own moves](docs/for-moves.md) · [rendering](docs/rendering.md) · [glossary](GLOSSARY.md)
- **Agents:** read [SKILL.md](SKILL.md) first. [llms.txt](llms.txt) indexes everything else.
- **Plugins:** [plugins/stage-moves](plugins/stage-moves/README.md) adds moonwalk, jumps, dance and fight moves without touching the library.
- **License:** [MIT](LICENSE)

## Meet Kai and Mira

Five characters ship with the library (Kai, Mira, Leela, Dev and Him). Two of them, as profile cards: the body from five sides, in motion, the lineup, and every face.

| | Kai | Mira |
|---|---|---|
| Height | 172 cm | 164 cm |
| Age and build | adult, slim | 22, slim |
| Clothes | oversized hoodie, relaxed trousers, sneakers | coral t-shirt, indigo midi skirt, white canvas sneakers |

![Kai's profile card](docs/img/profile-kai.jpg)

![Mira's profile card](docs/img/profile-mira.jpg)

## What they can do

Every character can do all of this. Each action is one call, and you can drive any joint yourself when you need to.

| Group | Actions |
|---|---|
| Move | `stand`, `sit`, `walk`, `run`, `jump`, `step`, `pause` |
| Arms and hands | `wave`, `reach`, `hold`, `carry`, `give`, `drink`, `rest`, `hand` |
| Objects | `pickUp`, `putDown`, `press`, `write`, `unlock` (shipped moves, used with `.do`) |
| Face and eyes | `face` (neutral, tired, happy, surprised, effort, guilty, angry, sad, sceptical), `look`, `mood` (neutral, tired, alert, heavy) |
| Talking and others | `say` (the mouth follows a voice clip), `listen`, `react('startle')` |
| Your own control | `arm`, `pose`, `every`, and `defineMove` to name a move of your own |
| Plugin: [stage-moves](plugins/stage-moves/README.md) | `moonwalk`, `starJump`, `tuckJump`, `spinJump`, `splitLeap`, `heroLand`, `groove`, `disco`, `robot`, `guard`, `jab`, `cross`, `kick`, `block`, `dodge`, `combo` |

```ts
kai.at(0).walk({to: door}).at(120).wave('R').face('happy')
mira.at(60).sit(sofa).at(100).drink('R', 'cup').look(kai.head())
```

Full list with every option: [docs/for-agents.md](docs/for-agents.md).

## What a scene looks like

```ts
import {character} from './src';
import {kai} from './characters';

const kaiScript = character(kai, {facing: -50, at: door})
  .at(0).walk({speed: 0.9, to: spot, mood: 'tired'}).face('tired', {dur: 60})
  .sit(sofa, {slouch: 0.55})
  .at(250).hold('R', 'phone', {from: 'pocket'}).look('phone', {head: 0.3})
  .at(330).react('startle')
  .at(356).stand({fast: true})
  .at(368).run({speed: 1.3});

// every frame is a pure function of the frame number
const fr = kaiScript.frame(f, place);   // {rig, pose, face, contacts, held, ground, sway, ...}
```

Then draw it with the React view: `<CharacterView skin={kai} rig={fr.rig} face={fr.face} light={light} />`.
The full version of this scene is `playground/FiveMore.tsx`.

## What it does

- **Actions:** stand, sit, walk, run, jump, hold, carry, give, reach, drink, wave, rest, look, face, pose, mood, react.
- **Walk and run with a speed** (stroll to brisk, jog to sprint). Planted feet do not slide.
- **Smoothing:** every body part follows its target through a spring, so moves overlap and nothing stops dead. `smooth` per character, `.snap()` for sharp moments.
- **Any view:** a 3D skeleton projected to 2D, so a character can face any direction.
- **Characters from a spec:** `makeBody({height, age, build, fem, ...})` and `makeHead({...})`. Five are included at true relative heights: Kai, Mira, Leela, Dev and Him (`characters/`, also importable as `puppet-js/characters`).
- **Several characters in one scene:** look at each other, hand a prop over, draw in depth order.
- **Lighting:** cel shading with a scene light, rim light and coloured glows.

For agents: [docs/for-agents.md](docs/for-agents.md) is the generated reference (controls, built-in moves, named moves, recipes, how to check a move); [docs/for-moves.md](docs/for-moves.md) says how to promote a move into the library.

The library draws characters only. Rooms, furniture and props belong to the scene.

## Holding things

A thing in a hand is scene art plus the ways it can be held. A grip says what the held part is like (a `bar`, a `slab`
or a `ball`, and how thick) and how to hold it; the hand closes its fingers on it, and the drawing goes where the held
part sits, mirrored for the other hand. Draw things upright for a character at scale 100 (a hand is about 42 units
long).

```tsx
const mug: Thing = {
  draw: <g>...</g>,                                                 // origin anywhere; `at` is in the same units
  grips: {
    body: {shape: 'bar', size: 22, at: [0, 0]},                     // fingers round it, thumb round the other side
    handle: {shape: 'bar', size: 3, at: [17, 0], from: 'right',     // the hand comes from the right
      in: 'fingers', fingers: ['index', 'middle'], thumb: 'top'},   // two fingers through, thumb on top
  },
};
kai.at(40).carry('R', 'mug', {steady: true, by: 'handle'}).at(90).drink('R', 'mug', {by: 'body'});
<CharacterView skin={kai} rig={fr.rig} held={heldIn(fr, {mug})} />
```

What a grip can say (`src/draw/grips.ts`):

- `shape`, `size`: the held part: `bar` (a handle, a neck, a strap, a pen), `slab` (a phone, a book), `ball` (an apple).
- `at`, `axis`, `from`: where it is on the drawing, which way points toward the thumb, which side the hand comes from.
- `in`: `palm` (closed round it), `fingers` (hung past the knuckles: a strap, a handle), `tips` (a pen).
- `fingers`, `rest`: which fingers close on it; the others curl in, or stay loose with `rest: 'open'`.
- `thumb`: `around`, `top`, `along` (a slab's edge), `loose` or `tip`.
- `hand`: bend any joint yourself: `{curl: {ring: [40, 60, 30]}, thumb: {bend: [20, 30]}, turn: 70}`.

A slab turns in 3D and shows its `back` drawing when its front faces away. To change a grip for one moment only, set
`grip` on what the hand holds: `{...heldIn(fr, things).R, grip: {fingers: ['index']}}`. Sheet: `Grips`.

## Direct control

The moves above are shortcuts. Every part can also be driven straight from the script, with fixed values or functions
of time (t: frames since the call, f: the frame), blended and smoothed like any move:

```ts
kai.at(20)
  .arm('R', (t) => ({to: [0.62 + 0.08 * Math.cos(t / 5), -0.55, -0.18 + 0.08 * Math.sin(t / 5)],
                     space: 'chest', hand: 'grip', exact: true}))           // stir: the arm follows a path
  .hand('L', {shape: {curl: {index: [0, 2, 0]}}})                          // any joint of a hand, over any move
  .pose((p, t) => ({head: {...p.head, pitch: p.head.pitch + 6 * Math.sin(t / 7)}}))  // on top of what the body does
  .at(90).every((p, f) => ({...p, spine: p.spine + 10}));                  // the last word, every frame
```

`arm` runs until the next arm move; `exact: true` follows its path with no smoothing lag. `hand(side, {})` and
`pose({})` let go. Sheet: `Control`.

## Talking

Bake a voice clip once, then let a character say it:

```sh
scripts/talk.sh public/voice/line.mp3      # -> public/voice/line.talk.json (mouth shapes, beats, phrases)
```
```ts
import line from './public/voice/line.talk.json';
him.at(30).say(line);                      // mouth follows the clip; small nods and brow raises on stressed words
dev.at(0).listen(him);                     // looks at him, nods now and then at the end of his phrases
// the scene plays the audio itself: <Sequence from={30}><Audio src={staticFile('voice/line.mp3')} /></Sequence>
```

Shapes come from the sound alone (loudness and brightness), so any voice or language works, offline. Tune the shapes in `src/head/mouths.ts` (sheet: `Mouths`); the full scene is `playground/Chat.tsx`. Background: `docs/research/talking.md`.

## Styles

Hair, eyes, brows and posture come from named catalogues, so a new character is mostly picking names:

```ts
makeHead({age: 27, shape: -1, face: 'square', eyes: ['almond', 'narrow'], brows: 'thick', hair: 'side-part', set: {beard: 0.45}})
makeBody({height: 180, age: 27, build: 'broad', posture: 'relaxed'})
```

- Hair: `src/head/hair/styles.ts` (short, wisps, bob, long, ponytail, bun, side-part, waves).
- Eyes: `src/head/eyes.ts`. Brows: `src/head/brows.ts`. Several combine: `brows: ['thick', 'straight']`.
- Posture: `src/body/postures.ts` (upright, relaxed, slouch, confident, shy, tired, stooped), added to what the age and build give.

A new style is one entry in its file. A new kind of drawing (braids, tight curls, glasses) is a new file next to `hair/locks.ts`. See all of them side by side: `scripts/still.sh Hairstyles`, `Brows`, `Eyes`, `Postures`.

## A scene camera (perspective)

Without a camera each character has one fixed `Placement`, so size never depends on distance. Add a stage and the library gives every character an on-screen anchor and size from where it stands, every frame:

```ts
const stage = camera({horizon: 600, height: 1.5, focal: 1700});   // horizon y px, camera height m, focal px
const kaiT = character(kai, {facing: 90, place: stage.at(kai, [-9.5, 13])});   // ground [X right, Z away], metres
kaiT.at(0).run({to: [9.5, 13]});                                   // to, seats, look and give: all in metres
const fr = kaiT.frame(f);                                          // no placement argument
byDepth(frames.map((fr) => ({fr, depth: depthOf(fr)})))            // far to near, across any characters
stage.project([X, Y, Z])                                           // {x, y, k}: draw ground and props (k = px per metre)
```

Things to know:

- Farther means smaller and higher on screen; walking toward the camera grows the character smoothly. Real heights stay true (two people at the same depth keep their height ratio).
- One scale per character, taken at its ground position (the hips' depth), and tilted to the angle the camera sees its feet at. A foot's screen position follows the camera exactly only at the anchor; across a body the error is a few px at normal distances.
- In a staged scene every point you type is in metres: `[X, Z]` on the ground, `[X, Y up, Z]` in the air. `look(other.head())` works as before. Props: `stage.depth(Z)` gives the depth for `byDepth`.
- No `cam` in the placement means the old behaviour, unchanged.
- The camera is fixed (no pan or zoom yet), and a character is not turned by being off the camera axis.

## How it is built

The library is split by component. Only the files ending in `.tsx` use React; everything else is plain TypeScript.

- `src/body/`: the skeleton (FK and 2-bone IK), poses, and body proportions from a spec (`makeBody`).
- `src/head/`: the 3D head form, presets (`makeHead`), face features (brows, beard, freckles), expressions, and `Head.tsx` that draws it.
- `src/motion/`: the timeline (`character()`), gait (walk, run), smoothing, automatic life (breath, idle, blinks), and `actions/`: stand, sit, jump, arms, look, startle.
- `src/scene/`: the camera and the scene light.
- `src/draw/`: draws the body (`Character.tsx`): shading geometry, hands, and `clothes/` with one file per garment.
- `src/math.ts`, `src/types.ts`: shared maths and the types every part uses.
- `characters/`: one folder per character (`index.ts`, `head.ts`, `body.ts`), as data.
- `playground/`: test scenes and check sheets, as [Remotion](https://www.remotion.dev) compositions.
- `scripts/`: render a frame or a clip, show a character's profile, and the pre-commit check.

Units are head heights. Character space is X forward, Y up, Z to the character's left.

## Running it

Rendering uses [Remotion](https://www.remotion.dev) 4, React 18 and Google Chrome.

`package.json` lists only `react` as a peer dependency, so install the rest yourself:

```sh
npm install remotion @remotion/cli react react-dom
```

The scripts assume Chrome at its default macOS path; edit the path in `scripts/` on other systems. The library ships as TypeScript source (`src/index.ts`), so it needs a bundler that compiles TypeScript, such as Remotion's.

```sh
scripts/still.sh FiveMore 300          # one frame  -> out/FiveMore.png
scripts/render.sh FiveMore             # a clip     -> out/FiveMore.mp4
scripts/render.sh FiveMore alpha       # transparent ProRes 4444, for video editors
```

Formats: `mp4`, `alpha`, `webm`, `gif`, `png`. Details are in [docs/rendering.md](docs/rendering.md). Compositions are listed in `playground/Root.tsx`; the two showcase scenes are `FiveMore` (one character) and `Tea` (three).

Before every commit run `scripts/check.sh`. It type-checks the code, runs the numeric, strict and SVG-golden checks, and compares a set of reference pictures with the last accepted ones. If a change is meant to look different, `scripts/check.sh accept` keeps the new pictures.

## Known limits

- Movement is hand-written key poses plus smoothing; it can still read as stiff. `docs/research/motion-libraries.md` covers the option of driving it from motion capture.
- Faces past profile, looking far down, and the infant-to-elder age range still need work.
- Checks: `scripts/check.sh` runs `tsc`, the numeric assertions (`scripts/numbers.ts`), the hull, Follow, stale-state, frame-order and memory tests, strict mode, an SVG golden gate over ten scenes, doc-drift detection and pixel-diff stills. There is no unit-test framework.
- Rendered output (`out/`) is not in the repo.

## License

[MIT](LICENSE). The motion joining follows techniques from [CharAI](https://github.com/riponcm/CharAI) (Apache-2.0); see [NOTICE](NOTICE).
