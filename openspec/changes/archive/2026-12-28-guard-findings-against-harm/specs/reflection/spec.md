## MODIFIED Requirements

### Requirement: A finding's measure shows its problem
The success of a finding SHALL say in plain words what is counted, which is the problem itself, with a target. Where a field of the retro's table shows the problem, it SHALL be a share or a mean over that field. The harness SHALL then work out the value itself and refuse the answer when the table lacks the field, when the field or value belongs to one row only by its name, time or whole text, when the field is effort (cost, time or tokens) or free text of a model, when the value reaches the target already, or when the runs the finding names reach it. Where no field shows it, a finding of kind tooling debt SHALL leave the field out, and the change made for it SHALL bring the code that counts it. A value found SHALL be stored with the finding.

#### Scenario: A target that is reached already
- **WHEN** a finding asks for at most 20% rejected reviews and 10% of the table's are rejected
- **THEN** the answer is invalid and the job is told that the target is reached today

#### Scenario: A number that misses the problem
- **WHEN** none of the runs that a finding names has the value it wants to see less often
- **THEN** the answer is invalid

#### Scenario: Cheaper is not solved
- **WHEN** a finding about targets that are ranked again without need asks for fewer tokens for each ranking
- **THEN** the answer is invalid and the job is told to count the problem

### Requirement: Later work decides whether a finding is solved
A finding SHALL count as solved only while the newest runs or tasks since its retro reach the target, over as many as the retro's table had, at least 5 and at most 40, and none of its guards is broken. Each guard SHALL be held against the runs or tasks of the work it is about that began after the retro, over as many as its table had, by the same bounds. Until there are enough for the target and for every guard, the finding SHALL count as waiting, unless the target is missed or a guard is already broken. A mean that the later ones no longer hold SHALL count as a broken guard. A goal that ended has no later tasks, so for a retro of a goal the later ones SHALL be the ended tasks that worked for any goal since. The next retro of the same kind and `npm run retro -- findings` SHALL say where each finding stands and what got worse.

#### Scenario: Merged, but no better
- **WHEN** a finding's proposal is merged and the later runs still miss its target
- **THEN** the finding is not reached, and the next retro of that kind reads so

#### Scenario: Too few runs since
- **WHEN** a finding came from 20 runs and 7 have ended since
- **THEN** it waits for later work

#### Scenario: Reached with harm
- **WHEN** the later runs reach a finding's target but one of its guards got worse than chance allows
- **THEN** the finding is not reached, and its state names that guard, the work it is about and its value now

#### Scenario: Other work has not gone on
- **WHEN** the target is reached and a guard is about discovery, which has not run often enough since
- **THEN** the finding waits for discovery

## ADDED Requirements

### Requirement: A finding names what must not get worse
Beside its measure a finding SHALL name one to four guards: shares or means that must not get worse, each over the table of the retro or of another kind of job or task. At least one SHALL be about another kind, when any has at least 5 counted runs or tasks that go on to the time of the retro's table; the retro SHALL get up to 40 of the newest of each such kind. The harness, and not the finding, SHALL work out each guard's value and its limit: two standard errors of the difference between the table and as many later rows. It SHALL refuse the answer when a guard cannot be worked out, is the success's own number over the same work, is named twice, or could reach its worst possible value by chance alone. Value and limit SHALL be stored with the finding.

#### Scenario: Only its own work is protected
- **WHEN** a finding about ranking names guards about ranking alone, and discovery has 12 runs of the same days
- **THEN** the answer is invalid and the job is told which other kinds there are

#### Scenario: Chance is not harm
- **WHEN** 18 of 20 subjects were kept when a finding was made, and 16 of 20 are kept later
- **THEN** its guard holds, and at 15 of 20 it is broken

#### Scenario: A finding from before guards
- **WHEN** a stored finding has a measure and no guards
- **THEN** it is still read, and its target alone decides

### Requirement: A change brings the code that counts its problem
When no field shows the problem of a finding, the loop SHALL send the change for it back, before anyone reviews it, until its counts hold one under the name the harness gave the finding. Once the program with that code runs, the harness SHALL run it over the runs or tasks of the retro and over the later ones. When it finds no problem, or nothing, in those of the retro, the finding SHALL NOT count as solved whatever it finds later. Until then the finding SHALL be shown as not counted.

#### Scenario: A count that sees nothing
- **WHEN** a merged count finds 0 in the runs that showed the problem and 0 in the later ones
- **THEN** the finding is not solved, and its state says that its count proves nothing

#### Scenario: A change without its count
- **WHEN** a developer solves the problem but adds no count of the finding's name
- **THEN** the change goes back to the developer before the review

### Requirement: A reviewer looks for numbers reached by cheating
A finding SHALL name one to four ways to reach its numbers without solving its problem. The developer and the reviewer of the change made for it SHALL be told them, and the reviewer SHALL ask for a revision when the change does one. The pull request SHALL list them for the person who decides. A review SHALL NOT count as proof that a finding is solved.

#### Scenario: Recording less
- **WHEN** a change makes the count smaller by recording fewer rankings
- **THEN** the reviewer has been told of that way and asks for a revision
