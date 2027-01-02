# Let a repair make a right patch again

Origin: explicit

## Why

A next repair attempt is told not to repeat a rejected patch, whatever rejected it. The harness's own retro of the repairs (`retro-20261228T033841Z-00c1c5e6`, left to a person) found both attempts that followed a rejected patch giving up this way: each concluded that the rejected patch was the right fix and that its rejection probably had another cause, and answered `no_patch`. The same patch was promoted hours later in a new thread.

## What Changes

- The prompt forbids repeating a patch only when the patch itself was wrong. A job that concludes that an earlier patch is right and that its rejection has another cause makes that patch again, once, and names the cause.
- The prompt says where the rejection is explained: the reason names the captures.
- Area: the loop's tooling. Evidence: the prompt's tests. How a patch is judged does not change, so a patch made again goes through the same guard, build, check and widening.

## Capabilities

### New Capabilities

### Modified Capabilities

- `self-fixing-loop`: what a next attempt is told about earlier ones.
- `isolated-repair`: the version of the repair prompt.

## Impact

- `workflow/src/repair/`.
