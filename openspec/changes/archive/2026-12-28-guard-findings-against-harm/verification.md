# Verification

- `npm run workflow:typecheck`, `npm run openspec:validate` and `npm run ci:test` pass.
- `retro-success.test.ts`: every reason for which guards are refused; the limits for 9 of 10, 18 of 20 and 36 of 40; a target reached with harm is not reached and says where; a reached target waits for the other work; a guard whose number is gone is broken; retros of versions 1 and 3 are read without guards.
- `retro-job.test.ts`, with made-up records and a scripted agent: findings without a guard about other work are refused when there is some; the table of the other kind is in the retro's folder; later runs of that kind decide whether the finding is reached.
- `retro-goal` and `retro-tasks` tests: guards are asked for and stored there too. `build-tool.test.ts`: the pull request of a missing tool names them. `dashboard.test.ts`: findings are shown as before.
- Counts: `retro-success.test.ts` holds every state, also a count that does not see the problem; `build-tool.test.ts` runs one over stored records and shows that a change without its count goes back before the review, and that developer, reviewer and pull request get the rules.
- The full suite runs in CI on Windows.
- Not verified live: no real model has named guards, rules or a problem to count yet, and none has written a count, so how good they are is open until the next retros.
