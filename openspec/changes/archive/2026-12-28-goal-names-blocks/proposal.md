# A goal names its blocks

Origin: explicit

## Why

Blocks can be listed and run, but no goal can name one. A project that needs a check of its own for a goal has no place
to put it, and later changes that move Chummer's checks into blocks have nothing to be named in.

## What Changes

- A goal that changes the source can have `blocks`: for each of its four places (`build-task`, `check-task`,
  `close-wave`, `finish`) a list of names. A place it leaves out has the standard block, so every goal file of today
  works as before.
- What the harness does at each place gets a name: `develop-review`, `step-checks`, `whole-checks`, `goal-audit`. A goal
  that names a place without its standard block is refused, so none can do without the review, the checks or the proof.
- A goal with an unknown name, a name for another place, or areas that reach the blocks is refused before anything is
  built.
- The project's and its packs' blocks run beside the standard ones and can only refuse: what they find goes back to the
  developer, and at the goal's end to the planner. A block that breaks stops the thread.
- They work on a checkout of their own, so what they leave there is neither tested nor accepted.

## Impact

- Area: only the harness. It judges: a goal can get more checks, never fewer. No prompt changes.
- Chummer's goal files name nothing yet and run as before.
- A block of a project cannot yet do the work of `build-task` itself. A coverage goal has no blocks, since it changes no
  source.
- A step's rejection can have the new stage `block`.
