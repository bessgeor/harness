# Design

- **Measured first.** With 2 KB per planned case the old version saved 7.5, 27 and 104 MB for 20, 40 and 80 cases, about
  two thirds in checkpoints and one third in the tasks' copies of the state. Either part alone is quadratic, so both had
  to go.
- **LangGraph's own means.** `durability: "exit"` stores only at the end and would lose the round when it is stopped. The
  saver for PostgreSQL stores a channel only when it changed, but the outcomes change in every step. `DeltaChannel`
  stores the writes and rebuilds the value from them; its reducer has to give the same for writes taken together or one
  by one, which holds for "add these cases" and "take the latest plan".
- **`DeltaChannel` is marked beta.** The packages are pinned, and the tests resume a stopped round from a file. A newer
  LangGraph promises to read what this one stored.
- **The whole value is stored again after 1,000 updates** (LangGraph's default), which bounds how far a resume reads back.
  Reading the state of a round of 735 cases took 21 ms.
- **A node reads the state through the function LangGraph puts into its configuration** (`__pregel_read`), the one its
  edges use. It is not a documented name, so `taskState` fails loudly without it. A task an older version stored still has
  its copy, which is used.
- **The order of writes and checkpoint.** LangGraph gives both to the saver without waiting in between. With whole values
  the checkpoint alone was enough. Now a process killed between the two would resume with an empty plan and call it done,
  so the saver waits for the writes and fails with them.
- **Left as they are: the clusters, repairs and widenings.** They grow with what a round finds, not with its cases, and
  two hypotheses can write one cluster in the same step, where the order counts.
- **Left out: removing the steps of finished threads.** A round of 735 cases now leaves about 1 % of what it did. Removing
  what is stored already cannot be undone, so it is a step of its own that a person starts.
