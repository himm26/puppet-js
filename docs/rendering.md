# Rendering

puppet-js draws with React SVG, and Remotion turns the frames into files. Every frame is a pure function of
the frame number, so frames can render in any order and in parallel.

## From this repo (the playground)

```
scripts/still.sh <Composition> [frame] [name]     # one frame  -> out/<name>.png
scripts/render.sh <Composition> [format] [frames] # a clip     -> out/<Composition>.<ext>
```

| format | file | use it for |
|---|---|---|
| `mp4` (default) | `.mp4` (H.264) | watching, sharing, a finished shot with its background |
| `alpha` | `.mov` (ProRes 4444) | a transparent character clip to drop into a video editor |
| `webm` | `.webm` (VP8) | a transparent clip for the web |
| `gif` | `.gif` | a quick preview (half size, every second frame) |
| `png` | a folder of PNGs | a transparent frame sequence |

`frames` is a range such as `0-89`. Without it the whole composition renders.

A transparent export only works when the scene draws no background: leave out the backdrop and render the
character (and any props) alone.

Compositions are listed in `playground/Root.tsx`. Size, frame rate and length are set there.

## Rules

- Always pass `--browser-executable` (the scripts do); without it the browser fails to open.
- No SVG `feTurbulence` filters: Chrome drops frames with them.
- No state and no unseeded randomness in anything that draws. A frame must look the same rendered alone.
