# Design

- **The rule is replaced while the driver runs,** in `side_by_side.py`, as with the order of tasks. The driver is
  started with the project's folder, so it need not be searched for. A checkout of another repository, or one that is
  not a task's, keeps the published rule.
- **Considered: take the other folders off their branches or remove them.** GSD Path reads the goal's own folder at the
  start of every slice and needs its branch there, and the folders of earlier slices are records.
- **Considered: a repository of its own for each slice.** Every slice would copy the whole history, and what is accepted
  would have to be carried over.
- **A folder without a record** can only be one in which no command ran, since the record is written before the command
  starts. So nothing is lost when it is given up. One with a record is left to the driver.
- **Left out: two builds at the same time in one repository.** GSD Path names the branch of a task only after the task,
  so two builds would meet on `gsd-path-task/T001`. Goals run one after the other today.
