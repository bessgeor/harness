# Design

- **One new phase, `slice`.** It stands in the place of everything from the plan of a step to its comparison. What it
  hands over is an ordinary step whose checks passed, so promotion, history, records and publishing need no second way.
- **The goal outlasts the thread, a slice does not.** The phases up to Decide run under a name of their own
  (`engine-<goal>`) and go on in whichever thread comes next. A slice belongs to one step of one thread, and a restarted
  thread goes on with it from its checkpoints.
- **Names.** Tasks and waves carry the name of their step (`goal-1-T001`, `goal-1-wave-1`), since a thread may take
  several.
- **Waiting for a person ends the thread's work on the goal.** It ends as not met, with the reason. A later thread looks
  again, which costs no job.
- **Failures.** A slice without a plan or a build becomes a rejected step in the goal's history, like any other. A check
  that was disturbed is tried three times, and only that check, before the slice is given up.
- **After an audit** that finds what the measure cannot see, the harness's own rounds take the step. The engine's planner
  is not told of audits.
- **At most two tasks at once.** Builds, tests and model jobs wait at the machine's own gates besides.
- **Not here:** a person who wants the goal changed is heard and the goal waits. Taking their words back into the decisions
  is the next change, and so is a loop that takes no further threads for a goal that only waits.
