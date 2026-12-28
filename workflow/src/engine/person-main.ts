// Composition root of `npm run person -- <command>`: what the harness asks a person, and what they
// said. Exits with 0 or 3 (see --help).
import { SetupError } from "../host/setup-error.js";
import { workflowPaths } from "../paths.js";
import { projectRoot } from "../project-root.js";
import { runPersonCommand } from "./person-commands.js";

try {
  runPersonCommand(process.argv.slice(2), {
    goals: workflowPaths(projectRoot).engineGoals,
    now: () => new Date(),
    log: (line) => console.log(line),
  });
} catch (error) {
  const failure = `npm run person failed: ${(error as Error).stack ?? String(error)}`;
  console.error(error instanceof SetupError ? `Setup error: ${error.message}` : failure);
  process.exitCode = 3;
}
