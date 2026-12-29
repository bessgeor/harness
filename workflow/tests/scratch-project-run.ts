// Runs `npm start`, or with `loop` first `npm run loop`, with scripted answers of the models. A
// program of its own: the project is chosen by an environment variable when the modules load.
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { fileURLToPath } from "node:url";
import "./scratch-project-answers.js";

// A loop with `--self-repair` runs in a process of its own, which gets the scripted answers, too.
const spawn = childProcess.spawn;
const own = fileURLToPath(import.meta.url);
const withAnswers = (program: string, args: readonly string[], options: object) => {
  const isLoop = Array.isArray(args) && args[2]?.endsWith("loop-main.ts") === true;
  const given = isLoop ? ["--import", "tsx", own, "loop", ...args.slice(3)] : args;
  return spawn(program, given, options);
};
childProcess.spawn = withAnswers as typeof spawn;
syncBuiltinESMExports();

const isLoop = process.argv[2] === "loop";
if (isLoop) process.argv.splice(2, 1);
await import(isLoop ? "../src/loop-driver/loop-main.js" : "../src/main.js");
