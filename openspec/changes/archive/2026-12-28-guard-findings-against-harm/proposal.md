# Name what a finding's fix must not make worse

Origin: explicit

## Why

A finding's success is one number with a target. The retros took what was at hand: for targets that are ranked again in every discovery it was the tokens of a ranking, which says that ranking got cheaper and not that the repeated work stopped. A change can reach it by spoiling something else: carrying old verdicts over makes ranking cheaper, and could leave fewer subjects for discovery. The one number would then call the finding solved. The shape asked for is that of objectives and key results: what shows success, and what protects from failure, also in areas that have nothing to do with the success.

## What Changes

- A finding's success counts the problem itself. Cost, time, tokens and free text are refused.
- Where no recorded field shows the problem, the change made for the finding also brings the code that counts it. The program runs it over the runs that showed the problem, where it has to find it, and over the later work.
- Every finding names how its numbers could be reached by cheating. The reviewer of the change looks for that, beside the numbers and never instead of them.
- Every finding also names one to four guards: numbers that must not get worse, at least one of them about another kind of work than the retro's own, when any other has enough runs.
- The retro gets the newest runs or tasks of those other kinds, to choose and check the guards from.
- Nobody chooses a limit. The program works out each guard's value today and how far it may move by chance, and refuses a guard that could not show harm.
- A finding is solved only while its target is reached and no guard got worse than chance allows. When one did, the next retro, the next try at a tool and `npm run retro -- findings` read which and by how much.

## Capabilities

### New Capabilities

### Modified Capabilities

- `reflection`: a finding has guards, also in other work, and later work is held against its target and all of them.

## Impact

- `workflow/src/retro/`, `workflow/src/self/`, and the new folder `workflow/src/counts/`. A proposal, which the loop never merges, may change that folder. The prompts are `retro-v5` and `tool-v5`, so the counts toward the next retro of the retro job itself start anew.
- `retro.json` becomes version 4. Versions 1 to 3 are still read; their findings have no guards. A program from before this change refuses version 4, so the loop, its supervisor and the dashboard load it together.
- `AGENTS.md`.
