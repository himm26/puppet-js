# How it is built

The layout of the code, and what the library does not do well yet. Back to the [README](../README.md).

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


## Known limits

- Movement is hand-written key poses plus smoothing; it can still read as stiff. `docs/research/motion-libraries.md` covers the option of driving it from motion capture.
- Faces past profile, looking far down, and the infant-to-elder age range still need work.
- Checks: `scripts/check.sh` runs `tsc`, the numeric assertions (`scripts/numbers.ts`), the hull, Follow, stale-state, frame-order and memory tests, strict mode, an SVG golden gate over ten scenes, doc-drift detection and pixel-diff stills. There is no unit-test framework.
- Rendered output (`out/`) is not in the repo.
