# Verification

- **The fault**: the composed workflow, run in a small project of its own with scripted answers of the models, went
  through every phase up to the approved plan and then stopped with GSD Path's "managed worktree root must be outside this
  repository's worktrees".
- **The fix**: the same goal, started by the old program and approved by a person's answer, went on with this one: two
  waves were built, checked, reviewed and merged, and the goal was met.
- `gsd-path-goal.test.ts` keeps its records inside the repository now, and takes a goal from its text to the merged change.
- Type check.

## Not verified

- On Windows with a real goal.
