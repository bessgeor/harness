## ADDED Requirements

### Requirement: A goal names only test projects that are there
CI SHALL refuse a change of the project after which a goal names a test project that does not exist in it.

#### Scenario: A test project moves away
- **WHEN** a pull request removes a test project that a goal names
- **THEN** CI fails and says which goal names which project
