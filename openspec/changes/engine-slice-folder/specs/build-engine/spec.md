## ADDED Requirements

### Requirement: A slice starts from the accepted source with the goal's decisions
Each slice of a goal SHALL be planned and built in a folder of its own that starts from the source the harness accepted so far. It SHALL hold the intent, the research and the decisions of the goal's folder, and no job SHALL do those phases again. No slice SHALL start before the goal has its decisions.

#### Scenario: The next slice
- **WHEN** a goal has its decisions and the harness accepted a change that is not published yet
- **THEN** the slice starts from that change, holds the goal's intent and decisions, and can be planned

#### Scenario: An interrupted start
- **WHEN** the start of a slice was interrupted
- **THEN** it goes on, and a slice that was planned already stays as it is
