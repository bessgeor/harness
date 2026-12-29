## MODIFIED Requirements

### Requirement: The tests of a change read their own source tree
The checks of a repair, a proposal and an ability SHALL NOT take the project from the loop's `HARNESS_PROJECT`. They SHALL run for the project their source tree holds, or for its sample project when it holds none. A test that reads more of the project than the sample holds, as CI's planner or its trait `Side` tells, SHALL run for the project the loop works on instead. Without that project it SHALL count as not passed, and the check SHALL name it.

#### Scenario: A loop on another project
- **WHEN** the loop runs with the variable set and tests a repair
- **THEN** the tests take the repair's source tree as their project

#### Scenario: The harness in a repository of its own
- **WHEN** a repair's source tree has no `workflow/adapter.json`
- **THEN** its tests run for `workflow/tests/sample-project/` of that tree

#### Scenario: An adjusted test that reads the app's source
- **WHEN** an ability adjusts a test that reads the app's source, and the harness lies in a repository of its own
- **THEN** that test runs for the project the loop works on, and has to pass there

#### Scenario: Such a test without a project
- **WHEN** a proposal with such a test is checked and no project is given
- **THEN** the proposal does not pass, and the check names the test
