## MODIFIED Requirements

### Requirement: What judges the loop is out of its reach
A repair, which the loop merges itself, SHALL change only the files `workflow/src/self/self-scope.ts` lists, and add tests only as new files. The project's own blocks SHALL be out of its reach, also when the project lies in the harness's repository, since they are repaired by rules of their own. What a job changed besides SHALL be put back. It SHALL change no existing test, CI, package, goal, measurement, grading, publishing, parity tool or this module, delete no file, and hold no path, name or key of the machine. A program SHALL check this before a reviewer sees the change.

#### Scenario: A change of a grader
- **WHEN** a repair changes a file in `workflow/src/evals/`
- **THEN** it is refused before its review, and the developer is told

#### Scenario: The project's reader of its fixture files
- **WHEN** a repair of the program changes `workflow/blocks/character-facts.mjs`
- **THEN** the file is put back; it can only be repaired as a block of the project that broke

#### Scenario: The list of blocks
- **WHEN** a repair changes `workflow/blocks/blocks.json`
- **THEN** the file is put back

### Requirement: A proposal has limits too
A proposal SHALL change or add only source files in the folders of `workflow/src/` that judge and in `parity/src/`, besides what a repair may change, add tests only as new files, and add the files of one new OpenSpec change of its own, which count toward no size limit. The specs, every other change and OpenSpec's settings SHALL stay out of its reach. It SHALL NOT touch a goal, an existing test, the known differences, CI, a package or project file, publishing, what reads a change for the guard, or `workflow/src/self/`, nor delete a file. A new test of the parity tools SHALL show no window and send no input. CI SHALL check with the base branch's checker the files and that the new tests fail without the change and pass with it, and `gate` SHALL need that.

#### Scenario: A lower goal
- **WHEN** a proposal changes `workflow/goals/coverage.json` or removes a test
- **THEN** it is refused before its review, and by CI

## ADDED Requirements

### Requirement: A project's own block is repaired in the project's repository
When the loop fails because a block of the project's own list broke, a loop with `--self-repair` SHALL look at that block before it looks at the program. It SHALL run the default branch's block once more on the request that it broke on; when the block answers, the loop SHALL go on without any job. Else a job SHALL find the cause, a developer SHALL change the block's own files and no other, which keep the line ends they had, and a reviewer of another model SHALL approve the change before it runs. The change SHALL pass only when the block then answers the same request, on the same commit of the source as before. It SHALL be one commit on the default branch of the project's repository that says `Change-Origin: evolution`, and a pull request there.

A block that judges nothing SHALL be merged by the loop once CI's `gate` passed on that commit. For a block that judges the loop's work, or that shares a file with one, the pull request SHALL be a proposal from `loop-proposal/<repair>` that says what the change does to the block's judgment, and the loop SHALL NOT merge it; it SHALL wait for a person as beside a proposal for the program. After the merge the loop SHALL commit the default branch's version of the block's files, and nothing else of that branch, to the project's checkout, and go on. A block that was edited there SHALL stop the repair. When the cause lies elsewhere, the program SHALL be looked at as after any other failure. The limits of a repair of the program SHALL hold for blocks, too, counted by themselves in `out/self/blocks/repairs.json`.

#### Scenario: A reader of fixture files breaks
- **WHEN** a block for `read-fixtures` ends with status 1 and a repair of it is approved
- **THEN** the project's repository gets the pull request, it is merged once `gate` succeeds, and the loop goes on with the repaired block

#### Scenario: The block of a goal's measure breaks
- **WHEN** a block that measures a goal breaks on a source it did not expect
- **THEN** a proposal is open in the project's repository, the loop merges nothing, and it goes on with the block as a person merged it

#### Scenario: A change that hides nothing but mends nothing either
- **WHEN** the approved change still breaks on the request
- **THEN** it is not published, and the developer is told what the block printed

#### Scenario: The cause is in the program
- **WHEN** the job finds that the request itself is wrong
- **THEN** nothing of the project is changed, and the program is looked at
