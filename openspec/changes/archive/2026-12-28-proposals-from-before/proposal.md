# Keep the end of proposals from the earlier repository

Origin: explicit

## Why

The loop records each proposal, ability and tool with the address of its pull request, and learns what became of it from the list of the harness's repository. The two that are recorded as proposed were opened, and merged, in `bessgeor/ChummerGenSR4`, where the harness was before. The loop would not find them in the new list, take both as closed without a merge and could build the same again.

## What Changes

- A recorded pull request that is not in the list is asked for by its address, which names its repository.
- One that was merged there counts as merged, and one still open there keeps waiting. Remarks are read only in the harness's own repository.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `project-boundary`: a proposal keeps its end when the harness moved to another repository.

## Impact

`pull-request-host.ts` (`at`), `self-publication.ts` (`pullOf`), `develop-ability.ts`. One more call of `gh` for each such proposal until its end is recorded. No prompt changes.
