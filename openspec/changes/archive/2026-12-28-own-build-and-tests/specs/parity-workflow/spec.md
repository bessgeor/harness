# parity-workflow

## ADDED Requirements

### Requirement: Without an original a thread is only its goal
In a project whose adapter declares no original a thread SHALL need `--goal`, SHALL refuse the options that choose cases, captures or repairs, and SHALL go from its start to the goal stage and conclude. It SHALL capture, compare, diagnose, repair and discover nothing. Its accepted steps SHALL be merged into the branch it started on, so a detached HEAD SHALL be a setup error.

#### Scenario: A project of another kind
- **WHEN** `npm start -- --goal quiet-library` runs in a project that is no Windows app and has a block that measures the goal
- **THEN** the thread takes its steps, merges them, records the goal as met and exits with 0

#### Scenario: No goal
- **WHEN** `npm start` runs there without a goal
- **THEN** it is a setup error that says what a thread can do there
