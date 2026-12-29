import { deepStrictEqual, equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { jsonSchemaOf } from "../src/agents/job-output.js";
import { screenCoverage, type ComparedCapture } from "../src/coverage/screen-coverage.js";
import { planActionTypes, ScenarioOutputSchema, type PlanAction } from "../src/discovery/job-schemas.js";
import { actedControlNames, caseFileActions, scenarioActions, validatePlan, vocabularyGaps, type PlanVocabulary } from "../src/discovery/plan-validator.js";
import { buildPlanVocabulary } from "../src/discovery/plan-vocabulary.js";
import { ScenarioActionSchema } from "../src/discovery/registry-document.js";
import { computeTargets, TargetsDocumentSchema } from "../src/discovery/targets.js";
import type { CoverageManifest } from "../src/inventory/coverage-manifest-document.js";
import { buildCoverageManifest } from "../src/inventory/coverage-manifest.js";
import { bindingKeys, keysOf } from "../src/inventory/key-proofs.js";
import { readRunObservation } from "../src/inventory/run-observations.js";
import { checkScope, type Scope } from "../src/inventory/scope.js";
import type { InventoryControl, InventoryInteraction, SourceInventory } from "../src/inventory/source-inventory-document.js";
import { formTree, inventory, nodes, scope, scratch, writeRun, type ActionSpec, type CaptureSpec, type NodeSpec } from "./inventory-fixtures.js";

const caseName = "build-Alpha@keys";
const runId = "20261003T120000Z-0000cccc";

const skillsPage = inventory.classes.find((item) => item.name === "frmCreate")!.controls.find((item) => item.name === "cmdAdd")!.parent!;

function added(name: string, formsType: string, parent = skillsPage): InventoryControl {
  return {
    name, type: `System.Windows.Forms.${formsType}`, parent, line: 1, text: null, tag: null, contextMenu: null, dialogResult: null,
    dropDownStyle: null, formsType, nodeMenus: [],
  };
}

function bound(className: string, target: string, event: string, overrides: Partial<InventoryInteraction> = {}): InventoryInteraction {
  return {
    id: `${className}.${target}.${event}`, target, member: null, event, handlerType: "System.EventHandler", handler: `${target}_${event}`,
    handlerFile: `Chummer/${className}.cs`, handlerLine: 1, designerLine: 1, opens: [], prompts: [], effects: [], closes: false, ...overrides,
  };
}

const prompt = (text: string) => ({ id: JSON.stringify(text), text, keys: [], ambiguous: false });
const deletion = "Do you want to delete this spell?";
const binding = "Do you want to bind this focus?";

/** The examples' inventory with trees and edit boxes on the skills page and their keys, and a dialog that Escape closes. */
function withKeys(): SourceInventory {
  const app = structuredClone(inventory);
  const check = { handler: "treFoci_Check" };
  for (const item of app.classes) {
    if (item.name === "frmCreate") {
      item.controls.push(
        added("treSpells", "TreeView"), added("treFoci", "TreeView"), added("txtSearch", "TextBox"), added("txtName", "TextBox"),
        added("lstGear", "ListBox"), added("lblOne", "Label"),
      );
      item.interactions.push(
        bound("frmCreate", "treSpells", "KeyDown", { prompts: [prompt(deletion)] }), bound("frmCreate", "treSpells", "KeyUp"),
        bound("frmCreate", "treFoci", "BeforeCheck", { ...check, prompts: [prompt(binding)] }), bound("frmCreate", "treFoci", "AfterCheck", check),
        bound("frmCreate", "txtSearch", "KeyDown"), bound("frmCreate", "txtSearch", "KeyUp"), bound("frmCreate", "txtName", "KeyDown"),
        bound("frmCreate", "lstGear", "KeyDown"), bound("frmCreate", "lblOne", "KeyDown"),
      );
    }
    if (item.name === "SkillControl") {
      item.controls.push(added("treSpells", "TreeView", "(self)"));
      item.interactions.push(bound("SkillControl", "treSpells", "KeyDown"));
    }
  }
  app.classes.push({
    name: "frmNotes", namespace: "Chummer", baseType: "Form", designerFile: "Chummer/frmNotes.Designer.cs", codeFile: "Chummer/frmNotes.cs",
    instanceName: "frmNotes", controls: [added("txtNotes", "TextBox", "(self)")], hosts: [],
    interactions: [bound("frmNotes", "txtNotes", "KeyDown", { closes: true })],
  });
  return app;
}

const app = withKeys();
const keyScope: Scope = { ...scope, classes: { ...scope.classes, frmNotes: { scope: "active", reason: "notes" } } };

/** The inventory with one binding changed. */
function altered(id: string, overrides: Partial<InventoryInteraction>, of: SourceInventory = app): SourceInventory {
  const copy = structuredClone(of);
  for (const item of copy.classes) item.interactions = item.interactions.map((entry) => (entry.id === id ? { ...entry, ...overrides } : entry));
  return copy;
}

const shownControls = ["treSpells", "treFoci", "txtSearch", "txtName", "lstGear", "lblOne", "cmdAdd"];
/** Where the first extra node of `page` stands. */
const extraAt = 6 + shownControls.length;
const page = (...extra: NodeSpec[]) => formTree("Skills", null, [...shownControls.map((name): NodeSpec => [name, 4]), ...extra]);
const asking = (text: string) => page(
  ["", 0, { name: "", controlType: "ControlType.Window", className: "#32770" }],
  ["", extraAt, { name: text, controlType: "ControlType.Text", className: "Static" }],
);
const notesWindow = nodes([["frmNotes", null], ["txtNotes", 0]]);
const captured = (capture: string, tree = page()): CaptureSpec => ({ capture, outcome: "performed", tree });
const around = [captured("before"), captured("after")];
const answered = (after: CaptureSpec["tree"]) => [captured("before"), captured("after", after)];
const performed = (...actions: string[]): ActionSpec[] => actions.map((action) => ({ action, outcome: "performed" }));
const between = (action: string) => performed("capture:before", action, "capture:after");

/** The manifest of one case's run. */
function manifestOf(actions: readonly ActionSpec[], captures: readonly CaptureSpec[] = around, of: SourceInventory = app): CoverageManifest {
  const folder = writeRun(scratch(), runId, [{ case: caseName, actions, captures }]);
  return buildCoverageManifest({
    inventory: of, scope: keyScope, scopePath: keyScope.path,
    plan: [{ name: caseName, mode: "build", captures: captures.map((item) => item.capture) }], runs: [readRunObservation(folder)],
  });
}

const unrun = (of: SourceInventory = app) => buildCoverageManifest({ inventory: of, scope: keyScope, scopePath: keyScope.path, plan: [], runs: [] });

const exercised = (manifest: CoverageManifest) => manifest.interactions.filter((item) => item.status === "exercised").map((item) => item.id);
const promptsOf = (manifest: CoverageManifest, id: string) => manifest.interactions.flatMap((item) => (
  item.id === id && item.status !== "deferred" ? item.prompts.map((entry) => entry.status) : []
));

/** The actions measure when the capture before the press matched and the one after it did or did not. */
function measured(manifest: CoverageManifest, afterMatches: boolean, of: SourceInventory = app) {
  const compared = new Map<string, ComparedCapture[]>([[caseName, [
    { capture: "before", actionIndex: 0, matches: true }, { capture: "after", actionIndex: 2, matches: afterMatches },
  ]]]);
  return screenCoverage({ inventory: of, manifest, compared, goal: { exceptions: [] } }).actions;
}

const reasonOf = (counted: ReturnType<typeof measured>, id: string) => counted.outOfReach.find((entry) => entry.items.includes(id))?.reason;

test("each kind of binding has the keys that prove it, and no other binding has one", () => {
  deepStrictEqual(bindingKeys("TreeView", "KeyDown", false), ["Delete"]);
  deepStrictEqual(bindingKeys("TreeView", "BeforeCheck", false), ["Space"]);
  deepStrictEqual(bindingKeys("TreeView", "AfterCheck", false), ["Space"]);
  deepStrictEqual(bindingKeys("TextBox", "KeyDown", true), ["Escape"]);
  deepStrictEqual(bindingKeys("TextBox", "KeyDown", false), ["Up", "Down"]);
  deepStrictEqual(bindingKeys("TextBox", "KeyUp", false), ["Up"]);
  deepStrictEqual(bindingKeys("ListBox", "KeyDown", false), []);
  deepStrictEqual(bindingKeys("ToolStripTextBox", "KeyDown", false), []);

  const create = app.classes.find((item) => item.name === "frmCreate")!;
  deepStrictEqual(keysOf(create, bound("frmCreate", "treSpells", "KeyDown")), ["Delete"]);
  deepStrictEqual(keysOf(create, bound("frmCreate", "treSpells", "KeyDown", { member: "Nodes" })), []);
  deepStrictEqual(keysOf(create, bound("frmCreate", "treSpells", "KeyDown", { target: null })), []);
  deepStrictEqual(keysOf(create, bound("frmCreate", "treAbsent", "KeyDown")), []);
});

test("a key proves the bindings it is named for, and the prompt the next capture shows", () => {
  const removed = manifestOf(between("pressKey:treSpells=Delete"), answered(asking(deletion)));
  deepStrictEqual(exercised(removed), ["frmCreate.treSpells.KeyDown"]);
  deepStrictEqual(promptsOf(removed, "frmCreate.treSpells.KeyDown"), ["proved"]);

  const proofs: [string, string[]][] = [
    ["pressKey:treSpells=Delete", ["frmCreate.treSpells.KeyDown"]],
    ["pressKey:treSpells=Space", []],
    ["pressKey:treFoci=Delete", []],
    ["pressKey:txtSearch=Down", ["frmCreate.txtSearch.KeyDown"]],
    ["pressKey:txtSearch=Up", ["frmCreate.txtSearch.KeyDown", "frmCreate.txtSearch.KeyUp"]],
    ["pressKey:txtSearch=Escape", []],
    ["pressKey:txtName=Escape", []],
    ["pressKey:lstGear=Down", []],
    ["click:treSpells", []],
  ];
  for (const [action, expected] of proofs) deepStrictEqual(exercised(manifestOf(between(action))), expected, action);

  const waited = manifestOf(performed("capture:before", "wait:500", "pressKey:txtSearch=Up", "waitFor:Karma", "capture:after"));
  deepStrictEqual(exercised(waited), ["frmCreate.txtSearch.KeyDown", "frmCreate.txtSearch.KeyUp"]);
  const once = manifestOf(between("pressKey:treSpells=Delete"));
  ok(measured(once, true).coveredBy.has("frmCreate.treSpells.KeyDown"));
  ok(!measured(once, false).coveredBy.has("frmCreate.treSpells.KeyDown"), "a capture that differs shows nothing as compared");
});

test("a release and a check after the press need the next capture to show the control and no message box", () => {
  const up = "pressKey:txtSearch=Up";
  deepStrictEqual(exercised(manifestOf(between(up), answered(notesWindow))), ["frmCreate.txtSearch.KeyDown"]);
  deepStrictEqual(exercised(manifestOf(between(up), answered(asking(deletion)))), ["frmCreate.txtSearch.KeyDown"]);
  deepStrictEqual(exercised(manifestOf(performed("capture:before", up, "click:cmdAdd", "capture:after"))), ["frmCreate.txtSearch.KeyDown"]);

  const space = "pressKey:treFoci=Space";
  const asked = manifestOf(between(space), answered(asking(binding)));
  deepStrictEqual(exercised(asked), ["frmCreate.treFoci.BeforeCheck"]);
  deepStrictEqual(promptsOf(asked, "frmCreate.treFoci.BeforeCheck"), ["proved"]);
  deepStrictEqual(exercised(manifestOf(between(space))), ["frmCreate.treFoci.BeforeCheck", "frmCreate.treFoci.AfterCheck"]);
});

test("a key proves nothing when it failed, lacks the capture before it, hit one of two classes or lies under an overlay", () => {
  const action = "pressKey:treSpells=Delete";
  const failed: ActionSpec[] = [{ action: "capture:before", outcome: "performed" }, { action, outcome: "failed" }, { action: "capture:after", outcome: "performed" }];
  deepStrictEqual(exercised(manifestOf(failed)), []);
  deepStrictEqual(exercised(manifestOf(performed(action, "capture:after"), [captured("after")])), []);
  deepStrictEqual(exercised(manifestOf(performed("capture:before", "click:cmdAdd", action, "capture:after"))), ["frmCreate.cmdAdd.Click"]);
  // The page's tree and, in a skill row on the same page, another of the same name.
  const two = captured("before", page(["SkillControl", 4], ["treSpells", extraAt]));
  deepStrictEqual(exercised(manifestOf(between(action), [two, captured("after")])), []);
  for (const overlay of [
    ["", 0, { name: "A tooltip.", controlType: "ControlType.ToolTip" }],
    ["", 0, { name: "", controlType: "ControlType.Menu" }],
  ] satisfies NodeSpec[]) {
    deepStrictEqual(exercised(manifestOf(between(action), answered(page(overlay)))), []);
  }
});

test("a key makes no deferred class reachable and no unsafe binding safe", () => {
  const opening = altered("frmCreate.treSpells.KeyDown", { opens: ["frmSelectGear"] });
  const reach = checkScope(keyScope, opening, keyScope.path);
  deepStrictEqual([...reach.reachable], []);
  deepStrictEqual([...reach.unsafe], [["frmCreate.treSpells.KeyDown", "unsafe: opens frmSelectGear"]]);
  const effect = altered("frmCreate.treSpells.KeyDown", { effects: ["network"] });
  const manifest = manifestOf(between("pressKey:treSpells=Delete"), around, effect);
  deepStrictEqual(exercised(manifest), []);
  equal(reasonOf(measured(manifest, true, effect), "frmCreate.treSpells.KeyDown"), "unsafe: network");
});

test("the bindings a key proves are no longer out of reach, and every other keeps its reason", () => {
  const counted = measured(unrun(), true);
  for (const id of [
    "frmCreate.treSpells.KeyDown", "frmCreate.treFoci.BeforeCheck", "frmCreate.treFoci.AfterCheck", "frmCreate.txtSearch.KeyDown",
    "frmCreate.txtSearch.KeyUp", "frmCreate.txtName.KeyDown", "frmNotes.txtNotes.KeyDown",
  ]) {
    ok(counted.uncovered.includes(id), id);
    equal(reasonOf(counted, id), undefined, id);
  }
  equal(reasonOf(counted, "frmCreate.lstGear.KeyDown"), "a case cannot do it: KeyDown");
  equal(reasonOf(counted, "frmCreate.lblOne.KeyDown"), "a case cannot do it: KeyDown");
  equal(reasonOf(counted, "frmCreate.treSpells.KeyUp"), "a case cannot do it: KeyUp");
});

test("targets give each binding a key proves its exact action", () => {
  const document = TargetsDocumentSchema.parse(computeTargets({
    baselineThread: "wf-1", inventory: app, manifest: unrun(), provedControls: new Set(), provedInteractions: new Set(),
  }));
  const proofOf = (id: string) => document.targets.find((item) => item.id === id)!.proof;
  const note = "pressKey does press keys, whatever is said elsewhere about what a scenario cannot do.";
  equal(proofOf("frmCreate#treSpells_KeyDown"), "A capture, then a pressKey with control treSpells and item \"Delete\", then a capture, "
    + `proves the KeyDown of that tree view. A node must be selected first, one below the root nodes. ${note}`);
  equal(proofOf("frmCreate#treFoci_Check"), "A capture, then a pressKey with control treFoci and item \"Space\", then a capture, "
    + "proves the BeforeCheck of that tree view. A node must be selected first. "
    + "A capture, then a pressKey with control treFoci and item \"Space\", then a capture, proves the AfterCheck of that tree view. "
    + `A node must be selected first. No message box may show after the press, so a node whose check asks a question proves the BeforeCheck and the message only. ${note}`);
  equal(proofOf("frmCreate#txtSearch_KeyDown"), "A capture, then a pressKey with control txtSearch and item \"Up\" or \"Down\", then a capture, "
    + `proves the KeyDown of that search box. The list or tree beside the search box must have rows. ${note}`);
  equal(proofOf("frmCreate#txtSearch_KeyUp"), "A capture, then a pressKey with control txtSearch and item \"Up\", then a capture, "
    + `proves the KeyUp of that search box. The key is Up, and the list or tree beside the search box must have rows. ${note}`);
  equal(proofOf("frmNotes#txtNotes_KeyDown"), "A capture, then a pressKey with control txtNotes and item \"Escape\", then a capture, "
    + `proves the KeyDown of that edit box, which closes its window. ${note}`);
  for (const id of ["frmCreate#lstGear_KeyDown", "frmCreate#lblOne_KeyDown", "frmCreate#treSpells_KeyUp"]) {
    ok(!document.targets.some((item) => item.id === id), id);
  }
});

function act(type: PlanAction["type"], fields: Partial<PlanAction> = {}): PlanAction {
  return { type, name: null, label: null, milliseconds: null, optional: null, control: null, value: null, item: null, button: null, ...fields };
}

const press = (control: string, item: string | null) => act("pressKey", { control, item });

const opensNotes = altered("frmCreate.cmdAdd.Click", { opens: ["frmNotes"] });

function vocabularyOf(of: SourceInventory = opensNotes): PlanVocabulary {
  return {
    fixtures: [{ case: "build-Alpha", form: "frmCreate" }], labels: new Set(), classes: buildPlanVocabulary(of, unrun(of), []),
    caseActions: new Set(planActionTypes),
  };
}

const planned = (...actions: PlanAction[]) => ({ case: "build-Alpha", expect: [], actions: [...actions, act("capture", { name: "after" })] });
const validated = (of: PlanVocabulary, ...actions: PlanAction[]) => validatePlan(planned(...actions), of);

test("a plan presses a key, answers what it asks and follows the dialog Escape closes", () => {
  const vocabulary = vocabularyOf();
  deepStrictEqual(validated(vocabulary, press("treSpells", "Delete"), act("answerMessageBox", { button: "Yes" })), []);
  deepStrictEqual(validated(vocabulary, press("treFoci", "Space")), []);
  deepStrictEqual(validated(vocabulary, press("txtSearch", "Up"), press("txtSearch", "Down")), []);
  const open = act("click", { control: "cmdAdd" });
  deepStrictEqual(validated(vocabulary, open, press("txtNotes", "Escape"), open), []);
  const staying = vocabularyOf(altered("frmNotes.txtNotes.KeyDown", { closes: false }, opensNotes));
  deepStrictEqual(validated(staying, open, press("txtNotes", "Up"), open), ["action 3 (click): frmNotes has no control 'cmdAdd'"]);
  const closing = vocabularyOf(altered("frmCreate.txtName.KeyDown", { closes: true }));
  deepStrictEqual(validated(closing, press("txtName", "Escape")), ["action 1 (pressKey): txtName closes frmCreate, the case's form"]);
});

test("a plan presses a key only on a control with the binding that key proves, and never an unsafe one", () => {
  const vocabulary = vocabularyOf();
  const where = "action 1 (pressKey):";
  const refused: [PlanAction, string][] = [
    [press("treSpells", "Enter"), `${where} treSpells of frmCreate takes by pressKey only the keys Delete, Up, Down, Escape, Space, not 'Enter'`],
    [press("txtSearch", "Delete"), `${where} txtSearch of frmCreate is a TextBox, on which pressKey does not press Delete`],
    [press("treSpells", "Up"), `${where} treSpells of frmCreate is a TreeView, on which pressKey does not press Up`],
    [press("lstGear", "Down"), `${where} lstGear of frmCreate is a ListBox, which does not take pressKey`],
    [press("treSpells", "Space"), `${where} treSpells of frmCreate has no binding that pressKey with Space would prove`],
    [press("treFoci", "Delete"), `${where} treFoci of frmCreate has no binding that pressKey with Delete would prove`],
    [press("txtSearch", "Escape"), `${where} txtSearch of frmCreate has no binding that pressKey with Escape would prove`],
    [press("txtSearch", null), `${where} it needs item`],
  ];
  for (const [action, reason] of refused) deepStrictEqual(validated(vocabulary, action), [reason]);
  const unsafe = vocabularyOf(altered("frmCreate.treSpells.KeyDown", { effects: ["network"] }));
  deepStrictEqual(validated(unsafe, press("treSpells", "Delete")), [`${where} it raises the unsafe binding frmCreate.treSpells.KeyDown (unsafe: network)`]);
});

test("pressKey is an action of the case file, which a scenario states as the plan does", () => {
  // The case file's actions as generated from its schema.
  ok(caseFileActions.has("pressKey"));
  deepStrictEqual(vocabularyGaps([...caseFileActions]), []);
  const plan = planned(press("treSpells", "Delete"), press("txtSearch", "Up"));
  const stated = [
    { type: "pressKey", control: "treSpells", item: "Delete" }, { type: "pressKey", control: "txtSearch", item: "Up" }, { type: "capture", name: "after" },
  ];
  deepStrictEqual(scenarioActions(plan), stated);
  deepStrictEqual(stated.map((item) => ScenarioActionSchema.parse(item)), stated);
  ok(!ScenarioActionSchema.safeParse({ type: "pressKey", control: "treSpells", item: "Enter" }).success);
  ok(!ScenarioActionSchema.safeParse({ type: "pressKey", control: "treSpells" }).success);
  deepStrictEqual(actedControlNames(plan.actions), ["treSpells", "txtSearch"]);
  ok(JSON.stringify(jsonSchemaOf(ScenarioOutputSchema)).includes("pressKey does press a key"));
});
