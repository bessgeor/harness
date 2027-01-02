# Harness

A person states an intent. The harness turns it into a goal with a measure, plans it until the developers have no open question, has AI agents build it, proves each step, looks back on its own work and improves itself, and keeps finished goals true. It is meant for any project, new ones first.

That is where it is going. It grows on a first project, [Chummer](https://github.com/bessgeor/ChummerGenSR4), a Windows Forms character generator, and so far it does one kind of work: restructuring an app without changing what it does.

## What works today

It runs unattended as a loop, built on [LangGraph](https://langchain-ai.github.io/langgraphjs/), on a Windows Forms app that has an original to compare with.

- **It compares.** The released app and the one built from the current source run side by side, and every captured screen has to be the same to the last pixel.
- **It explains and fixes.** Agents explain each difference, check the explanation, change the source in a worktree of their own, and review each other's work. A change counts only when every test and screen agrees.
- **It works toward goals.** A person approves the goal. A tool measures it on the compiled code or on what the test scenarios reach, never a model. A goal that was met has to stay met.
- **It improves itself.** The loop repairs its own code, builds abilities and tools it lacks, and looks back on its own runs, each change by a pull request. What judges its work it can only propose to change.

## What is being built

- **From intent to build.** [GSD Path](https://opengsd.net/products/gsd-path) as the engine that takes a person's words to a researched goal, a plan and tasks built in waves, with the harness's own checks and reviews. The code is here and tested with scripted agents; no goal uses it yet.
- **Other projects.** Projects that are no Windows app, or have no original, proven by their own build and tests and by the goal's measure.

Chummer lies in its own repository, with its test cases, its goals and the record of its fixes.

## Running it

Today it needs Windows with an interactive desktop, Node.js 22, .NET 10, Visual Studio Build Tools and a signed-in Claude Code CLI. Check out the harness and the project side by side, name the project's folder by its full path, and start the harness from its own folder:

```powershell
npm ci
$env:HARNESS_PROJECT = "C:\path\to\ChummerGenSR4"
npm.cmd run loop -- --help
```

What a run writes goes to `out/` in the project's folder.

## Working on it

`HARNESS_PROJECT` can also name `workflow/tests/sample-project`, by its full path. The harness's tests then run without any app: `npm run workflow:typecheck`, `npm run workflow:test`, `npm run contracts:test`, `npm run ci:test` and `npm run openspec:validate`. [AGENTS.md](AGENTS.md) holds the rules for a change and names the guide of each part in `docs/guide/`, and `openspec/` holds the specs and the log of changes. Each change says whether a person asked for it (`explicit`) or the harness decided it (`evolution`).

## License

All rights reserved, see [LICENSE.md](LICENSE.md).
