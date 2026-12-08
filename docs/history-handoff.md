# Handoff: puppet-js

A new project: a reusable 2D character library, a "three.js for characters". This file holds what the
earlier session learned. **Start with a discussion with the user, not with code.** The open questions are at the end.

## Why it exists

The user makes storybook-style animated videos in code (Remotion) for the kiln video pipeline. They rejected paid
image/video generation (too expensive) and 3D (too hard to add detail to and manage). The reference they admire is
SkyeWei's "I'll Start Tomorrow" (https://www.youtube.com/watch?v=F8zqVO8UqTM): hand-animated, with detailed
characters, bold colour lighting and fast cutting.

The user's own words: "We can make a detailed character in which we can control every move of him", and then "can we
build a library like three.js... we should build puppet-js".

Goal: draw a character once as a rigged puppet, then make every scene short code that says what the character does
(sit, hold the phone, look, feel). The library handles how the body does it.

## Who the user is

`~/.kiln/user.md` describes the user; read it first. In short:
- Short answers, one question at a time with a default.
- Say the plan and why before doing it.
- Say what was checked and what wasn't.
- No clickbait. Nothing is published ("we are testing, not publishing").
- English is not their first language, so their messages have typos. Read for intent.

## What exists already (a prototype, not the library)

Folder: `/Users/himanshupal/Movies/kiln/05-i-will-start-tomorrow/pictures/tries/characters/`

| file | what it is |
|---|---|
| `01-project/src/Sheet.tsx` | The character sheet. A `Char` type holds the parameters: skin, face width, iris colour, lid, look, brow fn, mouth, and hairBack / hairFront / clothes as render functions. `Bust` draws them (`headOnly` for the head alone). `Eye` handles lid droop, look offset, highlights and bags. `clumpPath` builds hair clumps. Four characters: **Kai (chosen lead)**, Mira, Dev, Juno. |
| `01-project/src/Motion.tsx` | A 12 s Kai bust motion test: blink, look away, phone up with blue glow, scroll, caught, slump. |
| `01-project/src/Figure.tsx` | The full-body puppet, v0. Forward kinematics from the hip: `Pose` = torso / head angles and `[upper, lower]` limb angles (0 = down, +90 = forward). It also has `joints()`, `mixPose`, `k()` keyframes, `blinkAt`, `MOUTH` presets, a phone prop and a glow. Limbs are outlined "tubes" and the head is Sheet's head at 0.55. |
| `01-project/src/Sofa.tsx`, `Fall.tsx`, `Bed.tsx`, `Fridge.tsx` | Four 10 s scenes using Figure (Fall, Bed and Fridge were written by sub-agents). |
| `stills/sheet-v2.png` | The four-character sheet. |
| `kai-*.mp4` | Rendered clips: motion, sofa, fall, bed, fridge. |

Rendering (Remotion 4.0.290, shared node_modules symlinked from `~/.kiln/remotion/node_modules`):
```
node_modules/.bin/remotion still src/index.ts <Comp> out.png --frame=N --browser-executable="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
node_modules/.bin/remotion render src/index.ts <Comp> out.mp4 --browser-executable="..."
```
Without `--browser-executable` the browser fails to open. Do **not** use SVG feTurbulence filters: Chrome drops
frames with them. For a hand-drawn wobble, jitter the paths every 4 frames instead.

The video's earlier style kit is `/Users/himanshupal/Movies/kiln/05-i-will-start-tomorrow/pictures/kit/storybook.tsx`.
It has the palette, smooth() and straight() hand-drawn paths, a Person, a 2-bone Arm IK whose elbow side is picked by
a score, and paper texture. Reuse its ideas.

## What the user saw wrong (the v0.1 targets)

From two frames of the sofa clip, the user asked "check the way he is sitting":
1. He perches on the front edge of the seat, and his back doesn't touch the backrest. He floats.
2. The cushions don't react. There's no dent, so he has no weight.
3. Both legs are drawn on exactly the same line, so they read as one thick leg. The feet point at the camera and dip below the floor line.
4. The torso is a stiff tube: no shoulders, no chest-to-belly curve. The arm comes out of the middle of the chest.
5. The neck is a long thin stick, so the head looks stuck on.
6. The front-facing head on a side-on body looks odd. It needs a three-quarter head. The brows read angry everywhere.
7. The arms are straight pipes with no elbow shape, the hands are balls, and the far arm disappears.

Also from the other clips: the walk is stiff (no heel-toe), nods read as sideways tilts (the head needs a pitch / down
view), the phone covers the mouth on the bed, the fridge-inside shot has a floating head with no shoulders, and
the phone glow washes the face pale instead of tinting it.

## Proposed design (to discuss, not decided)

| layer | does |
|---|---|
| Skeleton | Hip → spine → chest → neck → head; shoulders → arms → hands; hips → legs → feet. Joint limits. 2-bone IK for reach ("hand to phone") and foot planting. |
| Views | Front, three-quarter, side and back drawings per part, chosen by facing angle. A head pitch (looking down / up) for nods. |
| Hands | Drawn poses: open, fist, point, hold-phone, grip, relaxed, typing. |
| Face rig | Eyes (look target, lids, pupils), brows (raise, worry, anger as separate axes), mouth shapes, blush, sweat, tears. Expressions (tired, guilty, panicked, happy) are presets that blend. |
| Poses | A named library: stand, sit, slouch, lie back, sleep, reach, type, phone, plus a walk cycle. Poses blend. |
| Props | A sofa, chair, bed or fridge exposes contact points (seat, backrest, handle). Sitting plants the hips, leans the back and deforms the cushion. |
| Automatic life | Breathing, blinks, hair and hood spring lag, overlap, weight shift. |
| Light | Scene light colour and direction tint the shadow and rim layers. |
| Characters as data | Kai, Mira, Dev and Juno as configs (colours, hair, clothes, proportions). |
| Debug | A skeleton and joint overlay, plus a pose test sheet. |

Sketch of the scene API:
```ts
kai.at(frame).sit(sofa, {slouch: 0.6}).hold('right', phone).look(phone).face('tired')
```

Build order, each step proven by re-rendering one of the existing clips:
- **v0.1:** skeleton, IK, hands, three-quarter view, sitting on props. Redo the sofa clip.
- **v0.2:** face rig and automatic life. Redo the fall clip.
- **v0.3:** walk, side and back views, lying down. Redo the fridge and bed clips.
- **v0.4:** Mira, Dev and Juno from config.

Be honest with the user about the scope: the full set is comparable to a small Spine or Live2D.

## Open questions for the first discussion

1. **Renderer.** Remotion/React SVG only, or a renderer-agnostic core (also canvas, plain web, HyperFrames)? Default: a pure-TS core (skeleton, IK, poses, timeline) plus a React-SVG renderer for Remotion.
2. **How parts are drawn.** By hand in code (as now), or from SVG files drawn in a vector tool (Figma, Inkscape) and rigged by layer names? The second gives far more detail per character. This is the biggest decision.
3. **Look.** Keep the current flat cel look, or push toward SkyeWei's detail (painted shading, gradients, line weight)?
4. **Views.** Which do we need first: three-quarter only, or front, three-quarter and side?
5. **Where it lives and how videos use it.** `~/Documents/studio/character-js` as a local package linked into kiln video projects? Git from the start?
6. **Kai's design.** Lock it now, or revise it during the library work (brows, proportions, head-to-body ratio; currently chibi-ish, about 1:3)?
7. **Success test.** Is "the sofa clip looks right to the user" the v0.1 bar?

## Not part of this project, parked in video 05

Video 05 ("I will start tomorrow", `/Users/himanshupal/Movies/kiln/05-i-will-start-tomorrow`) has a full rough cut
with a real-recording soundtrack (`rough-cut.mp4`, credits in `CREDITS.md`). Open items there:
- Re-voice "Today." (the take is bad).
- Probably rename the video, since the title duplicates SkyeWei's 9.4M-view video.
- Possibly rebuild the pictures with puppet-js, bolder colour lighting, a recurring desk-from-behind anchor shot and faster cuts.

Those belong to that video's session, not this one.
