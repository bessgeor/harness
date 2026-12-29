# Design

- **A person's approval is for exact text,** so a correction is always a new request. It carries `corrected`: who found
  it, what the code does, and the lines that differ, which the harness counts itself from the approved and the new files.
- **A second job looks before the person does.** The developer who reports the line is the cheaper model and saw one task.
  The deciding job reads the code, looks for further cases of the same line, and may say that the line is right. The
  person is then not asked at all.
- **`wrong-line.json` in the goal's records** holds the line from the moment it is found, so a stop at any point goes on
  from there: `open`, then `corrected` or `stands`. It also holds the plan as it was approved, before the build wrote its
  marks into the tasks (`approved-plan.json` of the slice).
- **No step is used up,** because the goal waits for a person as it does before its first step, and that ends no step. A
  line that stands does use one up, so a developer cannot stall a goal with it.
- **The guards are carried over.** A correction says what the code does today. The guards were tried on that code, and
  looking for them again could change what the person approved for a reason that has nothing to do with them.
- **Considered: let work go on with the wrong line and tell the person later.** The tests would then hold something that
  nobody approved.
- **Considered: write the correction without a job, from the developer's words.** The line may stand in several places of
  both files, and other lines rest on it.
- **Left out: tasks of the stopped plan that had landed already.** They are in the slice's own branch and are built again
  with the plan. So far no line was found wrong after the first wave.
- **Left out: several goals built at once in one repository,** as before. Taking away what tasks left relies on it.
