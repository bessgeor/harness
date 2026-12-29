# Verification

- `gsd-path-trials.test.ts`: a task with two trials, one for a test project and one for the build. The first break goes
  unnoticed, the developer is told which and why, changes only the break, and the task passes with nothing of either break
  in it. The reviewer's prompt shows both. A second test takes a goal with a trial from the plan to its end, where the
  audit rests a criterion on it. Others cover the form of the breaks and an audit that names trials where there were none.
- The rule about what a developer can do was run on the plan of the real goal: it refuses T001, T002, T003, T004, T005,
  T007 and T010, the seven tasks that ask for runs or notes, and says nothing about T006, T008 and T009.
- Tests of whole goals, steps, plans, rounds, waves and guards pass, those of the guards' own trials among them.
- Not seen yet: a trial with a real build on Windows. The real goal's first wave is that.
