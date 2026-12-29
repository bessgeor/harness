# Verification

- `block-repair.test.ts`, on real repositories with a stand-in for GitHub: a reader of fixture files is repaired, merged after
  its checks and runs from then on, while a staged edit and somebody else's commit stay out of it; a change of another
  file, a forbidden line and a change that mends nothing are sent back; a block that judges only gets a proposal, which
  the loop never merges; a closed one ends the matter; a block that answers again, an edited one and a cause elsewhere
  cost no change; a repair that CI refuses stays open;
  a block with CRLF line ends keeps them, and only the repaired line counts as changed. CI on Windows found that one.
- `scratch-project.test.ts`, the whole loop in processes of its own, on a project and a harness in a repository each: the block
  of the goal's measure breaks, the loop opens a proposal in the project's repository, a person merges it, and the loop
  goes on with it to the goal's end and publishes that. The harness's repository gets nothing.
- `block-run.test.ts`: what a block broke on is kept for a project's own block and not for a pack's.
- The tests of the program's own repairs, proposals and abilities are unchanged and pass.
- Type check.

## Not verified

- Real models, whose answers are scripted here.
- A real repository on GitHub.
- A block in another language than JavaScript.
