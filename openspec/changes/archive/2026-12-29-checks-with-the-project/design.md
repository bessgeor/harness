# Design

- **CI's planner decides, not a list of its own.** `ci/plan.mjs` already tells a test's side from what it reaches, and CI
  runs the tests by that. A second list would drift. The planner of the changed source tree is asked, which is the default
  branch's own, as no change of the loop may touch `ci/`.
- **The loop's project folder, not a copy.** The trial of an ability uses it, too. It may differ a little from the newest
  project; CI's job `chummer` runs the same tests with that one before anything is merged.
- **Not left to CI.** Leaving these tests out of the loop's check and trusting CI would also have ended the fault, but a
  change that breaks them would then be published first and revised later, and a new test of the project would never be
  shown to fail without its change.
- **A planner that cannot answer ends the check** as a fault of the machine, never as a pass.
