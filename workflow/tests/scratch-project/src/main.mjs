import { readFileSync } from "node:fs";
import { tally } from "./tally.mjs";

for (const path of process.argv.slice(2)) tally(path, readFileSync(path, "utf8"));
