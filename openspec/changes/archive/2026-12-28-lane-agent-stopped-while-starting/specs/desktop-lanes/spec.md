# desktop-lanes

## ADDED Requirements

### Requirement: An agent that is stopped while it starts ends
A lane agent that is told to stop before it serves its folder SHALL serve nothing, SHALL remove its own file and SHALL end.

#### Scenario: A stop during a slow start
- **WHEN** an agent is stopped while it still looks for another agent of its folder
- **THEN** it ends without a heartbeat, and the folder is free
