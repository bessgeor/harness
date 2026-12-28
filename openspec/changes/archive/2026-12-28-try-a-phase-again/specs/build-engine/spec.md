## ADDED Requirements

### Requirement: A phase that gave up is tried again by the next thread
When a phase before the plan or the search for guards gave up, the next thread SHALL do it again with new tries, SHALL tell its job why the last thread gave up, and SHALL do no finished phase again. The loop SHALL end after its limit of threads without a merged step.

#### Scenario: Refused three times
- **WHEN** a phase was refused three times and a new thread works on the goal
- **THEN** only that phase and those after it run, and its job is told what was refused

#### Scenario: The fault was the harness's
- **WHEN** research was refused for its form and a newer harness accepts the files
- **THEN** no research job runs again
