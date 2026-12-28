# build-engine

## ADDED Requirements

### Requirement: The tasks' worktrees lie outside the project
The worktrees in which GSD Path has tasks built SHALL lie in the folder `engine` of the program's folder in the user's local application data, never inside the project's repository or one of its worktrees.

#### Scenario: Records inside the repository
- **WHEN** a goal is built by the engine while its thread's records lie in the project's `out/`
- **THEN** its tasks are built, checked and landed, and the project holds none of their worktrees
