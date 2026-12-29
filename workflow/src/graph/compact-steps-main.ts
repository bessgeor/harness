// Composition root of `npm run steps:compact [-- --write]`: takes the saved steps nobody reads any more out of the
// workflow's checkpoint file. Exits with 0 or 3.
import { SetupError } from "../host/setup-error.js";
import { workflowPaths } from "../paths.js";
import { projectRoot } from "../project-root.js";
import { compactSteps } from "./compact-steps.js";

const usage = `npm run steps:compact             lists each thread's saved steps and how many of them are still read
npm run steps:compact -- --write  puts those in a new file and keeps the old one beside it; stop the loop and the dashboard first`;

async function main(args: readonly string[]): Promise<void> {
  if (args.includes("--help")) return console.log(usage);
  const unknown = args.find((arg) => arg !== "--write");
  if (unknown !== undefined) throw new SetupError(`Unknown argument ${unknown}.\n${usage}`);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  await compactSteps({ path: workflowPaths(projectRoot).checkpoints, write: args.includes("--write"), stamp, log: (line) => console.log(line) });
}

await main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof SetupError ? `Setup error: ${error.message}` : `npm run steps:compact failed: ${(error as Error).stack ?? String(error)}`);
  process.exitCode = 3;
});
