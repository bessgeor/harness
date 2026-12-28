## ADDED Requirements

### Requirement: The harness finds what a goal has to protect
Once the intent and the decisions of a goal of the engine are final, and before a person is asked, the harness SHALL list what work toward the goal could harm: each of the goal's folders, the parts around them, costs, people, safety, the cheapest wrong way to succeed, and what rejected steps of the goal broke. A job SHALL answer each of these areas with at least one guard or with a reason why it has none, and SHALL name ways to look successful without being so. The harness SHALL send the answer back when an area is unanswered, when no guard is named, when a guard is not checked by a block that counts or by a test without windows, when it could not stand in a goal's file, when its number differs between two counts of the accepted source, or when its test does not run and pass there. After three refusals the thread SHALL end with the reason. The guards SHALL be looked for again when the goal's file, its intent or its decisions changed, and not otherwise.

#### Scenario: An area without an answer
- **WHEN** the job names neither a guard nor a reason for an area
- **THEN** its answer goes back with that area's name

#### Scenario: A number that varies
- **WHEN** a block counts a guard's number twice on the same source and the numbers differ
- **THEN** the job is told both numbers, and no person is asked yet

#### Scenario: Another thread
- **WHEN** a later thread works on a goal whose text, intent and decisions are the same
- **THEN** no job looks for guards again

### Requirement: A person sees the guards with the goal
The request to a person SHALL hold the guards with what they protect, what could harm it, how and when they are checked and today's numbers, the areas left without one with their reasons, and the ways to cheat. An answer SHALL hold only for exactly these.

#### Scenario: Guards that changed
- **WHEN** the guards were found anew after the person agreed
- **THEN** nothing is planned or built until they agreed again

### Requirement: Found guards hold like those of the goal's file
The guards that were found SHALL hold for the goal's plan, tasks, waves and end in every thread, beside those in the goal's file, and the numbers of the first accepted source SHALL be their start. The jobs that plan, write and review SHALL read them and the ways to cheat. They SHALL NOT change what a met goal is recorded as.

#### Scenario: A task harms a found guard
- **WHEN** a task raises a found guard's number of which less is better
- **THEN** it goes back to its developer with both numbers

#### Scenario: The goal is met
- **WHEN** a goal with found guards is met
- **THEN** its record has the fingerprint of the goal's file
