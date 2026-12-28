## ADDED Requirements

### Requirement: The same code builds the same app
The harness's build of the app SHALL NOT write the commit into the files it makes, so that completed captures stay usable while the code is the same.

#### Scenario: A merge that changes no code
- **WHEN** the app is built at two commits whose code is the same
- **THEN** its files are the same
