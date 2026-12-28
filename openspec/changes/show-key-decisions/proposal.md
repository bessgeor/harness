# A goal is shown by its key decisions, and weighs what lies outside the project

Origin: explicit

## Why

George got the first real goal's request, 320 lines in the engine's own terms, and answered: "I'd like to receive key
decisions model made, how it is going to prove and retain completion" and "I expect model at least considering options
outside of existing at the moment". Research had been skipped, because the intent left no question open, so nothing but
the project's own means was ever weighed.

## What Changes

- The job that writes the decisions also answers with what a person sees first: the few key decisions, each with its
  reason and the options it beat, and for each success criterion what proves it and what keeps it after the goal.
- The person's request holds this, and `npm run person -- show` prints it before the intent.
- Every intent asks two standing questions for research: which tools from outside can prove and keep the goal, and how
  others do such work. Decisions that weigh no option from outside go back to their job.
- What a goal changes has to be covered by a check that runs today, or by a test that is written before the change.

## Impact

- Prompts `intent-v4`. Two or more research jobs run for every goal, so each goal now uses the web. A private project
  has to be asked about first.
- Requests written before are asked again.
