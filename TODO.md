# To-do

One list for everything still to do. Add new items at the bottom of their section; tick them off when done.

## Top priority

The goal: whatever an agent wants the character to do, it can make him do it (docs/adr/0003). Five plans, in order;
each gets its own grilling and spec when its turn comes.

- [x] **Plan 1: controls and named moves.** One list of controls (each describes itself), `defineMove` as a recipe
  over them (`kai.at(100).do(stir, 'R', cup)`), loud errors with the fix in the message, a generated
  `docs/for-agents.md`, contact sheets and miss reports. Quality test: `wave` and `drink` rebuilt as named moves match
  the built-ins.
- [x] **Plan 2: beats inside built-in moves.** Built-in moves split into named beats an agent can override one at a
  time (`jump({crouch: ..., air: ..., land: ...})`), starting with `jump` and `walk`. Done: jump beats (crouch, push,
  air, land, recover), walk/run stride, favour, start/stop, beat functions, `atBeat`, beat list and errors, sheets by
  beat; Leela's calm jump and a limp approved.
- [x] **Plan 3: ground the scene describes.** Blocks, ramps, stairs or a height function on the scene; standing on
  levels, `step`, `jump({to})`, a landing that scales with the drop, shadows on the ground, feet checks; ledge drop,
  box jump and curb step approved (GroundProof).
- [x] **Plan 4: reach and hands (mechanics).** Follow (shoulder, chest, hips, toes; hinge before squat), locks and
  out-of-reach errors, `with` (fingertip, pinch, a thing's point), `angle`/`turn`, `kai.things()`, two-handed holds,
  `pickUp`, `putDown`, `press`, `write`, `unlock` with beats, reach checks in the miss report and Debug, the "Reach and
  hands" agent reference. ReachProof was not approved (2026-12-05): big objects are bare points to him, so he clips
  the shelf, doesn't know where to stand at a door or how to sit at a desk. Its approval waits on plan 5. `give` stays
  without Follow (the Tea picture as approved).
- [ ] **Plan 5: objects in 3D.** An object describes itself once, in metres, from simple solids (a desk = top slab and
  legs, a shelf = box and planks, a door = slab with a lock point), placed with a position and a turn, plus what it is
  for: surfaces (desk top, shelf plank, seat), grips from its shape, spots (lock, button), its front. Kai reads it:
  never passes through it, works out where to stand or sit to use it, rests hands and hips on its real surfaces, so
  `kai.unlock(door)` or `kai.write(desk)` need no hand-placed points. Drawing: the scene first; later the library draws
  the shapes in the cel look through the same camera; a Blender model (glTF) last and optional (layering hand vs
  object is the hard part). Proof: ReachProof's four scenes, judged against photos. Needs its own grilling.

- [ ] **Simple recipes as good as built-ins:** a plain recipe (key targets, default blend) still misses the built-in
  wave/drink by 0.2–0.3 head heights at the fastest frames (plan 1, ticket 10). Likely fix: change the default ease
  (smoothstep) and the smoothing's anticipation window for long keys; shifts existing scenes, so re-approve pictures.

## Done

- [x] **Direct control of any body part over time:** `arm`, `hand`, `pose` as values or functions of time, smoothed and blended like moves, and `every` for the last word each frame (sheet: `Control`).
- [x] **`scripts/check.sh`**: type check, speed and reference pictures before every commit. Drawing a character went from 12.6 to 8.4 ms a frame, motion from 0.8 to 0.4 ms.
- [x] **Scene camera with perspective** (`camera()`): characters further back are smaller and drawn behind; walking toward the camera grows. Fixed the depth-order bug.

## Camera

- [ ] Camera moves: pan, zoom, follow a character, drone fly-over (camera height changing).
- [ ] High "drone" shot at 45–55° tilt (works today; make a demo once perspective lands).
- [ ] True top-down shot (75–90°): head drawn from above (crown, hair, ears), soft ground shadow under each character.
- [ ] A character off to the side of the camera should look slightly turned (today someone walking at the camera from the far left still looks face-on).
- [ ] Characters very close to the camera (under ~1.5 m) are untested.
- [ ] Camera scenes not yet checked: sitting and standing up, the Debug view, `smooth: 0`.

## Motion

- [ ] Stumble and recover: toe catches, body pitches, 2–3 catch-steps, back into the walk (approved).
- [ ] See–stop–turn–run: both arms reach forward together in the first strides after the turn; the look at the target is too small.
- [ ] Run stop is too upright and timid: drop the hips and pitch the torso forward.
- [ ] Walk: lowest hip point should come just after the heel lands, not at it; heel-strike knee 15° (real ~5°), heel angle 18° (real ~25°).
- [ ] Run: toe-off knee 35° (real ~20°); head bobs more than the hips (should be less).
- [ ] Toe-out is fixed at 10° (real 5–7°).
- [ ] Front view: the pivot step briefly crosses the legs.
- [ ] Remaining jerky arm joins: the startle in scene 1, Mira's wave.
- [ ] More mood names (only neutral, tired, alert, heavy exist; e.g. calm, happy, sad).
- [ ] Ideas for later: sitting on the floor with a hand down, two characters pushing, cartwheel or roll.
- [ ] Ground, after plan 3: walking and running up and down stairs and slopes (the gait follows the ground); a running
  jump (`run().jump()`); a roll after a high drop; climbing onto something above hip height; falling off an edge;
  moving ground (platforms, lifts).
- [ ] Ground jumps, noticed on GroundProof: a jump off a ledge still leaps high with the arms overhead (real: a low hop,
  arms forward); a box jump has no knee tuck and lands upright then sinks into the drop crouch; the 1 m landing's trunk
  is near flat (real ~40°); the hoodie drawstring stretches to the ground at the push.
- [ ] Ground, camera scenes: the hips bump 4–6 cm for a frame as a step crosses an edge (`levelAt` samples z only at the
  centre x; a 9×3 grid fixes it, about four lines in skeleton.ts).
- [ ] If hand-made motion is still not natural enough: play one recorded motion-capture clip as a plain data file.
- [ ] Flips and turning over (found making a backflip with plan 2's beats, branch `backflip-try`): a whole-body turn in
  the pose that the smoothing never unwinds the long way round; scene light fixed to the scene when a body or head turns
  over (faces and hair go purple/grey upside down); contact shadows that follow the body in the air; a flip any
  character can use (today it needs Leela's body sizes); beat ranges wide enough for a flip's arm swing.
- [ ] Both jumps lean back at take-off (head behind the feet); the calm jump's push can fix it, the built-in should too.
- [ ] Reach: weight (a heavy box leans him back, a slower lift, a wider stance).
- [ ] Reach: stepping to reach (today a point past every Follow stage throws).
- [ ] Write: pen lifts between words; `write` takes only a width of loops, not a path or text.
- [ ] Unlock: his face is about 20 cm from the door (real 40–50 cm); kai's arm is short for key plus hand.
- [ ] Two-handed pick off the floor: the far hand dips toward the floor before both hands land on the box.
- [ ] A lying thing (`Frame.things`) is drawn upright; a pen lying flat on a desk is untested.

## Drawing

- [ ] New ways to draw hair (each a file next to `head/hair/locks.ts`): braids, tight curls / afro, buzz cut, locs. Also glasses, turban, hijab.
- [ ] More catalogue entries: nose and mouth shapes, more hair styles (curtain fringe, undercut, long waves).
- [ ] Catalogue differences are subtle for some entries (upright vs relaxed, upturned vs almond); tune once used in a real scene.
- [ ] Mira seated from the front: skirt reads as a balloon. Seated side-on: skirt a bit boxy.
- [ ] Leela's cardigan sticks out like a flap in the landing squash.
- [ ] Faces go blue-grey under the phone glow.
- [ ] Kai's fringe hides his eyes when he looks down more than ~40°.
- [ ] Hard lavender shadow edge on turned-away heads under the scene light.
- [ ] Long hair takes no scene light; hood and drawstrings could bounce more.
- [ ] Age range (infant to elder) faces need a rework before we make a child or elder character.
- [ ] Wardrobe: named outfits switched in one line, e.g. `dress(him, 'hoodie', 'green')`, with a few ready sets (casual, office, home).
- [ ] More garments: collared shirt, blazer with lapels, shorts, kurta. Print on a tee (Him's "We are all made of stardust").
- [ ] Change clothes mid-scene (today the outfit is fixed for the whole scene).
- [ ] Him: softer, wavier hair on top (still a bit spiky); beard that comes down a little below the chin; real height (175 cm is a guess).
- [ ] Beard: side-view sideburns are faint; the beard can't extend past the chin outline.
- [ ] Every character uses the same arms-up jump (odd for Leela); calmer jump for older characters. A calm jump now exists as a named move (`calmJump`, playground/beatMoves.ts, plan 2); the built-in default is still arms-up.
- [ ] Rim light on hair is now soft and in the hair's shine colour; re-render the lit scenes (Tea, Sofa) to check.
- [ ] Cardigan front panels stick out as stiff strips when the body is upside down.
- [ ] Neck: a thin sliver beside the chin at head pitch -120 (side view); Mira at three-quarter, pitch -60..-80, has a dark box under the chin.

## Library and package

- [ ] Faster drawing: the shading still samples every body ring 32 times; fewer samples on small or far characters.
- [ ] package.json lists no dependencies (Remotion, React come from a shared node_modules); list them properly before publishing.
- [ ] Compiled JavaScript build with type files, so plain JavaScript projects can use it.
- [ ] Test it outside Remotion (any React app).
- [ ] Test transparent export (ProRes / WebM) with a character.
- [ ] Re-render the old clips (Sofa, Reel) with the current body, head and motion.
- [ ] Placeholders to confirm: Leela's age (~50) and the names Mira and Leela; sign-off on Kai's design.
