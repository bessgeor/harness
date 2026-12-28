# Verification

Tested on Linux with Node 22, scripted models and GSD Path's real scripts; the same files run in CI on Windows.

- `gsd-path-intent.test.ts`: three files copy the tag, two of them also have an invalid confidence. Only these two run
  again, both in the second try and with both faults, and the goal goes on.
- `gsd-path-goal.test.ts`, `scratch-project.test.ts`: from a goal's text to its merge, as before.

## Not verified

- The research files of the real goal, which lie on the PC.
