import { deepStrictEqual, equal, throws } from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { originalApp } from "../src/adapter.js";
import { planCases } from "../src/cases/case-plan.js";
import { withModeActions, withoutModeLists } from "../src/cases/mode-actions.js";
import { ModeSchema, modeOfCase } from "../src/modes.js";

const shot = (name: string) => [{ type: "capture", name }];
const timings = { startupDelaySeconds: 3, settleMilliseconds: 300, sequences: {} };
const characters = [
  { path: "a.chum", mode: "build" },
  { path: "b.chum", mode: "career" },
];

test("a case file with a list beside the other fields for each mode is read as one with modeActions", () => {
  const older = { ...timings, buildActions: shot("a"), careerActions: shot("b"), characters };
  const current = { ...timings, modeActions: { build: shot("a"), career: shot("b") }, characters };
  deepStrictEqual(withModeActions(older), current);
  equal(withModeActions(current), current);
  // Both forms in one file: it stays as it is, and the capture runner refuses the field it does not know.
  const both = { ...current, buildActions: [] };
  equal(withModeActions(both), both);
  for (const other of [null, 3, "text", [older], timings]) equal(withModeActions(other), other);

  const folder = mkdtempSync(join(tmpdir(), "mode-actions-"));
  try {
    const plans = [older, current].map((document) => {
      const path = join(folder, "cases.json");
      writeFileSync(path, JSON.stringify(document));
      return planCases(path, [], []);
    });
    deepStrictEqual(plans[0], plans[1]);
    deepStrictEqual(plans[0]!.cases.map((item) => [item.name, item.actions]), [["build-a", shot("a")], ["career-b", shot("b")]]);

    const path = join(folder, "missing.json");
    writeFileSync(path, JSON.stringify({ ...current, modeActions: { build: shot("a") } }));
    throws(() => planCases(path, [], []), /characters\[1\] has no actions of its own, and modeActions has none for the mode 'career'/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test("a registry's case file rendered with an empty list for each mode counts as rendered today", () => {
  const today = { ...timings, modeActions: {}, characters };
  deepStrictEqual(withoutModeLists({ ...timings, buildActions: [], careerActions: [], characters }), today);
  equal(withoutModeLists(today), today);
  const edited = withoutModeLists({ ...timings, buildActions: shot("a"), careerActions: [], characters });
  deepStrictEqual(edited, { ...timings, modeActions: { build: shot("a"), career: [] }, characters });
});

test("only the modes the adapter names are modes", () => {
  deepStrictEqual(Object.keys(originalApp().forms).map((mode) => ModeSchema.safeParse(mode).success), [true, true]);
  for (const other of ["draft", "toString", ""]) equal(ModeSchema.safeParse(other).success, false, other);
  equal(modeOfCase("career-Skull Carver - career@save"), "career");
  throws(() => modeOfCase("draft-plan"), /is no mode of workflow\/adapter.json/);
});
