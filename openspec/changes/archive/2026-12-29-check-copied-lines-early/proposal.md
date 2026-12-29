# Look for copied lines of the app before a change is reviewed

Origin: explicit

## Why

On 2026-12-29 the loop proposed a sound ability (pull request 58) whose new test held five lines that also stand in the
app's code. CI's job `lines` refused it, after the review, the trial on both apps and the push. A whole revision with new
jobs and a new trial has to answer that.

## What Changes

- Every round of a repair, a proposal, an ability or a tool is checked for such lines before its review, with the same
  script as in CI, and goes back to the developer with what it finds.
- The rules in the developer's prompt name this rule.

## Impact

- Affected specs: `self-repair`.
- `workflow/src/self/self-checks.ts`, `self-work.ts`, `self-scope.ts`, the versions of the three prompts.
- The check in CI stays as it is. Takes effect after a restart of the loop's supervisor.
