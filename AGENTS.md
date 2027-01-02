# Agent guide

## The guides

This file holds the rules for every change. How each part is meant to work, with its own rules, stands in a guide of its own. Read the guide of a part before you change or run it, and leave the others closed. A word like "see Goal" in a guide names a section of this table. Two kinds of pointer need care, since the guides were one file: "see below" and "see above" can mean a section of another guide, and where a loop publishes something, "see Loop" means Loop driver.

| Part | Guide | Sections | Code |
| --- | --- | --- | --- |
| What a project tells the harness, and the harness's settings | `docs/guide/adapter.md` | Repository adapter, Harness settings (also retros, findings and costs) | `workflow/adapter.json`, `workflow/src/adapter.ts`, `app-text.ts`, `harness-settings.ts`, `retro/`, `counts/`, `workflow/harness.yaml` |
| The engine that builds goals, GSD Path | `docs/guide/build-engine.md` | Build engine | `workflow/src/engine/`, the prompts in `goal/` for intent, slices and guards |
| Blocks around the engine | `docs/guide/blocks.md` | Blocks | `workflow/src/blocks/`, `goal/guards.ts`, `workflow/packs/`, `workflow/blocks/` |
| Goals, their steps and measures | `docs/guide/goal.md` | Goal | `workflow/src/goal/`, `coverage/`, `workflow/goals/`, `Parity.ModelClosure`, `Parity.ModelReach`, `Parity.ReachProbe` |
| Capturing and comparing both apps | `docs/guide/capture.md` | Visual parity capture, Visual parity compare | `parity/src/`, `parity/tests/`, `parity/scripts/`, `parity/cases/`, `parity/fixtures/`, `workflow/src/steps/` |
| The workflow, its threads and steps | `docs/guide/workflow.md` | Parity workflow | `workflow/src/graph/`, `steps/`, `cases/`, `triage/`, `options/`, `store/` |
| What the app can do and which cases reach it | `docs/guide/discovery.md` | Interaction inventory, Interaction discovery | `workflow/src/inventory/`, `discovery/`, `parity/inventory/`, `parity/discovery/`, `parity/cases/discovered.json` |
| From a difference to a merged fix | `docs/guide/diagnosis-and-repair.md` | Diagnosis (also the agents' models), Repair, Widening, Loop (next attempts and outcomes), Merge, Fix changes | `workflow/src/agents/`, `diagnosis/`, `repair/`, `widening/`, `loop/`, `fixes/`, the folder `fixes/` at the top |
| Evaluating and tuning prompts | `docs/guide/evaluation.md` | Evaluation, Tuning | `workflow/src/evals/`, `review/`, `tuning/`, `workflow/evals/` |
| The loop that runs threads, publishes and repairs itself | `docs/guide/loop-driver.md` | Loop driver | `workflow/src/loop-driver/`, `publication/`, `self/`, in `loop/` the pauses (`loop-control.ts`, `loop-monitor.ts`, `thread-pauses.ts`) |
| The loop's page | `docs/guide/dashboard.md` | Loop dashboard | `workflow/src/dashboard/` |
| Desktops, lanes and remote machines | `docs/guide/desktop.md` | Desktop use | `workflow/src/lanes/`, `remote-desktop/` |
| CI and its planner | `docs/guide/ci.md` | Continuous integration | `.github/workflows/`, `ci/` |

When a change alters how a part works, describe it in that part's guide. Add a line here only for a rule that holds whatever part a change touches. `npm run ci:test` fails when this file grows past its limit, or when a guide is missing in the table.

## Rules for every part

Each of these stands in full in the guide named behind it.

- **Only a person changes** `workflow/adapter.json`, `workflow/harness.yaml` (adapter), a goal's file (goal), a list of blocks (blocks) and `ci/app-lines-exceptions.json` (ci), takes out a known difference (loop-driver), or deletes an old `checkpoints.sqlite.before-<time>` (workflow).
- **Only when a person asks for it**, widen what the loop may repair (`workflow/src/self/self-scope.ts`, loop-driver) or delete the record of a met goal (`workflow/goals/met/`, goal).
- **A person's answer is theirs.** Never answer a goal's request yourself: `npm run person -- answer` only passes on their own words (build-engine). The repository owner decides about a check that gets more forgiving, and in every doubtful case (loop-driver).
- **The loop's pull requests.** Read `docs/guide/loop-driver.md` before you merge, close or comment on one (`loop-…`). A proposal (`loop-proposal/…`) needs checks before its merge that CI does not make. Closing one refuses the change, and a comment can have the loop revise it.
- **A thread's branches.** Delete `accepted/<thread>` or a branch under `workflow/<thread>/` only when the thread is finished (diagnosis-and-repair), and never check out a step's branch while its thread can still run (goal).
- **One live run per desktop.** Never start a capture run while another is active, and watch a slow one instead of restarting it. `npm run parity:test` drives the desktop, too. Leave the mouse and keyboard alone meanwhile (desktop).
- **Two outcomes.** Report whether a run executed apart from what it showed (capture), and a difference between two runs of an eval with its n and interval (evaluation).
- **No line of the app's code** in the harness, in a test's sample too: the app has another license. Nor copy in or link code under the GPL, LGPL or AGPL from anywhere else (ci).
- **A new character file** goes into `parity/fixtures/characters/` only after you reviewed its names, notes, links and images (capture).
- **A changed prompt gets a new version** (build-engine, adapter), and a committed tuning for the old one is rolled back (loop-driver).
- **GSD Path stays as it was installed.** Never edit its files, never run its installer or `npx gsd-path`, and start its scripts only through `workflow/src/engine/gsd-path.ts` (build-engine).
- **Line endings.** The parity and generated C# sources are CRLF; keep them so, and commit no attributes that change it (workflow).

## OpenSpec workflow

- Every change is an OpenSpec change under `openspec/changes/<change-name>/` using the `spec-driven` schema. Project context and per-artifact rules live in `openspec/config.yaml`; the CLI feeds them into each artifact's instructions.
- Use the generated workflows: `/opsx:propose`, `/opsx:apply`, `/opsx:archive` in Claude Code, and the matching `openspec-*` skills in Codex. They are generated files; regenerate them with `npx openspec update` instead of editing them.
- Commit order on a change's branch:
  1. proposal, design, spec deltas and tasks (about eight tasks at most);
  2. small implementation commits;
  3. `verification.md`;
  4. `npx openspec archive <change-name>` as the final commit.
- Say who decided the change: `evolution`, the harness itself, or `explicit`, a person asked for it, also when an agent writes it. `proposal.md` has the line `Origin: evolution` or `Origin: explicit` between its title and its first section, and every commit ends with the trailer `Change-Origin: evolution` or `Change-Origin: explicit`, in one paragraph with its other trailers such as `Co-Authored-By`. CI's job `origin` (`ci/change-origin.mjs`) fails a pull request without them. It leaves out merge commits and commits made on one from before the rule. The harness's own branches (`loop-…`) are checked, too. The harness adds the trailer with `evolutionTrailer` (`workflow/src/git/change-origin.ts`).
- Write commit subjects and pull request titles as Conventional Commits that say who made the change, `type(scope): maker: message`. `!` goes after the scope, `feat(scope)!:`, and only for a breaking change. Merge commits keep git's words.
  - Yours, when you work with a person: `feat(intent-2-goal): manager opus-5.6: message`, with the short name of the model you are.
  - The harness's: `feat(screenshot-testing): harness opus-5.6>sonnet-5.6>opus-5.6: message`, with the models that designed, developed and reviewed the change; `none` for a step no model took, `unknown` for one whose record names none, and no names when the program made the change without a model. Write every such subject with `commitSubject` (`workflow/src/git/commit-subject.ts`).
- Run `npm run openspec:validate` (strict) before every commit that touches `openspec/`. A failing validation blocks the change.

## One change per pull request

- A branch is named after its change and carries exactly that one change.
- Branch from `main`, or from the predecessor change's branch while its pull request is still open.

## Verification evidence

- Each change has `verification.md` beside its proposal. List the commands you ran and what they printed or produced.
- Keep fixture-tested scope separate from live evidence. When a live dependency is unavailable, list the requirement as unverified; fixture results never stand in for a live run.
- Preserve real failures: record a failed step as a failure with its output, never as a skip, a warning or a success. Report execution failures separately from visual differences.
- Mark a task done only when the evidence it names is recorded.

## Canonical executable

- `bin/ChummerGenSR4.exe` is the canonical build and is immutable. Never rebuild, replace, copy over or edit it.
- The app's Release configuration builds `ChummerGenSR4.exe` into `bin/`, so never build it with the default output path.
- Before and after any run that launches it, record its SHA-256. Both must equal `9ff3009946f0212842eb5aa803c3d8e1697752040229f52b25f584e7b0ae9e56`.

## The harness and the project

- The workflow knows two roots. `repositoryRoot` is the project: the app's source, its cases and goals, and the output of the runs under `out/`. `harnessRoot` (`workflow/src/harness-root.ts`, also in the workflow's paths) is the folder the harness itself lies in: its program, tools, contracts, settings and specs. The project is the harness's own folder unless the environment variable `HARNESS_PROJECT` holds the full path of another; a folder that does not exist or has no `workflow/adapter.json` is a setup error of every command.
- Start a new path from the root of the side its file belongs to. Commands take the project's from `workflow/src/project-root.ts`.
- Each change goes to the repository of its side. The loop's fixes, goal steps, tunings and cases are published from the project's folder. Its repairs, proposals and abilities are made, published and taken in by `programRepository` (`workflow/src/self/program-repository.ts`) in the harness's; there `repositoryRoot` is the harness's root. Their records stay in the project's `out/self/`.
- `workflow/tests/sample-project/` is a project for the harness's own tests: Chummer's adapter and fix schema, letter for letter (Chummer's CI compares them with `npm run ci:test`, so change this copy first, then Chummer's in the pull request that moves its `workflow/harness-version.json`). With `HARNESS_PROJECT` naming it by its full path, the tests run without Chummer. A test that needs more of the project than that reads it from `projectRoot`, in a file apart from the tests that don't.
- `ci/ownership.json` says whose every tracked file is, by folder; the longest entry that covers a file decides. A file in a new folder of `workflow/` or `parity/`, or a new one at the top, needs an entry, and so does the record of an OpenSpec change of the app itself. `npm run ci:test` names each file that has none.

## Contracts

- Data read or written by more than one language is defined by a JSON Schema in `contracts/schemas/`. Edit the schema, then run `npm run contracts:generate`; never edit `contracts/generated/` by hand.
- Every schema needs an example in `contracts/examples/`. `npm run contracts:check` (drift), `npm run contracts:test` (TypeScript round-trip) and `npm run parity:test` (C# round-trip) must pass.
