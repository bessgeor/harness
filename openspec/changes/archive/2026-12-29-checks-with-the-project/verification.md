# Verification

- `self-repair.test.ts`, with the real planner, real source trees and Node running the tests: a test of the project passes
  with it and fails once the project says something else, a new test of the sample's files still gets the sample, and
  without a project both a workflow test and a test of the parity tools are refused by name. A planner that fails ends
  the check as a fault of the machine.
- `ci/test/plan.test.mjs`: the planner lists the same tests that it gives to CI's job of the project.
- By hand, with the newest Chummer beside the harness: `app-inventory`, `inventory-command`, `source-ways`,
  `project-goals` and `project-characters` pass through the check; without it each is refused by name. Before the change
  `app-inventory` could not pass.
- Type check.

## Not verified

- CI's job `proposal` with its new checkout, which runs with the next proposal of the loop.
- The whole way of an ability with such a test on the loop's machine.
