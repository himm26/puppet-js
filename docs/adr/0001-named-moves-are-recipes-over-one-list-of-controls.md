# Named moves are recipes over one list of controls

A named move is a function that calls the same controls a scene can call (arm, hand, pose, look, ...), not a separate
kind of engine action, so anything a named move does a project can also do by hand, and blending, smoothing and channel
take-over come for free. Every control is one entry in a single list that says what it drives, its channel, its default
and how it blends; making a new part controllable (a fingertip, say) is adding one entry, with no other edits.

## Considered Options

- Named moves as their own engine actions with their own blending: rejected, it would split the library into two ways
  of moving the body and a project could not reproduce a move with plain controls.
