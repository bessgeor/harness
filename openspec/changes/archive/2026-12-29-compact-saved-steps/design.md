# Design

- **A new file instead of deleting in the old one.** Deleting 143 GB of rows writes all their pages, and SQLite gives the
  space back only with `VACUUM`, which copies the file anyway. Copying what stays reads and writes little, takes little
  free space, and leaves the old file whole until a person has seen that all is well.
- **What stays of a finished thread: its last checkpoint.** The loop asks it for the end and the exit status, and a start
  for the thread's ID. The workflow graph stores its values whole there.
- **What stays of any other: the last checkpoint of the thread and of each stage.** Where a checkpoint leaves a value to
  the writes before it, the ones before it stay too, back to the last whole value.
- **Compared before the swap:** the state with its open tasks, and each last checkpoint with its writes and rebuilt values.
- **Another process must not have the file open.** The command refuses when SQLite's log is left after its own connection
  closed, when somebody wrote meanwhile, and when Windows refuses the rename.
- **Left out: doing this after every round.** At 30 to 100 MB a round it can wait for a person.
