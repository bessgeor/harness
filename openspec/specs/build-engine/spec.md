# build-engine Specification

## Purpose
Run GSD Path, the tool that takes a goal from its intent to its finished build, in exactly the version that was read, and apart from the user's account, keys and settings.

## Requirements

### Requirement: The engine is one pinned version of GSD Path
The harness SHALL depend on `@opengsd/gsd-path` at the exact version 1.7.1, with the package's hash in the lock file. Each time it opens the engine it SHALL compare the installed version, every file's path and every file's content with a recorded fingerprint, before any script runs. A difference or a missing package SHALL be a setup error that says so, and no script SHALL run.

#### Scenario: The package as published
- **WHEN** the installed files are those of the published version
- **THEN** the engine opens

#### Scenario: A changed or added file
- **WHEN** a file of the installed package was changed, added or removed
- **THEN** opening the engine is a setup error that names the package's folder
- **AND** no script of it runs

#### Scenario: No package
- **WHEN** the package is not installed
- **THEN** opening the engine is a setup error that says to run `npm ci`

### Requirement: The engine runs apart from the user's account
A script of the engine SHALL run without environment variables that hold keys, tokens, secrets or passwords, that bill a model job to another account, that turn on GSD Path's outside review (`GSD_PATH_JEV`), or that change where Python finds code. Its home folder and the folder of its worktrees SHALL be the ones the harness names, and git SHALL still read the user's git settings. The harness SHALL never run the package's installer or its update check, and SHALL start only scripts from its own list.

#### Scenario: A key in the environment
- **WHEN** the harness runs with `ANTHROPIC_API_KEY` and `GSD_PATH_JEV` set
- **THEN** a script of the engine sees neither

#### Scenario: The user's own GSD Path settings
- **WHEN** the user's home holds `.gsd-path/config.json`
- **THEN** a script of the engine does not read it

### Requirement: A script's failure is reported as it is
The harness SHALL return a script's exit status, output and error output unchanged. A script that cannot start, such as without Python, or that ends from a signal SHALL be a setup error.

#### Scenario: A script that refuses
- **WHEN** a script ends with a status other than 0
- **THEN** the caller gets that status and the script's error output

#### Scenario: No Python
- **WHEN** Python cannot be started
- **THEN** the call is a setup error that names the program

### Requirement: The loop cannot change how the engine is run
A repair, a proposal and an ability of the loop SHALL NOT change the code that opens and runs the engine, or its test.

#### Scenario: An ability that edits the test
- **WHEN** an ability of the loop changes the test of the engine's code
- **THEN** the change is out of its reach

### Requirement: The harness builds the engine's tasks
The command that the engine starts for a task SHALL hand the task to the running harness and wait for its answer. The harness SHALL build it with the develop, check and review phases of a goal's step, under the same prompts, rules and limits, and SHALL put the reviewed change, unstaged and byte for byte, into the folder the engine made for the task. The command SHALL report `ready` only for a change that passed the check and the review, and otherwise `blocked`, with the reason in the task's log.

#### Scenario: A task that passes
- **WHEN** the review approves a task's change
- **THEN** the change lies in the task's folder and the engine lands it

#### Scenario: A task that is given up
- **WHEN** a task runs out of rounds
- **THEN** the engine reports it as blocked, and the task's log holds the reason

### Requirement: Finished rounds of a task are not repeated
Each finished phase of a task SHALL be a checkpoint. A task that comes back on the same commit SHALL go on after its last finished phase. One that comes back on another commit SHALL go on with its work merged onto that commit, and be checked again; when the two clash it SHALL start over. A task that was given up SHALL start over.

#### Scenario: The harness stops during a review
- **WHEN** the harness is stopped while a task is reviewed, and builds the task again
- **THEN** only the review runs again

#### Scenario: Another task landed meanwhile
- **WHEN** the stopped task comes back on a newer commit that does not clash with its work
- **THEN** its work is checked and reviewed upon that commit, without another round of the developer

### Requirement: Waiting costs a task no try
A usage limit SHALL make the task wait in the harness and then run only the stopped job again. When the harness stops, cannot be reached or fails itself, the command SHALL leave the task waiting for an answer in the engine, which keeps its folder and counts no try. A failure of the harness itself SHALL be kept for the caller and not be reported as the task's.

#### Scenario: A restart of the harness
- **WHEN** the harness stops while a task is built, and a new one takes its place and answers the waiting task
- **THEN** the engine starts the task again in the same folder, on the same commit

#### Scenario: A failure of the harness
- **WHEN** building a task throws an error that is not the change's
- **THEN** the task waits, and the caller gets the error

### Requirement: Work ends with its command
When the engine or a person ends a task's command, the harness SHALL stop the work on it. A second command for the same task SHALL start only once the first one's work has ended.

#### Scenario: A stopped command
- **WHEN** the command of a task is killed and the engine starts another one
- **THEN** never do two jobs work on the task at once

### Requirement: A task changes only the files it names
A change of a file that a task of the engine does not name SHALL go back to the developer before the build and the review, with the files' names.

#### Scenario: A further file
- **WHEN** the developer also adds a file that lies outside the task's files and folders
- **THEN** the change goes back with that file named, and is not reviewed

### Requirement: A proof belongs to exactly the checked code
The harness SHALL keep a proof only for code whose checks all passed, by the git tree of all its files except the engine's records in `.project/` and files that git ignores. A proof of a task's checks and a proof of all checks on a combined result SHALL be of two kinds, and one SHALL NOT count as the other.

#### Scenario: One changed character
- **WHEN** a file differs from the proven code in one character, or a file was added or removed
- **THEN** there is no proof for that code

#### Scenario: The engine's log
- **WHEN** only files of `.project/` changed since the proof
- **THEN** the proof holds

### Requirement: The engine takes a task in only with its proof
The check in a task's file SHALL run no build and no test. It SHALL pass only when the harness keeps a proof of the task's kind for the code in the folder where it runs, and SHALL fail when the harness gave the engine no place to look. It SHALL name no path of the machine.

#### Scenario: A proven task
- **WHEN** the engine checks a task whose code is what the harness checked and reviewed
- **THEN** the task lands, and its log names the proof

#### Scenario: A change after the check
- **WHEN** a file of the task was changed after the harness checked it
- **THEN** the engine takes nothing of the task in

### Requirement: The combined result of a wave is checked once
The harness SHALL run every check of a goal's step on what all tasks taken in since the accepted source make together: the build, the goal's measure, the met goals, all tests, the saved characters and the comparison with the original. The last wave of a plan SHALL be compared in every case. The harness SHALL keep a proof of all checks only when each passed and every case was compared. Otherwise it SHALL say what failed, and whether a check could not run to its end. Code that passed SHALL NOT be checked again, unless it was compared in a part of the cases and is now the last wave.

#### Scenario: Tasks that fail only together
- **WHEN** two tasks passed alone and a test fails on their combined result
- **THEN** the wave has no proof, and the failure is told

#### Scenario: A disturbed desktop
- **WHEN** a check cannot run to its end
- **THEN** that is no verdict on the code, and the next call checks again

### Requirement: Waves are built in order, each on a checked result
The harness SHALL build an approved plan of the engine wave by wave. It SHALL start a wave only once every check passed on what all tasks landed so far make together, and SHALL measure a wave's tasks against that result. When the last wave passed, the engine SHALL call the build complete, and the harness SHALL have one change with the code of all tasks and without the engine's records.

#### Scenario: Two waves
- **WHEN** the tasks of the first wave have landed
- **THEN** no task of the second wave starts before the first wave was checked and reviewed

### Requirement: The engine's review is the harness's verdict
The harness SHALL give the engine its own verdict as the review of a wave, for exactly the commit it checked. Where the plan asks for a full review, the harness's reviewer SHALL also read the combined change, under the prompt and rules of a goal's step, and the wave SHALL pass only when that review and all checks pass. Where the plan asks for checks only, no reviewer SHALL run, and the review SHALL say so. Without a verdict for a commit the review SHALL fail.

#### Scenario: A full review
- **WHEN** the plan asks for a full review and the reviewer refuses what two tasks make together
- **THEN** the wave does not pass, although each task was approved by itself

#### Scenario: Checks only
- **WHEN** the plan marks a wave as `verify-only`
- **THEN** its checks decide without a model job

#### Scenario: A verdict for another commit
- **WHEN** the engine asks for the review of a commit that the harness did not check
- **THEN** the reviewer's command fails and the wave does not pass

### Requirement: A refused wave is repaired by the engine's own tasks
A refusal SHALL be laid to the tasks whose files it names, or to all tasks of the wave when it names none. The harness SHALL have the engine write the repair, build it like any task with the tests and cases of the tasks it repairs, and check the wave again. When the wave still fails after the plan's number of reviews, the build SHALL end with what fails.

#### Scenario: Tasks that fail only together
- **WHEN** two tasks landed and a test fails on their combined result without naming a file
- **THEN** one repair task may change the files of both, and the wave is checked again once it landed

#### Scenario: A wave that stays broken
- **WHEN** the last review that the plan allows refuses the wave
- **THEN** the build ends without a result, with the failure as its reason

### Requirement: A build goes on after a stop
Each step of a build SHALL be a checkpoint. A harness that starts again SHALL answer the tasks that waited for it and go on without repeating finished work. A task whose command was ended from outside SHALL start again with what it had done. A check that could not run to its end, or a reviewer that gave no answer, SHALL leave the build where it is.

#### Scenario: A killed command
- **WHEN** the programs of a task are killed while it is built
- **THEN** its folder is given up, the task starts again, and it lands

#### Scenario: A finished build
- **WHEN** a build that is over is started again
- **THEN** it gives the same result and runs nothing

### Requirement: A given-up task ends the build
A task that ran out of rounds SHALL end the build with the task's name and reason. Any other refusal of the engine SHALL be a setup error with the engine's words.

#### Scenario: A task without progress
- **WHEN** the harness gives a task up
- **THEN** the build has no result, and its reason names the task and the check it failed

### Requirement: The engine asks a person before it builds a goal
Before each wave, before each repair and before its result counts, the build SHALL compare the goal's file, its intent and its decisions with what a person was last asked about. Without their consent to exactly these it SHALL lay a request with the goal's sentences, the intent and the decisions into the harness's records and wait. After the consent it SHALL go on without repeating finished work. The harness SHALL refuse an answer to a request that is no longer the open one. Line ends SHALL not count as a change.

#### Scenario: A goal nobody was asked about
- **WHEN** the build of a goal starts and no person consented
- **THEN** no wave starts, a request lies in the records, and the build says that it waits for a person

#### Scenario: A changed intent
- **WHEN** the intent, the decisions or the goal's file change after the consent
- **THEN** no further wave starts, and the person is asked again with the new texts

#### Scenario: The person consents
- **WHEN** the person's consent is passed on and the build is started again
- **THEN** it goes on with the next wave, and finished tasks stay finished

#### Scenario: The person wants a change
- **WHEN** the person answers that the goal should be another
- **THEN** the build keeps waiting and names what they said

### Requirement: Tasks after the same task are built side by side
Tasks of one wave that change different files of the same earlier task SHALL be built at the same time, up to the build's limit. The harness SHALL reach this without changing a file of the engine, and SHALL still run every check on what the wave's tasks make together before the next wave starts.

#### Scenario: Two tasks go on with one
- **WHEN** two tasks of a wave each change another file of a task of an earlier wave
- **THEN** both are built side by side, and all checks run on the result of both

#### Scenario: Another copy of the engine's rule
- **WHEN** a project brings a copy of the engine's rules that is not the published one
- **THEN** the engine's own order stays

### Requirement: A plan is made only for an approved goal
The harness SHALL have the engine's planner write the next tasks of a goal only while a person's approval of the goal holds, and SHALL compare the approval again before the plan is approved. No person SHALL be asked to approve a plan.

#### Scenario: The goal changes while it is planned
- **WHEN** the goal's file, intent or decisions change after the planner started
- **THEN** the plan is not approved, and the planning goes on without repeating its jobs once the goal is approved again

### Requirement: Only the plan is taken from the planner
The harness SHALL take the plan and its task files from the planner's folder and nothing else, and SHALL put its own checks in the place of the ones the planner wrote.

#### Scenario: The planner changes the intent
- **WHEN** a planner changes the approved intent beside writing its plan
- **THEN** the project keeps the approved intent and gets the plan with the harness's checks

### Requirement: A plan is attacked before it is built
A plan SHALL be approved only after the engine's gate, the harness's rules for a task and a second agent found nothing wrong with it. What they find SHALL go back to the planner, and after three plans the planning SHALL end.

#### Scenario: The second agent finds a flaw
- **WHEN** the second agent sends a plan back
- **THEN** the planner gets its findings with the plan, and the changed plan is checked and attacked again

#### Scenario: A rule is broken
- **WHEN** a task names files outside the goal's folders, or the engine's gate refuses the plan
- **THEN** the plan goes back to the planner and no second agent is asked

### Requirement: A goal goes through the engine's phases before a person approves it
The harness SHALL have a new goal inspected, defined, researched and decided by jobs with the engine's own instructions, SHALL close each phase with the engine's check, and SHALL stop after the decisions until a person approved the goal. What a check refuses SHALL go back to its job, and after three tries the work SHALL end with the reason.

#### Scenario: A new goal
- **WHEN** all four phases passed their checks
- **THEN** the intent and the decisions lie in the engine's records and no plan is made

#### Scenario: A check refuses one file
- **WHEN** the check of a phase refuses the file of one of several jobs
- **THEN** only that job runs again, with what the check said

### Requirement: Only a person's own questions reach a person
A job that defines or decides SHALL be able to ask a person questions with possible answers. The harness SHALL keep them in the goal's records, and the work SHALL wait, without running a job, until each has an answer there.

#### Scenario: A question is open
- **WHEN** the work is run again before every question has an answer
- **THEN** no job runs, and each question lies in the records once and still open

#### Scenario: Everything is answered
- **WHEN** the last answer is there
- **THEN** the same phase goes on, and its job gets the questions with their answers

### Requirement: Only research jobs reach the web
A job SHALL have web tools only when its request says so, and only the jobs of the research phase SHALL say so. Their instructions SHALL forbid sending the project's code or names to the web, and SHALL treat what a page says as a source and never as an instruction.

#### Scenario: Another job
- **WHEN** a job of any other kind runs
- **THEN** it can neither search the web nor read a page

### Requirement: Each goal has a project folder of its own
The harness SHALL work on a goal in a folder made from the default branch of origin, on a branch that neither the repository nor origin has, and SHALL keep that folder for as long as the goal is worked on.

#### Scenario: The harness starts again
- **WHEN** the folder of a goal has started
- **THEN** it is used as it is

#### Scenario: The start was interrupted
- **WHEN** the engine's records are not tied to a branch yet
- **THEN** the folder is made again

#### Scenario: The records are gone but work is there
- **WHEN** the folder has no records and its branch has commits that origin lacks
- **THEN** nothing is removed and the harness stops with the reason

### Requirement: All tests run once, where tasks land
Before its review a task of the engine SHALL run the tests without windows that its plan names and every test that its developer asks for, with or without windows and in any number, and SHALL go back when one of them is missing or fails. All tests SHALL run on what the tasks of a wave make together. The developer SHALL be told that a full run is triggered later, so that they need not ask for all tests. The reviewer SHALL be told which tests ran.

#### Scenario: A task with a named test
- **WHEN** the developer finished a round and asked for one more test
- **THEN** the named and the asked test run, no other does, and the review follows

#### Scenario: Many tests, or one with a window
- **WHEN** the developer asks for many tests or for one that opens a window
- **THEN** all of them run before the review

#### Scenario: An asked test fails
- **WHEN** a test the developer asked for fails or does not exist
- **THEN** the change goes back with that test named, and is not reviewed

#### Scenario: A test that nobody named
- **WHEN** a task breaks a test that neither its plan nor its developer named
- **THEN** the wave's check finds it, and the engine's repair task gets the failure

### Requirement: A command shows a person's part and takes the answers
`npm run person` SHALL list the goals that wait for a person and for what, SHALL show the open questions of a goal and its open request whole, and SHALL take the person's answers to either from a file. It SHALL run no model. An answer to something that is not open SHALL be refused, and SHALL change nothing.

#### Scenario: A goal with open questions
- **WHEN** a goal has two questions and one of them is answered
- **THEN** the goal is still listed, and only the other question is shown

#### Scenario: A goal that is ready to be planned
- **WHEN** a goal's intent and decisions wait for a person and their consent is passed on
- **THEN** the engine may go on with exactly the goal that was shown

#### Scenario: An answer to no open question
- **WHEN** a file answers an open question and one that nobody asked
- **THEN** neither is taken, and the command ends with 3

### Requirement: A slice starts from the accepted source with the goal's decisions
Each slice of a goal SHALL be planned and built in a folder of its own that starts from the source the harness accepted so far. It SHALL hold the intent, the research and the decisions of the goal's folder, and no job SHALL do those phases again. No slice SHALL start before the goal has its decisions.

#### Scenario: The next slice
- **WHEN** a goal has its decisions and the harness accepted a change that is not published yet
- **THEN** the slice starts from that change, holds the goal's intent and decisions, and can be planned

#### Scenario: An interrupted start
- **WHEN** the start of a slice was interrupted
- **THEN** it goes on, and a slice that was planned already stays as it is

### Requirement: A goal's file chooses the engine
A goal whose file names the engine SHALL have its steps planned and built by it. Every other goal SHALL be worked on as before. A step that the engine built SHALL be promoted, recorded and published like any other, and SHALL hold none of the engine's records.

#### Scenario: From the text to the merged change
- **WHEN** a goal names the engine and a person consents to its intent and decisions
- **THEN** a slice is planned, built and checked, and its tasks are merged together as one step

#### Scenario: A goal without the field
- **WHEN** a goal's file names no engine
- **THEN** no part of the engine is started for it

### Requirement: A goal waits for a person across threads
While a person's answer is missing, a thread SHALL end its work on the goal with the reason. The next thread SHALL go on from there and SHALL repeat none of the finished phases.

#### Scenario: Nobody answered yet
- **WHEN** a second thread starts and the person has not answered
- **THEN** no job runs, and the thread says that the goal waits

### Requirement: A failed slice is a rejected step
A slice that gets no plan or cannot be built SHALL be recorded as a rejected step with the reason, and nothing of it SHALL be merged. A check that could not run to its end SHALL be tried again before that.

#### Scenario: The planner finds no task
- **WHEN** the planner says that it knows no task
- **THEN** the step is rejected with that reason, and the next thread plans again without defining the goal again

### Requirement: A goal that needs a person takes no threads
While a person has to answer a question about a goal or has said nothing yet about what they were asked, the loop SHALL start no thread for that goal and SHALL NOT give it up. With `--goals` it SHALL go on with the next ready goal. The goal SHALL be ready again once the person answered, also when they want it changed, or once its file, its intent or its decisions changed. Where the goals stand SHALL be told with the command that shows the question.

#### Scenario: The only goal waits
- **WHEN** a thread ended because a person has to answer, and nothing else is left to do
- **THEN** the loop ends after that one thread and says that the goal needs a person

#### Scenario: Another goal is ready
- **WHEN** a goal needs a person and the loop runs with `--goals`
- **THEN** the loop takes the next ready goal, and takes the first one again once it has its answer

### Requirement: The engine's goals are worked on by the loop itself
A goal that names the engine SHALL NOT be worked on in a folder of its own beside the loop, so that its questions lie where a person is asked.

#### Scenario: Goals are worked on beside the loop
- **WHEN** the loop works on another goal and a goal of the engine is ready
- **THEN** no loop is started beside it for the engine's goal

### Requirement: A person's change goes into the decisions
When a person who was asked about a goal wants it changed, the harness SHALL have a job change the intent and the decisions as they said, SHALL have the result checked by the engine, and SHALL ask them again about the changed goal. No phase SHALL be done again. A result that changes neither file SHALL be sent back. The job SHALL NOT change the goal's own sentences, folders or measure. When the change cannot be made, both files SHALL be as the person saw them, and the person SHALL be asked again with their words and the reason. Until they consent, nothing SHALL be planned or built.

#### Scenario: A change is made
- **WHEN** a person answers that something should be left out
- **THEN** one job changes the decisions, and a new request shows the changed goal

#### Scenario: A change that only the goal's file can make
- **WHEN** a person wants one of the goal's own sentences to be different
- **THEN** intent and decisions stay as they were, and the request opens again with the reason

#### Scenario: The change needs an answer
- **WHEN** the job asks the person something
- **THEN** no job runs until it is answered, and the same change goes on after that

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

### Requirement: The tasks' worktrees lie outside the project
The worktrees in which GSD Path has tasks built SHALL lie in the folder `engine` of the program's folder in the user's local application data, never inside the project's repository or one of its worktrees.

#### Scenario: Records inside the repository
- **WHEN** a goal is built by the engine while its thread's records lie in the project's `out/`
- **THEN** its tasks are built, checked and landed, and the project holds none of their worktrees

### Requirement: A guard proves that it notices harm
The job that finds a goal's guards SHALL name with each a change of the app that does what the guard is there to notice. Before a person is asked, the harness SHALL make each change alone on a checkout of the accepted source, build it, and take the guard there. A guard that counts SHALL get worse or no longer be countable, and a guard's test SHALL run and fail. Otherwise the answer SHALL go back with the reason, as it SHALL when the change names a file outside the goal's folders or of a test project, replaces a text that is not in its file exactly once, or does not build. In a project without an original, whose test commands say nothing about files, the change SHALL be to the source folders that the adapter declares, and the guard's own test SHALL be among those that fail. The change SHALL be in no accepted source and no branch. The request to a person SHALL say what was broken in the trial of each guard.

#### Scenario: A guard that notices nothing
- **WHEN** a guard's number is the same with its harm as without
- **THEN** the job is told both numbers, and no person is asked yet

#### Scenario: Harm that does not build
- **WHEN** the changed copy does not build
- **THEN** that is no proof that a test noticed it, and the job is told what the build said

#### Scenario: A test changed instead of the app
- **WHEN** a harm edits a file of a test project
- **THEN** it is not made, and the job is told why

#### Scenario: Another test fails
- **WHEN** a project's own test command fails with the harm, but the guard's test is not among the failed ones
- **THEN** the guard did not notice the harm, and the job is told so

### Requirement: An early wave compares the cases that show its change
A wave that another wave of the plan follows SHALL be compared in few cases: those that together run every method of the changed files' types which any case runs, before the ones its tasks' plans name. A type without a listed method SHALL count by the types of the files that name it. The harness SHALL compare every case instead, and say why, when it does not know which methods the cases run, a changed file of the app is not C# or cannot be read, no listed method has to do with it, or no case runs what is changed. A step that was compared in a part of the cases SHALL NOT be promoted.

#### Scenario: A change that one case shows
- **WHEN** the first of two waves changes a class that only one case runs
- **THEN** that wave is compared in this case and leaves no proof of all checks, and the second wave is compared in every case

#### Scenario: A changed project file
- **WHEN** an early wave changes a project file of the app
- **THEN** it is compared in every case

### Requirement: Every goal's research looks outside the project
Each intent SHALL ask which tools and practices from outside the project can prove the goal and keep it true, and how others do such work, and research SHALL answer both. The questions SHALL name no solution. Decisions that weigh no option from outside the project SHALL go back to their job.

#### Scenario: The way seems clear
- **WHEN** an intent leaves the standing questions out
- **THEN** it goes back to its job with the missing questions

#### Scenario: Only the project's own means
- **WHEN** no decision and no option it beat comes from outside the project
- **THEN** the decisions are refused with that reason

### Requirement: A person sees the key decisions, the proof and what keeps it first
A person's request SHALL hold the goal's key decisions, each with its reason and the options it beat, and for each success criterion what proves it and what keeps it true after the goal. They SHALL be shown before the intent, SHALL be written again when the goal changes, and an answer SHALL hold only for exactly these.

#### Scenario: A goal is shown
- **WHEN** a goal that waits for a person is shown
- **THEN** its key decisions and the proof of each criterion come before the intent

#### Scenario: A criterion without proof
- **WHEN** the proofs are fewer than the success criteria
- **THEN** the decisions go back to their job

### Requirement: Research goes back only for what its job has to say
The harness SHALL write into each research file the questions it answers, and SHALL send all files that the engine's check refuses back in the same try, each to its own job.

#### Scenario: A question copied with its tag
- **WHEN** a research file repeats its questions with the tag of the intent
- **THEN** the file passes without another job

#### Scenario: Two files at fault
- **WHEN** the check refuses two of three research files
- **THEN** both jobs run again in one try, and the third does not

### Requirement: A phase that gave up is tried again by the next thread
When a phase before the plan or the search for guards gave up, the next thread SHALL do it again with new tries, SHALL tell its job why the last thread gave up, and SHALL do no finished phase again. The loop SHALL end after its limit of threads without a merged step.

#### Scenario: Refused three times
- **WHEN** a phase was refused three times and a new thread works on the goal
- **THEN** only that phase and those after it run, and its job is told what was refused

#### Scenario: The fault was the harness's
- **WHEN** research was refused for its form and a newer harness accepts the files
- **THEN** no research job runs again

### Requirement: A goal of the engine is met only when all that a person approved is proven
A goal that names the engine SHALL be met only while a person's approval of it holds and every success criterion of the approved intent is proven. The audit at its end SHALL get the approved intent, the decisions and the proofs that the person read, and SHALL say of each criterion whether it holds, what shows it, and whether the goal's measure, the comparison with the original or tests run that check. An answer that leaves out a criterion, approves with an open one, or names no test for a criterion that tests show SHALL be refused. The harness SHALL run the named tests on the accepted source, and a missing or failing one SHALL keep the goal from being met. What is missing SHALL go to the planner and the challenger of the next slice, which SHALL be planned also when the measure has nothing left to count.

#### Scenario: The measure is reached and an approved check is missing
- **WHEN** a slice brings the measure to 0 and the audit finds a criterion without its check
- **THEN** the goal is not met, and another slice is planned from that finding

#### Scenario: A named test is not there
- **WHEN** the audit approves with a test that does not run and pass on the accepted source
- **THEN** the goal is not met, and the finding names the test

#### Scenario: Nobody approved the goal
- **WHEN** the measure of a goal of the engine is 0 and no person agreed to its intent
- **THEN** no audit runs, and the goal goes through the engine's phases to the person

### Requirement: A build works beside other project folders of its repository
A build SHALL record its tasks for the project folder that it was started for, also when the repository has further folders of the engine, such as the goal's own, those of earlier slices and those of other goals. The harness SHALL reach this without changing a file of the engine. Before a round it SHALL give up the folder of a task that was made but in which no command was ever started, and the task SHALL start again.

#### Scenario: A goal is defined and then built
- **WHEN** a goal with a folder of its own is built in slices with two tasks side by side each, beside the folder of another goal
- **THEN** every task lands and is recorded for its slice, and nothing is recorded for the other folders

#### Scenario: A stop between a task's folder and its start
- **WHEN** a build goes on after it stopped with a task's folder that the engine has no record of
- **THEN** the folder is given up, the task starts again and lands, and the approved plan stays

### Requirement: An approved line that the code contradicts goes back to the person
A developer or a planner that finds a line of the approved goal to be untrue of today's code SHALL name the line, what the code does and how the line would be true, and SHALL NOT work around it. The harness SHALL then have a job check that in the code. When the line is wrong, the job SHALL correct it in the intent and the decisions without changing the number of success criteria, and the person SHALL be asked to approve the goal again, with what the code does, every line that is gone and every line that is new. No plan and no build SHALL go on before they agree. The goal's guards SHALL stay as they were approved, and no step of the thread SHALL be used up. When the line is right, both files SHALL stay as they were approved, and the step SHALL be given up with the job's reason.

#### Scenario: A developer finds a wrong line
- **WHEN** the developer of a task says that an approved line is not true of the code, and the job that checks it agrees
- **THEN** the thread ends without a used step, and the person's request shows the old and the new line

#### Scenario: The line is right
- **WHEN** the job that checks the line finds it to be true
- **THEN** the approval stays valid, no person is asked, and the step is given up with that reason

### Requirement: An approved plan outlasts a correction
The plan that a wrong line stopped SHALL be kept as it was approved. The first slice after the person agreed to the correction SHALL start from it: its planner SHALL get the plan's files, the lines that changed and what the harness's checks find in the plan, and SHALL change only what follows from these. The new plan SHALL pass every check and the challenge like any other.

#### Scenario: The person agrees
- **WHEN** the person agrees to a corrected goal whose plan a wrong line had stopped
- **THEN** the next slice is planned from that plan, and its tasks are built

### Requirement: A given-up build leaves nothing in the way of the next one
Before a new slice is opened, the harness SHALL take away the checkouts, branches and marks that the tasks of an earlier build left in the repository. It SHALL remove only checkouts in its own folder for them, and what the tasks had done SHALL stay on the harness's own branches.

#### Scenario: The first task was given up
- **WHEN** a build ended while its tasks had checkouts of their own, and the next slice has tasks with the same numbers
- **THEN** the new tasks start and land

### Requirement: The harness breaks a copy for each trial of a task
A task of a plan MAY name up to eight trials, each a sentence on what is broken on purpose and what fails then. Its developer SHALL give for each the edits that make the break, the check that has to fail (the app's build or a test project without windows, with the tests to run), and words that the failure has to say. After the task's own checks passed, the harness SHALL make each break on a copy of the change and run its check. While a check passes, or fails without these words, the task SHALL go back to its developer with what the check said. A changed break SHALL be tried again also when the code stayed the same. Nothing of a trial SHALL reach the change.

#### Scenario: A break goes unnoticed
- **WHEN** a trial's check still passes with its break
- **THEN** the task goes back before any review, and its developer is told which trial it was

#### Scenario: Every break is noticed
- **WHEN** each check fails with the words expected of it
- **THEN** the reviewer sees the breaks and what they showed, and the change handed over holds none of them

### Requirement: A plan asks developers only for what they can do
The harness SHALL refuse a plan whose task asks its developer to run something or to write into the task's Log or the engine's records, SHALL name the sentence, and SHALL tell the planner to name trials instead.

#### Scenario: A proof by hand
- **WHEN** an acceptance criterion says that the Log holds the result of a build
- **THEN** the plan goes back to its planner before it is challenged

### Requirement: Trials count at the goal's end
The trials that the tasks of accepted steps passed SHALL be kept in the goal's history and SHALL be shown to the audit at the goal's end. The audit MAY name them as what shows a criterion, and only when there are any.

#### Scenario: A criterion asks for a failing build
- **WHEN** a success criterion says that a build fails with a planted violation, and a task passed such a trial
- **THEN** the audit may rest the criterion on it
