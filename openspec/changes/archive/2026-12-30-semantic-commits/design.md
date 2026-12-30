# Design

- One function writes every subject, `commitSubject` in `workflow/src/git/commit-subject.ts`. A pull request's title is the
  subject of its commit, because a squash merge makes the title the message.
- `>` separates design, development and review. The names are short: `claude-opus-5-6` is `opus-5.6`.
- A step that no model took is `none`; one whose record names no model is `unknown`. So cases, which nobody reviews, are
  `opus-5.6>opus-5.6>none`. For a tuning, the job that proposes the guidance also writes it, and evals take the place of a review.
- What the program does without a model, such as moving the harness's version, names none: `ci(harness): harness: …`.
- `!` follows the scope, as the standard has it, and marks a breaking change. The harness records no such property of its
  changes, so it never sets it.
- The commit of a fix that is published still holds no text of a model but its names.
- No check in CI enforces the form: the harness writes it with code, and for others it is a rule in AGENTS.md.
