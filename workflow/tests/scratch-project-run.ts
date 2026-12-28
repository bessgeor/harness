// Runs `npm start`, or with `loop` first `npm run loop`, with scripted answers of the models. A
// program of its own: the project is chosen by an environment variable when the modules load.
import "./scratch-project-answers.js";

const isLoop = process.argv[2] === "loop";
if (isLoop) process.argv.splice(2, 1);
await import(isLoop ? "../src/loop-driver/loop-main.js" : "../src/main.js");
