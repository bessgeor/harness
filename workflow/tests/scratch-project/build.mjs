// Puts the tool as people get it into the folder it is given.
import { cpSync } from "node:fs";
import { join } from "node:path";

cpSync("src", process.argv[2], { recursive: true });
cpSync("package.json", join(process.argv[2], "package.json"));
