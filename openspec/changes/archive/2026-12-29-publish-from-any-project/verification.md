# Verification

- `scratch-project.test.ts`: a loop on the scratch project, a repository of its own, opens a pull request for the step
  and one for the goal's record; the project's own tests run on both heads, and both are merged into its default branch.
  With a failing test on that branch the pull request stays open, and no record follows.
- `fix-evidence.test.ts`, `goal-loop.test.ts`, `fix-publication.test.ts`: the text for a project with an original is the
  same as before.
- Type check.

## Not verified

- A real repository on GitHub other than Chummer's and the harness's: signing in, branch rules, and how long its CI takes.
- Real models: the answers are scripted.
