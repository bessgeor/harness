# Start no threads for a goal that waits for a person

Origin: explicit

## Why

A goal that the engine takes to its decisions stops until a person answered. That may take a day. The loop saw only a
goal that was not met: it started two more threads that found the same, and then gave the goal up for good, so it would
not have taken it again after the answer.

## What Changes

- A thread that stops for a person says so in its outcome, and the loop starts no other thread for that goal.
- With `--goals` such a goal is not ready until its answer is there. The loop works on the next one and does not give the
  first up.
- The list of where each goal stands names the command that shows the question.
- A goal of the engine gets no folder of its own beside the loop yet.

## Impact

- Area: the goal stage, the loop and the engine. No goal names the engine yet, so nothing that runs today changes. No
  prompt and no check changes.
