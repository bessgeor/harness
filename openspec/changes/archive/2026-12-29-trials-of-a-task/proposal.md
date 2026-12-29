# Let the harness break code for a task's trials

Origin: explicit

## Why

The person approved a first real goal whose proof is that a build fails: with a planted use of XML, with the check
switched off, with a line of the check that no test runs. The planner therefore asked for "proofs by hand, written into
the Log" in seven of ten tasks. A developer in the harness writes files and can run nothing, and the Log is not theirs to
write, so each of these tasks would have been given up. Without them nothing would show that the checks notice anything.

## What Changes

- A task may name trials: what is broken on purpose, and what has to fail then. Its developer says with which edits, which
  check and which words of the failure. The harness makes each break on a copy, runs the check, and sends the task back
  while one goes unnoticed.
- The reviewer sees every break with what it showed. At the goal's end the auditor sees them too and may rest a
  criterion on them.
- The planner and its challenger are told that developers run nothing, and a plan that asks for a run or a note in the
  Log is refused before anybody attacks it.
- A developer who only corrects a break and leaves the code as it is gets another check, not the end of the task.

## Impact

- Trials cost a build each, at most eight for a task, and only with the task that names them. CI runs none of them.
- New prompt versions `goal-v8` and `slice-v5`. Approved goals stay valid.
