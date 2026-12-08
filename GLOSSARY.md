# puppet-js

A 2D character library for code-made videos: a character is defined once as data, and each scene says what it does.

## Directing

**Control**:
One part of the body a scene or move can set over time (an arm, a hand, the pose, the look), with its own default and blending.
_Avoid_: handle, knob, parameter

**Channel**:
The slot a control lives on; a new setting on a channel takes over from the last one there and leaves other channels alone.
_Avoid_: track, layer

**Named move**:
A reusable action a project defines from controls (and other named moves), called on a character like a built-in move.
_Avoid_: custom action, macro, verb

**Built-in move**:
A move that ships with the library (walk, sit, hold, drink, wave); a preset, never the only way to move the body.
_Avoid_: action, preset move

**Beat**:
One named stretch of a built-in move (a jump's crouch, push, air, land, recover; a walk's start, stride, stop) that an agent can change on its own while the rest stays built in.
_Avoid_: phase, stage (`step` is a move, not a beat)

**Underneath**:
What a part does when no control sets it: the built-in move on its channel, then automatic life, then the rest pose.
_Avoid_: default pose, fallback

**Follow**:
Parts further in toward the body reacting when a part is moved past easy reach: the shoulder lifts, the chest turns, the hips lean.
_Avoid_: IK chain, propagation

## Built-in moves

**Hold**:
A thing raised in front of the body to look at or use (a phone); the arm stays up while the body moves.
_Avoid_: carry (a different move), grab

**Carry**:
A thing taken along at the side; the arm keeps swinging with a walk or run unless kept steady.
_Avoid_: hold (a different move), bring

**Step**:
A built-in move: one step up or down onto the ground at a spot, up to knee height, with beats `lift`, `place`, `settle`. One footfall of a walk or run is a footfall, not a step.
_Avoid_: footstep for the move

## Words in the API

**Side**:
The character's own left or right, written `'L'` or `'R'` (the character's left, not the viewer's).
_Avoid_: `'left'` / `'right'` (still work, warn)

**Scene point**:
A place in the scene to go to or reach for; options that take one are called `to` (walk, stand, reach).
_Avoid_: `at` for a place (`at` is a frame, or a spot on the head or chest where a held thing goes)

**Frame**:
One step of time at the scene's frame rate; `.at(f)` puts the cursor on one and `dur` counts them.
_Avoid_: tick (`step` is a move)

## The ground

**Ground**:
The surface the scene says characters stand on: block, ramp and stairs shapes (or a plain `(x, z) => height` function) given once on the scene and shared by every character. Where shapes overlap the highest wins; with none it is flat at height 0. The scene draws it; the library only knows its heights.
_Avoid_: floor (the flat line at height 0 the skeleton clamps to today), terrain, platform

**Level**:
A stretch of ground at one height, such as a box top. Moves run on a level exactly as on the floor, offset by its height; a walk or run stays on one level, and `step` and `jump` change level.
_Avoid_: floor, surface, plane

## Reach and hands

**Easy reach**:
Three quarters of the arm, from the shoulder to the point less half a hand. Within it a hand target changes nothing; past it Follow brings the body in.
_Avoid_: comfortable range, reach limit (the limit, nine tenths of the arm, is where a target throws)

**Lock**:
A part Follow must not move: `'hips'`, `'chest'`, `'feet'` or `'heels'`. The others make up what they can. Sitting locks hips and feet, a walk or run locks hips and feet, and a hand holding something steady limits the chest's turn.
_Avoid_: freeze, pin (`pin` / `exact` is a hand held exactly on its target)

**Point**:
A named spot that lands on a target: the hand's `'palm'`, `'index'` fingertip or `'pinch'`, or a spot on a held thing (`'tip'` on a pen or key). Chosen with `with`; a thing names its points in `points`, beside its grips.
_Avoid_: hotspot, anchor (the anchor is the ground point under the hips)

**Thing**:
What a hand holds, as `heldIn` draws it: a drawing with named grips, optional points, how far it rests below its origin, and a side drawing. The character is told its things once (`kai.things({box, pen})`); the scene draws a lying thing from `Frame.things`.
_Avoid_: prop, object, item

**Two-handed hold**:
One thing held in both hands: placed once (in chest space, or at a scene point), drawn once, each hand on its own grip (`'L'` and `'R'`). It rides level with no arm swing, and Follow treats it as one target.
_Avoid_: both-hands carry, double grip
