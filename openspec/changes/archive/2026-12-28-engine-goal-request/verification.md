# Verification

Tested on Linux, Node 22, git 2.43 and Python 3. The same tests run in CI on Windows. Agents, builds and captures are
scripted; no model and no app ran.

- **The request and the answer** (`gsd-path-approval.test.ts`): the harness lays the goal's sentences, intent and
  decisions into the records and waits. After the consent it goes on, also with Windows line ends. A changed intent,
  decision or note of the goal asks anew, and an answer to the earlier request is refused. A person who wants another goal
  is named with their words.
- **The wait in a build** (same file, with the real GSD Path 1.7.1): a goal that changes while the first wave is built
  stops the build before the second, and after the consent the build goes on to its end. In this test the comparison's
  answer is scripted.
- `npm run ci:test`, `npm run workflow:typecheck` and `node ci/app-lines.mjs` pass.

## Not verified

- A request shown to a real person. The command that passes their answer on comes with a later change.
