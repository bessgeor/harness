# A lane agent that is stopped while it starts ends

Origin: explicit

## Why

An agent that got its stop while it was still claiming its folder started its heartbeat afterwards, which then never
ended. On a busy machine of CI a test gave up on a slow start, stopped the agent and hung for 15 minutes, until the job
was cut off without a word on which test it was (harness 25, `workflow 1`).

## What Changes

- Such an agent serves nothing, removes its file and ends.
- The tests give an agent 30 seconds to start instead of one.

## Impact

It judges nothing. An agent that runs is stopped as before.
