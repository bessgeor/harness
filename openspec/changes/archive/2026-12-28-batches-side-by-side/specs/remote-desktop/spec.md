## ADDED Requirements

### Requirement: A covering round may have several batches at once
With `remoteDesktop.batchesPerRound` above 1 in the local profile, a thread that only covers SHALL have up to that many batches of its planned cases on remote machines at once, and SHALL capture further cases on this machine while its desktop is free. Each case SHALL be captured once, on one machine, and SHALL get the run folder, record and outcome it would get otherwise. Without the setting, or with 1, a round SHALL have one batch at a time and nothing beside it.

A batch beyond a round's first SHALL start only when a place is free at once, and SHALL leave one of the `atOnce` places to other work. While the loop is paused no batch and no case SHALL start. When the thread stops, its batches SHALL be cancelled. After a setup error the batches under way SHALL end before the thread stops, so that their records count.

#### Scenario: The PC is free
- **WHEN** 696 cases are left, `batchesPerRound` is 3 and the desktop here is free
- **THEN** three batches of 60 run on three remote machines, and this machine captures other cases meanwhile

#### Scenario: Another loop needs a machine
- **WHEN** a round has its batches under way with `atOnce` 4 and a goal's step asks for a remote machine
- **THEN** a place is free for the step

#### Scenario: The last cases
- **WHEN** 40 cases are left and three batches may run
- **THEN** they are shared among the machines instead of filling one batch

#### Scenario: A batch brings no answer
- **WHEN** one of the batches gets no answer
- **THEN** its cases are captured by another batch or on this machine, and the other batches go on
