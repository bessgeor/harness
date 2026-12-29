# Correct an approved line that the code contradicts

Origin: explicit

## Why

The first real goal was approved with a line that says too much about today's code: that saving and loading again always
gives the same text. The first developer read the code, found two texts for which that is not so, and stopped, as it
should. The harness had no answer to this. It gave the task up, dropped the approved plan with its other nine tasks, used
up one of the thread's three steps, and began to plan again from the same wrong line. Three such steps end a thread, and
three such threads end the loop, without one line of work.

The next build could not have started either: the checkout and the branch of the given-up task T001 stayed, and GSD Path
names a task only by its number.

## What Changes

- A developer or a planner that meets an approved line which is not true of today's code names the line, what the code
  does and how the line would be true.
- One job checks that in the code. When the line is wrong, it corrects it in the intent and the decisions, and the person
  who approved the goal is asked once, with every line that is gone and every line that is new. Nothing is planned or
  built before they agree. When the line is right, it stays, and the step is given up as before.
- This uses up no step. The guards stay, and the plan goes on: its planner gets it back with the correction, to change
  what follows from it.
- What the tasks of a given-up build left in the repository is taken away before the next build.

## Impact

- The intent and the decisions change only for the person to look at. The harness cannot approve a correction.
- New prompt versions `goal-v7`, `slice-v4` and `intent-v6`. Requests that are approved now stay valid.
