# Verification

Tested on Linux, Node 22 and Python 3. The same tests run in CI on Windows. The jobs' answers are scripted; no model ran.

- **The command** (`person-commands.test.ts`): it lists a goal with its open questions and shows only the open ones. It
  takes an answer that is none of the options. A file with an answer to an unknown or an answered question changes nothing.
  It shows a goal's sentences, intent and decisions whole, refuses an outdated key, and after the consent the engine's own
  check lets the goal go on. A name that is no folder of the records is refused.
- **The phases** (`gsd-path-intent.test.ts`, with the real GSD Path 1.7.1): a question lies in the records once, also when
  the work is run again, holds the work, and its answer reaches the next job.
- `npm run person -- list` was started by itself. `npm run ci:test`, the type check of `workflow/` and
  `node ci/app-lines.mjs` pass.

## Not verified

- A real talk with a person. Nothing starts a goal through the engine yet.
