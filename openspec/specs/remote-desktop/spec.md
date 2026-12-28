# remote-desktop Specification

## Purpose
Defines how a goal step has its window work done on machines of GitHub while no desktop of this machine is free, and how pictures of different environments are kept apart.

## Requirements

### Requirement: A step's desktop work goes to one place
With `remoteDesktop` in the local profile, a goal step SHALL choose where its desktop work is done each time a change of it is to be proved: on this machine while one of its desktop lanes is neither paused nor held, else on remote machines. The window tests, the saved characters and every level, baseline and retake of its comparison SHALL then be done there. The tests before a goal's first step SHALL choose in the same way. At most `atOnce` pieces of work of this machine SHALL be remote at a time. Without the entry all desktop work SHALL stay on this machine. The work SHALL also stay here, and the log say why, when the step's commit has no workflow for it, when GitHub lacks the harness's commit or it was edited here, or when the project's committed settings overlay says otherwise than this machine's.

#### Scenario: The desktop is free
- **WHEN** a step's change is reviewed and the desktop lane is free
- **THEN** the step is proved on this machine

#### Scenario: A person uses the PC
- **WHEN** the desktop lane is paused
- **THEN** the step's window tests, saves and comparison run on remote machines, one after another

#### Scenario: Other settings
- **WHEN** the desktop is taken and the local overlay enables another sourcebook than the committed one
- **THEN** the step waits for the desktop, and the log names the settings file

### Requirement: A piece of remote work is whole and leaves nothing behind
Each piece SHALL run on one machine, from one pushed commit that holds the source, the request and the case file, with the harness at the commit that runs here. Its answer SHALL name the request and the machine's environment, which SHALL be the same before and after the work. The pushed branch SHALL be deleted when the piece ended, and a run still going SHALL be cancelled when the work is stopped. A failed run, a missing or incomplete answer, or one of another request SHALL count as no result: never as a passed or failed check. The piece SHALL then be started once more, and after that be done on this machine.

#### Scenario: GitHub loses a run
- **WHEN** the run of a level ends as failed twice
- **THEN** the log names both, and the level is captured on this machine

#### Scenario: The app differs
- **WHEN** a remote level shows a new difference
- **THEN** the run's folder is brought here, and the step goes back to its developer with the pictures

### Requirement: Pictures of different environments are not compared
A run of a remote machine SHALL carry its environment. A level's rows SHALL be judged only against baselines and retakes of the same environment. A baseline taken in another one SHALL be taken again, at most three times in all; without one the step SHALL end as an execution failure that does not count against its change.

#### Scenario: Windows is updated between two runs
- **WHEN** a level ran before an update and three baseline runs after it
- **THEN** the step ends as an execution failure, and no attribution is made

### Requirement: Stored pictures of the original are proven
Remote machines SHALL get stored pictures of the original only from a job on the project's default branch. It SHALL take every case that has none twice with the released executable, whose hash is the same before and after, and SHALL store a case only when both takes ran to their end and no pixel differs. A case without stored pictures SHALL be named, and SHALL run the original live in a step.

#### Scenario: A picture varies
- **WHEN** two takes of a case differ in one pixel
- **THEN** the case is not stored, and the job names it

### Requirement: A covering round's desktop work goes where a desktop is free
With `remoteDesktop` in the local profile, a thread that only covers SHALL choose a place for each piece of its desktop work: this machine while one of its desktop lanes is neither paused nor held, else one remote machine. A piece is up to 60 of the planned cases that have no capture yet, a discovery's scenarios, a run of cases measured once more, or the saved characters. The remote machine SHALL make the thread's copy of the original itself, and its runs SHALL count only when the copy's executable has the SHA-256 of the one made here. Each planned case SHALL get a run folder and a record of its own, keyed by the environment that took it, and a later thread SHALL reuse the records of the environment that remote machines had last. The work SHALL stay here when the project's fixtures or the original's folder have edits that no commit holds.

#### Scenario: A person uses the PC during a round
- **WHEN** 320 cases are left to capture and the desktop lane is paused
- **THEN** the next 60 are captured on one remote machine, and the round looks at the desktop again before the next ones

#### Scenario: The person leaves
- **WHEN** a remote run ended and the desktop is free
- **THEN** the next case is captured on this machine

#### Scenario: Another copy
- **WHEN** the remote machine's copy of the original has another SHA-256 than the one made here
- **THEN** its runs are not used, the log says so, and this machine does the work

#### Scenario: No answer
- **WHEN** two remote runs in a row bring no answer
- **THEN** this machine does the work, and remote machines are asked again after an hour

### Requirement: A thread that repairs has one place
With `remoteDesktop` in the local profile, a thread that does not only cover SHALL choose its place when it starts: this machine while one of its desktop lanes is neither paused nor held, else remote machines, whose environment it then asks for and keeps. Its captures, retake, diagnosis check, repair checks and the levels of its fixes SHALL all be done there. A run of a later piece in another environment SHALL be repeated, at most three times in all, and then count as an execution failure. A captured case in another environment SHALL count within its own run only, and the retake SHALL call its clusters inconclusive. Without an answer the thread SHALL ask again for about six hours and then stop with a setup error; it SHALL NOT go on in the other place.

#### Scenario: A person uses the PC when the round starts
- **WHEN** the thread starts while the desktop lane is paused
- **THEN** its captures and all its checks run on remote machines, also after the person left

#### Scenario: Windows is updated during the round
- **WHEN** three runs of a repair's check come from machines with another environment
- **THEN** the attempt is rejected as an execution failure, and never as passed

#### Scenario: GitHub does not answer at the start
- **WHEN** no remote machine tells its environment
- **THEN** the thread's place is this machine

### Requirement: The app under test goes along
A capture request for a thread, an attempt or a widened fix SHALL hold the files of the app that was built here, and the remote machine SHALL run them without a build. The run SHALL count only when the answer names the SHA-256 of the executable that was sent.

#### Scenario: A repair is checked
- **WHEN** an attempt was built here and its thread's place is remote
- **THEN** the remote machine captures the attempt's cases with that executable

### Requirement: Pieces judged within one run go where a desktop is free
A discovery's scenarios and the comparison of the suite that ends a coverage goal SHALL choose their place for each run, whatever place the thread has.

#### Scenario: Discovery while the PC is used
- **WHEN** a clean round discovers while the desktop lane is paused
- **THEN** its scenarios run on one remote machine with the thread's app

### Requirement: A fresh machine draws its first text before the work
A remote machine SHALL draw rotated text once before it captures or tests anything, since Windows renders the first such text on a fresh machine differently from every later one. The comparison SHALL stay exact.

#### Scenario: The first case shows a chart
- **WHEN** the first case of a fresh machine shows a chart with a rotated title, and the original is taken live
- **THEN** a build that changed nothing is equal to the original in every pixel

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
