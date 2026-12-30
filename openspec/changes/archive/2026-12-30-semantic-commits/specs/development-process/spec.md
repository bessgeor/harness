## ADDED Requirements

### Requirement: Commits say their kind and who made them
Every commit that is no merge, and the title of every pull request, SHALL have the form `type(scope): <maker>: message` of Conventional Commits, with `!` after the scope only for a breaking change. For a commit the harness publishes or accepts, `<maker>` SHALL be `harness <design>><develop>><review>` with the models that its records or role settings name for that change: `none` for a step that no model took, `unknown` for one whose record names no model. A change that the program made without a model SHALL say `harness` alone. For an agent that a person works with, `<maker>` SHALL be `manager <model>`. The commits with which the harness only carries work between its own steps MAY have any subject.

#### Scenario: The harness proposes an ability
- **WHEN** the harness publishes an ability that Opus 5.6 planned and reviewed and Sonnet 5.6 wrote
- **THEN** its commit and its pull request's title start with `feat(screenshot-testing): harness opus-5.6>sonnet-5.6>opus-5.6: `

#### Scenario: Nobody reviewed the change
- **WHEN** the harness publishes discovered test cases
- **THEN** the title names the models that chose and wrote them, and `none` for the review

#### Scenario: An agent commits for a person
- **WHEN** Opus 5.6 commits a new feature of the harness that a person asked for
- **THEN** the subject starts with `feat(<scope>): manager opus-5.6: `
