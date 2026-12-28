import { deepStrictEqual, equal, match, throws } from "node:assert/strict";
import { test } from "node:test";
import { SetupError } from "../src/host/setup-error.js";
import type { GateState } from "../src/publication/pull-request-host.js";
import { bringsProgram } from "../src/self/checkout-update.js";
import { fetchProgram } from "../src/self/passed-program.js";
import { gitHubHost } from "../src/publication/pull-request-host.js";
import { publishingRepository } from "./publication-fixtures.js";

const source = "workflow/src/reader.ts";

function offered(states: Record<string, GateState | Error>) {
  const asked: string[] = [];
  const texts = new Map<string, string>();
  const repository = publishingRepository({ [source]: "old\n", "README.md": "old\n" });
  const { git } = repository;
  const real = gitHubHost(git, repository.gh);
  const host = {
    ...real,
    gate: (commit: string): GateState => {
      const text = git(["cat-file", "blob", `${commit}:${source}`]).trim();
      texts.set(commit, text);
      asked.push(text);
      const state = states[text] ?? "pending";
      if (state instanceof Error) throw state;
      return state;
    },
  };
  const look = () => {
    const { commit, held } = fetchProgram(git, host, (other) => bringsProgram(git, other));
    const text = git(["cat-file", "blob", `${commit}:${source}`]).trim();
    return { text, state: held?.state ?? null, reason: held?.reason ?? null };
  };
  return { ...repository, asked, look };
}

test("a newer program is offered only once CI's gate passed on that commit", () => {
  const states: Record<string, GateState> = { one: "pending" };
  const main = offered(states);
  main.onMain({ [source]: "one\n" });
  const held = main.look();
  deepStrictEqual([held.text, held.state], ["old", "pending"]);
  match(held.reason!, /^the newer program [0-9a-f]{12} is not taken in yet: its CI has not ended$/);
  states["one"] = "failed";
  deepStrictEqual([main.look().text, main.look().state], ["old", "failed"]);
  states["one"] = "passed";
  deepStrictEqual(main.look(), { text: "one", state: null, reason: null });
});

test("while the newest has not passed, the newest commit before it that has is offered", () => {
  const main = offered({ one: "passed", two: "passed", three: "failed", four: "pending" });
  for (const text of ["one", "two", "three", "four"]) main.onMain({ [source]: `${text}\n` });
  const { text, state } = main.look();
  deepStrictEqual([text, state, main.asked], ["two", "pending", ["four", "three", "two"]]);
});

test("CI that cannot be read keeps the program here, and an error of the program is no answer", () => {
  const main = offered({ one: new SetupError("gh api failed: 502"), two: new TypeError("wrong") });
  main.onMain({ [source]: "one\n" });
  const { text, state, reason } = main.look();
  deepStrictEqual([text, state], ["old", "unknown"]);
  match(reason!, /its CI cannot be read \(gh api failed: 502\)$/);
  main.onMain({ [source]: "two\n" });
  throws(() => main.look(), TypeError);
});

test("a commit that brings no program needs no CI", () => {
  const main = offered({});
  main.onMain({ "README.md": "new\n" });
  equal(main.look().state, null);
  deepStrictEqual(main.asked, []);
});
