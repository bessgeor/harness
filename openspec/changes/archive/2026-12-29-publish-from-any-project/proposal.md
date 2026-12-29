# Any project's pull requests say what was really checked

Origin: explicit

## Why

The harness shall work on other projects than Chummer. Whether a second project gets its results published was never
tried, since the scratch project stopped at the loop's own branch. A first run against a local origin showed that the
branches, pull requests, checks and merges work, but the text of the pull requests was wrong: it said that the released
app had been compared and that saved documents were as before, in a project that has neither.

## What Changes

- The scratch project's tests publish what it reaches: a loop opens a pull request for the step and one for the record
  of the goal, and merges each once the project's own tests passed on it. What GitHub does comes from a stand-in on the
  same machine, whose CI really runs those tests on the commit.
- A pull request in a project without an original names the checks that ran there: the goal's measure, the project's own
  commands and the review.

## Impact

- The text for a project with an original, such as Chummer, stays as it is.
- No check changes.
