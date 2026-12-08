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

- **Walk and run with a speed** (stroll to brisk, jog to sprint). Planted feet do not slide.
- **Smoothing:** every body part follows its target through a spring, so moves overlap and nothing stops dead. `smooth` per character, `.snap()` for sharp moments.
- **Any view:** a 3D skeleton projected to 2D, so a character can face any direction.
- **Characters from a spec:** `makeBody({height, age, build, fem, ...})` and `makeHead({...})`. Five are included at true relative heights: Kai, Mira, Leela, Dev and Him (`characters/`, also importable as `puppet-js/characters`).
- **Several characters in one scene:** look at each other, hand a prop over, draw in depth order.
- **Lighting:** cel shading with a scene light, rim light and coloured glows.

For agents: [docs/for-agents.md](docs/for-agents.md) is the generated reference (controls, built-in moves, named moves, recipes, how to check a move); [docs/for-moves.md](docs/for-moves.md) says how to promote a move into the library.

The library draws characters only. Rooms, furniture and props belong to the scene.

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

## More

- [Guide](docs/guide.md): holding things (grips), direct control of every part, talking from a voice clip, styles (hair, eyes, posture) and the scene camera.
- [How it is built](docs/architecture.md): the folders, what each one does, and the known limits.
- [Reference](docs/for-agents.md), [spec](docs/spec.md), [writing your own moves](docs/for-moves.md), [rendering](docs/rendering.md), [glossary](GLOSSARY.md).

## License

[MIT](LICENSE). The motion joining follows techniques from [CharAI](https://github.com/riponcm/CharAI) (Apache-2.0); see [NOTICE](NOTICE).
