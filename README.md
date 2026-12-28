# Harness

A program that has AI agents restructure an app without changing what it does, proves each step, and improves itself. It runs unattended as a loop, built on [LangGraph](https://langchain-ai.github.io/langgraphjs/).

- **It compares.** The released app and the one built from the current source run side by side, and every captured screen has to be the same to the last pixel.
- **It explains and fixes.** Agents explain each difference, check the explanation, change the source in a worktree of their own, and review each other's work. A change counts only when every test and screen agrees.
- **It works toward goals.** A goal is measured on the compiled code or on what the test scenarios reach. A goal that was met stays met.
- **It improves itself.** The loop repairs its own code, builds abilities it lacks, tunes its prompts on evals, and looks back on its own runs, each by a pull request.

Its first project is [Chummer](https://github.com/bessgeor/ChummerGenSR4), a character generator for Windows. It lies in its own repository, with its test cases, its goals and the record of its fixes.

## Running it

It needs Windows with an interactive desktop, Node.js 22, .NET 10, Visual Studio Build Tools and a signed-in Claude Code CLI. Check out the harness and the project side by side, name the project's folder by its full path, and start the harness from its own folder:

```powershell
npm ci
$env:HARNESS_PROJECT = "C:\path\to\ChummerGenSR4"
npm.cmd run loop -- --help
```

What a run writes goes to `out/` in the project's folder.

## Working on it

`HARNESS_PROJECT` can also name `workflow/tests/sample-project`, by its full path. The harness's tests then run without any app: `npm run workflow:typecheck`, `npm run workflow:test`, `npm run contracts:test`, `npm run ci:test` and `npm run openspec:validate`. [AGENTS.md](AGENTS.md) describes every part, and `openspec/` holds the specs and the log of changes. Each change says whether a person asked for it (`explicit`) or the harness decided it (`evolution`).

## License

All rights reserved, see [LICENSE.md](LICENSE.md).
