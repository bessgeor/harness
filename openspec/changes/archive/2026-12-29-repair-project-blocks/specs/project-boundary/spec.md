## MODIFIED Requirements

### Requirement: Each change goes to the repository of its side
The loop SHALL publish its fixes, goal steps, tunings, discovered cases and the repairs of the project's own blocks to the project's repository. It SHALL make its repairs of the program, proposals and abilities from the default branch of the harness's repository, publish them there, and take the harness's newer program into the harness's checkout only. The records of that work SHALL stay with the output of the runs in the project's folder. A recorded pull request that the harness's repository does not have SHALL be asked for by its address, so that a proposal opened where the harness was before keeps its end.

#### Scenario: Two repositories
- **WHEN** a loop works on a project in another folder, a discovery admits a case and a failure of the program is repaired
- **THEN** the project's repository gets the pull request of the case and the harness's the pull request of the repair, and neither gets the other's branch

#### Scenario: A repair is merged
- **WHEN** the repair of a loop on another project was merged
- **THEN** the harness's checkout holds it and the project's checkout stays at its commit

#### Scenario: A trial without the app in the harness's repository
- **WHEN** an ability is tried for a project in another folder
- **THEN** the app is built from the project's checked-out commit, and an uncommitted edit there is not part of it

#### Scenario: A proposal from the repository the harness was in before
- **WHEN** the harness moved to another repository and an ability or a tool is recorded as proposed with a pull request of the earlier one
- **THEN** it is recorded as merged when that pull request was merged, and keeps waiting while it is open
