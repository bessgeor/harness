## MODIFIED Requirements

### Requirement: A repair is shown to repair
Before a job reviews it, every round of a repair or an ability SHALL compile, with the parity tools and all their tests when it changes C#; this SHALL run nothing of the change. What does not compile SHALL go back to the developer with the compiler's messages. So SHALL a change with a line of the app's code, by the rules of CI's job `lines`, in a file it changes; such lines in other files SHALL NOT count against it, and a look that fails otherwise SHALL be left to CI. A machine on which the parity tools do not build without the change either SHALL end the work, recorded as cut short. Before it is published, a repair SHALL be approved by a review job of another model, and its new tests SHALL compile and fail on the source as it was and pass with the repair, where everything SHALL compile. It SHALL be merged only when CI's `gate` passed on the reviewed commit, and opened only while no other pull request of the loop waits for CI.

#### Scenario: A test that proves nothing
- **WHEN** the new test passes without the repair
- **THEN** the change goes back to the developer, within four rounds

#### Scenario: A change that does not compile
- **WHEN** a round's change passes the rules and does not compile
- **THEN** it goes back to the developer with the compiler's messages, and no review job runs for it

#### Scenario: A change that copies a line of the app
- **WHEN** a new test of a round's change holds a line of the app's code
- **THEN** the change goes back to the developer with that line and its place in the app, and no review job runs for it
