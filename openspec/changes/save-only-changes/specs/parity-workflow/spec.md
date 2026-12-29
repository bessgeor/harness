## MODIFIED Requirements

### Requirement: Runs are checkpointed and resumable
Each `npm start` SHALL be a thread whose graph state is checkpointed in `out/workflow/` after every step, and SHALL print its thread ID. `npm start -- --resume <thread>` SHALL continue that thread from its last checkpoint with the options it was started with, and SHALL NOT accept other options. Resuming a thread that does not exist or has finished SHALL be a setup error.

What the captures and compares of a round store SHALL grow with the number of its cases and not with their square: a step SHALL store what it wrote to the plan and the outcomes, not their whole values, and a task SHALL be stored with what it works on, not with the thread's state. A checkpoint SHALL be stored only after the writes it rests on. A thread whose checkpoints hold whole values SHALL resume from its last checkpoint like any other.

#### Scenario: Resume after an interruption
- **WHEN** a run is stopped (killed, Ctrl+C or a setup error) after case 1 was captured and compared, and `npm start -- --resume <thread>` runs
- **THEN** case 1 is neither captured nor compared again
- **AND** the run continues with the cases that had not completed

#### Scenario: Finished thread
- **WHEN** `npm start -- --resume <thread>` names a thread that ran to its end
- **THEN** it exits with status 3 without running any step

#### Scenario: Twice the cases
- **WHEN** rounds of 40, 80 and 160 cases run to their end
- **THEN** the last doubling adds about twice the stored bytes that the first added

#### Scenario: Thread stored with whole values
- **WHEN** a round that an older version stopped between two cases is resumed
- **THEN** it goes on with the cases that had not completed, and triage gets every planned case
