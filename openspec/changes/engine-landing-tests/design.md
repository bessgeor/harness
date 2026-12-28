# Design

- **What stays before the review.** The rules of a patch, the build, the goal's measure and the met goals. They read one
  build and take no test run, and the measure must say of each task by itself whether it helped.
- **Which tests a task runs.** Those its plan names, and those the developer names in `askedTests` of the answer, by
  their full names. A task without a quick test runs none. Tests that need real windows wait for the wave, as before.
- **A named test that is missing or fails** sends the task back, so a developer can't ask for a test and ignore it.
- **The count of tests.** A few tests say nothing about lost ones. The rule on the source (no fewer tests, no new skips)
  stays for each task, and the wave compares the numbers that ran.
- **The reviewer is told the truth:** the named tests passed, and the others run later.
- **One field.** `askedTests` of a step is present only where all tests wait for the landing, so today's loop, its
  prompts and its answers are the same.
