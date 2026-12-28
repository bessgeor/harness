## MODIFIED Requirements

### Requirement: A planned task is a task file of GSD Path
The planner SHALL give each task a title, the reason, instructions, the files it may touch, up to three cases that should be compared first, or none, the goal's sentences it serves, acceptance criteria, and one to five tests that show it, each with one of the goal's test projects and its full name. A plan without one of these, or with a sentence or project the goal does not have, SHALL be refused and asked for again. The loop SHALL write the task as a task file of GSD Path 1.7.1, with one command that runs the named tests, keep it beside the step's folder, and show it to the challenger, the developer and the reviewer. CI SHALL have GSD Path's own checker read such a file on every change of the harness, from the package version and content that a person looked through.

#### Scenario: A plan without a test
- **WHEN** a planner's task names no test
- **THEN** the plan is refused, and the planner is asked again

#### Scenario: The format drifts
- **WHEN** a change of the harness writes a task that GSD Path's checker refuses
- **THEN** CI fails with what the checker says
