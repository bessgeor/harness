# The first text of a fresh machine

Origin: explicit

## Why

The first goal whose captures ran on GitHub was held up by a difference that is in neither app: four pixels in the letter K of
the rotated title of the karma chart. The original differs from itself there in the same four pixels. In a trial the first of 20
launches on a machine differed and the 19 after it were equal; on another machine it was the same. A script that only draws
rotated text before the first launch makes that one equal, too. So the state is the machine's: Windows renders the first such text
differently. Every remote machine is fresh, and a retake gets a fresh one again, so the difference looked real.

## What Changes

- A remote machine draws rotated text once before it does any work, both for a request and for the original's stored pictures.

No comparison changes, and neither does the capture runner: no case has to be captured again. The stored pictures stay valid: a
pair with the first text in it was never equal, so it was not stored.

## Impact

- `workflow/src/remote-desktop`: `remote-machine.ts`, the two programs that run there, and `first-text.ps1`.
- The spec `remote-desktop`. The project needs no change.
