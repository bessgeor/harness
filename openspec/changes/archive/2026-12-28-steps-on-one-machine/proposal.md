# Let a goal step use a machine of GitHub while the PC is taken

Origin: explicit

## Why

Every step toward a goal needs a desktop for hours: its window tests, saved characters and all cases of the suite. One PC
has one desktop, so loops that work on several goals wait for each other, and all wait while a person uses the PC. The
owner's rule: "one step uses one machine, my or gh, my has priority if free. We raising throughput here".

A trial with 162 of the 641 cases showed that GitHub's Windows machines judge as the PC does: 147 of 148 cases that are
equal there were equal, all 50 known differences were found, and so was one wrong digit.

## What Changes

- Before its first desktop work, a goal step looks whether a desktop of this machine is free. If so it is proved here,
  otherwise on machines of GitHub. It stays there until the developer changes something again.
- Each piece of that work (a test project, the saved characters, a level of the comparison) runs whole on one machine that
  a workflow of the project's repository gives. The pieces follow one another.
- Pictures are compared only with pictures of the same environment.
- A job of its own stores the original's pictures for those machines, from the default branch, once two takes agree.
- The local profile's `remoteDesktop.atOnce` turns it on and says how many steps may be there at a time.

## Impact

- New spec: `remote-desktop`. Nothing changes without the profile's entry.
- Area: only the harness's tooling. Chummer's repository gets the workflow file and a settings overlay in a change of its own.
- No comparison gets more forgiving, and `bin/ChummerGenSR4.exe` is only read.
- A thread's own captures, fixes and coverage stay on this machine.
