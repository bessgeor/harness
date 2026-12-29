# Save only what a step changed

Origin: explicit

## Why

The checkpoint file of the workflow had grown to 143 GB in eight days, with 87 threads in it. After every step LangGraph
stored the thread's whole state again: every planned case and every outcome so far. Each task was stored with one more
whole copy, twice. A stage takes two steps per case, so a round's size grew with the square of its cases: 735 cases left
4.3 GB, even when every picture was reused. On a slow disk that took from twenty minutes to likely over an hour a round.

## What Changes

- The plan and the outcomes of captures and compares are stored as changes: a step stores what it wrote to them. This is
  LangGraph's own `DeltaChannel`, in the installed version. No package changes.
- A task is stored with what it works on, its case, cluster or target. Its node reads the state from the running graph.
- A checkpoint is stored only after the writes that belong to it.
- A test measures what rounds of 40, 80 and 160 cases save, and fails when the growth is quadratic again.

## Impact

- A thread an older version stored resumes where it was: its whole values are where the changes go on from.
- An older version cannot resume a thread this one stored.
- Nothing stored before is removed. The old records stay until somebody cleans them up.
