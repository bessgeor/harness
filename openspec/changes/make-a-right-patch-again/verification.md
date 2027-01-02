# Verification

- Pull request 73, commit ae94f1e6: `typecheck`, the four `workflow` jobs (Windows, `npm run workflow:test`), `specs` (`npm run openspec:validate`) and the others pass. Among the tests:
  - `repair-patch.test.ts`: the prompt forbids a patch that was rejected because it is wrong, allows a right one again once, and says what stage `deadline` means. The plan, subtask and review prompts carry the same section, and the review's says what an earlier rejection is worth.
  - `repair-service.test.ts`: the new version `repair-v6`.
- Two independent reviews found nine problems. Eight are fixed. One was left: the versions of the plan, subtask and review prompts did not rise, as in the last change of this section, and the spec asks it only of the repair prompt.

## Unverified

- That a model makes a right patch again. No live run was made. The case to compare with is retro `retro-20261228T033841Z-00c1c5e6`: two runs gave up on a patch that a later run made again and that was accepted. Its count, the share of `no_patch`, shows after the next runs whether this helps.
- `npm run openspec:validate` was not run before the local commits, since the packages are not installed here. CI ran it.
