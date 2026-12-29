# Design

- **The planner names, the developer breaks, the harness runs.** Only the developer knows the new code well enough to
  break it with a few edits, and only the harness can build. Each edit replaces a text that stands once in its file, or
  makes a new file, as with the harm of a guard (`guard-trial.ts`).
- **The failure has to say the right words.** Any broken build fails, so `expected` names what this one says, such as the
  id of a diagnostic, and the reviewer judges whether that is the reason.
- **After the tests and before the review,** so that nobody waits for builds of a change that fails anyway.
- **Not again with the wave.** The edits fit the code of their task, and later tasks move it. What has to last is a test
  or part of the build; the trial shows once that it notices something. The auditor is told to look whether the code that
  was tried is still what it was.
- **The rule about the Log is a plain search** for a run or a note in the approach, the acceptance criteria and the
  interface contract. On the plan of the real goal it finds all seven tasks and none of the other three.
- **Considered: let developers run commands.** They work on copies beside each other and beside a running loop, the
  machine's limits on builds and windows would not hold for them, and their word would be the only proof.
- **Considered: turn each trial into a test of the project.** Some should be, and the planner may ask for that. A build
  that has to fail inside a test takes minutes in every run of CI.
