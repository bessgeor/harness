# Say in each commit what kind of change it is and which models made it

Origin: explicit

## Why

The person who runs the harness asked for semantic commits (Conventional Commits). A list of commits did not tell what kind
of change each one is, whether the harness or Claude in the project's threads made it, or which models worked on it.

## What Changes

- The harness's commits and the titles of its pull requests are
  `type(scope): harness <design>><develop>><review>: message`, with the models that the run recorded for the change.
- The commits and titles of an agent that a person works with are `type(scope): manager <model>: message`.
- Merge commits, and commits that only carry work between two steps, stay as they are.

## Impact

- Nothing reads the old titles or subjects: pull requests are found by branch and by the first line of their description,
  commits by their trailers. Both stay.
- A pull request that is open keeps its title until the harness revises it.
