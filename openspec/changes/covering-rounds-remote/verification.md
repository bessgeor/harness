# Verification

- `npm run workflow:typecheck` and `npm run openspec:validate`: passed. The five test files the change touches: 97 tests passed.
  They use a real git remote and a made-up GitHub, and cover the place of each piece, batches, lanes that share one, reuse by a
  later thread, another copy of the original, no answer, and data that no commit has.
- On GitHub's windows-2025, run [52308222688](https://github.com/bessgeor/ChummerGenSR4/actions/runs/52308222688), two
  machines did the same request: five cases of the suite (three in build mode, two in career mode, four of them scenarios).
  - Both made the same copy of the original (SHA-256 `28ae6d7edc79…`) and the same two lists of methods.
  - All five cases passed on both. Each brought its UI trees and the methods it ran, and those were the same on both machines.
  - The comparer read all ten runs from the answer's folder and found nothing.
  - Neither machine had stored pictures of the original, so each case ran both apps: about 60 s per case, 7 min in all.
- Not run yet: a request from the loop's PC. Whether the PC makes the same copy is unknown; when it does not, its log says so
  and all work stays on the PC.
