# Verification

Run on Linux with `HARNESS_PROJECT` naming the sample project, on temporary repositories and a stand-in for GitHub.

- `npm run workflow:typecheck`: passes.
- `commit-subject.test.ts` (3 tests): the form, `none`, `unknown`, several models and the short names.
- The tests of each publisher read the new subject or title: fixes, goal steps, cases, tunings, repairs, tools with a
  revision, abilities with a revision, and the accepted branch. Before their expectations were changed, only these failed.
- What the tests wrote, for example:
  - `feat(screenshot-testing): harness opus-5.6>sonnet-5.6>opus-5.6: Twist knobs`
  - `refactor(plain-model): harness opus-5.6>sonnet-5.6>opus-5.6: Load the model outside of it`
  - `test(screenshot-testing): harness model-a>unknown>none: add 2 cases from disc-1`
- Who reads titles or subjects: searched in the harness's and Chummer's source, CI and tests. `ci/change-origin.mjs` prints a
  subject, and the harness reads only its own `Source captured by thread` commits by theirs, which did not change.

## Unverified

- A real pull request of the loop with the new title: the loop takes this in after a person lifts its pause.
- The whole test suite: CI runs it on the pull request, on Windows.
