## ADDED Requirements

### Requirement: A project without an original publishes what it reaches
A loop with `--pull-requests` SHALL publish the steps and the met goals of a project without an original in that project's own repository, as it does for one with an original: each as a pull request, merged only once CI's `gate` passed on it. The pull request SHALL name the checks that ran there, and SHALL NOT speak of a comparison with an original, of captures or of saved files.

#### Scenario: A met goal
- **WHEN** a loop with `--pull-requests` meets a goal in such a project, and its checks pass
- **THEN** the project's default branch holds the change and the goal's record, each merged by a pull request of its own

#### Scenario: The project's checks refuse the change
- **WHEN** the project's checks fail on the step's pull request
- **THEN** it stays open, nothing is merged, and the goal's record is not published
