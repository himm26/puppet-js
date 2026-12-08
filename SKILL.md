---
name: character-js
description: Direct a 2D character (walk, sit, reach, pick up, drink, wave, talk) in a code-made video with puppet-js. Use when a task says a character should move, hold something or act in a scene, and you cannot watch the video.
---

# puppet-js

A character is data (`characters/kai/`); a scene says what it does with frame-pure calls: `character(kai, ...).walk({to: [4, 3]}).at(40).wave('R')`. The same frame number always gives the same answer, so you check a scene without playing it.

## Start here, in this order

1. `scripts/spec.sh` (or `docs/spec.md`): the whole vocabulary in about 1,000 tokens. Read it all before writing.
2. `docs/for-agents.md`: the long reference. Do not read it whole (about 25k tokens): open only the section the spec names in [brackets] for the call you are using.
3. `GLOSSARY.md`: what the terms mean (control, channel, move, beat, Underneath).
4. `llms.txt`: index of every doc, decision, proof and check scene.

## The loop

1. Add your scene to `checkScenes` in `playground/checkScenes.ts`: a function that builds the character with your calls, and the frames to look at.
2. `scripts/scene.sh <scene>`: builds it, checks it, writes the still sheet. Clean prints one line. Otherwise it prints facts, worst first (call, frame, value, limit), then only what changed since the last run.
3. Read the facts. Open the sheet it names (`out/sheet-<scene>.png`) only when a fact does not explain itself or the picture is the point.
4. Fix the call, run again. Repeat until clean. `scripts/report.sh <scene> --full` gives the long report; `--fresh` forgets the last run.

Before a commit: `scripts/check.sh`.

## Three rules that cause most mistakes

1. Use what exists, do not rebuild it. Shipped moves (`moves.wave`, `drink`, `pickUp`, `putDown`, `press`, `write`, `unlock`) and the exported things (`cup`) already do the grip, the reach and the held thing. Your own move is `defineMove(name, recipe)`, not a copied function. If you are writing `as any`, hand-drawing a prop, or setting joints by hand, the spec has a call you missed.
2. Units and places. Time is frames (30 a second), angles are degrees, distances are head heights, sides are `'L'` and `'R'`. Character space is X forward, Y up, Z to his left. `walk`, `run`, `jump`, `step` and points in the scene need a `camera` scene with the character placed on it; a walk stays on one level (go to the edge, then `step` or `jump`).
3. Trust the errors and the checks, not your guess. A wrong name or out of range value throws with the call, the frame, the allowed values and the nearest match: fix it from that text, do not wrap it in try or clamp it. Nothing is clamped silently. A clean check means the numbers hold; it does not mean the picture looks right, so look at the sheet once before you call it done.

## What is not built

Climbing, ramps and stairs to walk on, and anything past the Known limits section of `docs/for-agents.md`. If the task needs one, say so and stop; do not fake it with a different move.
