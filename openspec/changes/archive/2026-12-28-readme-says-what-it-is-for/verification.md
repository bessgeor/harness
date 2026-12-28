# Verification

On December 28, 2026, at `c7c188f3`:

- `compose-workflow.ts` wires the GSD Path engine (`goalEngine`), and `AGENTS.md` says that no goal chooses it. Chummer's two goals have no `engine` entry.
- A project without an original, and one with its own build and test commands, are open pull requests (30 and 35), so the README lists them as being built.
- Chummer's repository has no record of a met goal, so the README claims none.
- `npm run openspec:validate` and `npm run ci:test` pass.
