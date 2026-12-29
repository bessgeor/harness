# Finish a goal by all that a person approved

Origin: explicit

## Why

A person approves an intent with several success criteria, each with how it is proven and kept. The harness called the
goal met once its measure was 0 and an audit agreed with the sentences of the goal's file. The other criteria were not
looked at, and with a measure of 0 no further slice was planned. So the first real goal, a model class without XML, could
have ended with a half-built analyzer and missing tests, and nobody would have been told.

## What Changes

- The audit of a goal of the engine gets the approved intent, the decisions and the promised proofs, and has to answer
  for every success criterion.
- The tests that it names as proof are run by the harness on the accepted source.
- What is missing goes to the planner of the next slice, which is planned also when the measure is 0.
- Without a person's approval a goal of the engine is never met, whatever its measure says.

## Impact

- Goals without an engine end as before. The check gets stricter and nothing gets more forgiving.
