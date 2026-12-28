# Design

- **Two files, one command.** `person-questions.json` keeps every question of a goal with its answer, since later jobs get
  the earlier answers, too. `person-request.json` is there already and is replaced whenever the goal changes. The command
  shows both, so that nobody has to know the files.
- **Answers come in a file.** A person's words hold quotes and line breaks, which each shell treats differently.
- **All or none.** One answer to a question that is not open refuses the whole file. A question is named by its text, as
  the jobs name it.
- **Folders.** The records of a goal lie in `out/workflow/engine-goals/<goal>`. The command takes only names of folders
  that are there.
- **Not here:** what happens after a person wants the goal changed. The build names their words and waits. Taking the words
  back into the decisions comes with the change that runs a goal from start to end.
