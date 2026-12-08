# Guide

The features beyond the basics in the [README](../README.md): holding things, direct control of the body, talking, styles and the scene camera. The full reference is [for-agents.md](for-agents.md).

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
