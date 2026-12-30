import { deepStrictEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { commitSubject, modelsOfSteps, shortModel } from "../src/git/commit-subject.js";

test("a subject names the kind of change, its scope and the models that designed, wrote and reviewed it", () => {
  const models = modelsOfSteps([
    { step: "Found the cause", model: "claude-opus-5-6" },
    { step: "Challenged it", model: "claude-haiku-5-5" },
    { step: "Wrote the change", model: "claude-sonnet-5-6" },
    { step: "Reviewed it, round 1", model: "claude-haiku-5-5" },
    { step: "Reviewed it, round 2", model: "claude-opus-5-6" },
  ]);
  equal(
    commitSubject("feat", "screenshot-testing", models, " Open\nmenus "),
    "feat(screenshot-testing): harness opus-5.6>sonnet-5.6>opus-5.6: Open menus",
  );
});

test("a step that no model took is none, an unrecorded model is unknown, and a change without models names nobody", () => {
  deepStrictEqual(modelsOfSteps([{ step: "Wrote the change", model: null }]), { develop: null });
  equal(commitSubject("fix", "parity", { develop: null }, "x"), "fix(parity): harness none>unknown>none: x");
  const several = { design: "claude-opus-5-6", develop: "claude-opus-5-6, claude-sonnet-5-6" };
  equal(commitSubject("test", "a", several, "x"), "test(a): harness opus-5.6>opus-5.6+sonnet-5.6>none: x");
  equal(commitSubject("fix", "a", null, "x".repeat(300)).length, 256);
  equal(commitSubject("ci", "harness", null, "x"), "ci(harness): harness: x");
});

test("a model is named without its maker, its date and its variant", () => {
  const names = ["claude-opus-5", "claude-haiku-4-5-20251001", "claude-opus-4-20250514", "claude-opus-5-6[1m]", "gpt-5.1-codex"];
  deepStrictEqual(names.map(shortModel), ["opus-5", "haiku-4.5", "opus-4", "opus-5.6", "gpt-5.1-codex"]);
});
