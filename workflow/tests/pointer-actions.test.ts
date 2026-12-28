import { deepStrictEqual, equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { jsonSchemaOf } from "../src/agents/job-output.js";
import { screenCoverage, type ComparedCapture } from "../src/coverage/screen-coverage.js";
import { planActionTypes, ScenarioOutputSchema, type PlanAction } from "../src/discovery/job-schemas.js";
import { actedControlNames, caseFileActions, scenarioActions, validatePlan, vocabularyGaps, type PlanVocabulary } from "../src/discovery/plan-validator.js";
import { buildPlanVocabulary, type VocabularyBinding } from "../src/discovery/plan-vocabulary.js";
import { ScenarioActionSchema } from "../src/discovery/registry-document.js";
import { computeTargets, TargetsDocumentSchema } from "../src/discovery/targets.js";
import type { CoverageManifest } from "../src/inventory/coverage-manifest-document.js";
import { buildCoverageManifest } from "../src/inventory/coverage-manifest.js";
import { readRunObservation } from "../src/inventory/run-observations.js";
import { checkScope, type Scope } from "../src/inventory/scope.js";
import type { InventoryControl, InventoryInteraction, SourceInventory } from "../src/inventory/source-inventory-document.js";
import { formTree, inventory, scope, scratch, writeRun, type ActionSpec, type CaptureSpec, type NodeSpec } from "./inventory-fixtures.js";

const caseName = "build-Alpha@press";
const runId = "20261003T120000Z-0000bbbb";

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

/**
 * The examples' inventory with trees, lists, pictures and a label on the skills page and their mouse bindings, and a dialog
 * a picture opens, whose list closes it on a double click.
 */
function withPresses(): SourceInventory {
  const app = structuredClone(inventory);
  const shared = { handler: "TreeView_MouseDown" };
  for (const item of app.classes) {
    if (item.name === "frmCreate") {
      item.controls.push(
        added("treGear", "TreeView"), added("treRoles", "TreeView"), added("lstGear", "ListBox"), added("lvwGear", "ListView"),
        added("imgNotes", "PictureBox"), added("imgLink", "PictureBox"), added("lblOne", "Label"),
      );
      item.interactions.push(
        bound("frmCreate", "treGear", "DoubleClick"), bound("frmCreate", "treGear", "MouseDown", shared),
        bound("frmCreate", "treRoles", "MouseDown", shared), bound("frmCreate", "lstGear", "DoubleClick"),
        bound("frmCreate", "lstGear", "MouseDown"), bound("frmCreate", "lvwGear", "ColumnClick"),
        bound("frmCreate", "imgNotes", "Click", { opens: ["frmNotes"] }), bound("frmCreate", "imgLink", "Click"),
        bound("frmCreate", "lblOne", "Click"), bound("frmCreate", "lblOne", "DoubleClick"),
      );
    }
    if (item.name === "SkillControl") {
      item.controls.push(added("lstGear", "ListBox", "(self)"));
      item.interactions.push(bound("SkillControl", "lstGear", "DoubleClick"));
    }
    if (item.name === "frmMain") item.interactions.push(bound("frmMain", "mnuFile", "DoubleClick"));
    if (item.name === "frmSelectGear") {
      item.controls.push(added("lstArmor", "ListBox", "(self)"));
      item.interactions.push(bound("frmSelectGear", "lstArmor", "DoubleClick"));
    }
  }
  app.classes.push({
    name: "frmNotes", namespace: "Chummer", baseType: "Form", designerFile: "Chummer/frmNotes.Designer.cs", codeFile: "Chummer/frmNotes.cs",
    instanceName: "frmNotes", controls: [added("lstNotes", "ListBox", "(self)")], hosts: [],
    interactions: [bound("frmNotes", "lstNotes", "DoubleClick", { closes: true })],
  });
  return app;
}

const app = withPresses();
const pressScope: Scope = { ...scope, classes: { ...scope.classes, frmNotes: { scope: "active", reason: "notes" } } };

/** The inventory with one binding changed. */
function altered(id: string, overrides: Partial<InventoryInteraction>): SourceInventory {
  const copy = structuredClone(app);
  for (const item of copy.classes) item.interactions = item.interactions.map((entry) => (entry.id === id ? { ...entry, ...overrides } : entry));
  return copy;
}

const shownControls = ["treGear", "treRoles", "lstGear", "lvwGear", "imgNotes", "imgLink", "lblOne", "cmdAdd"];
const page = (...extra: NodeSpec[]) => formTree("Skills", null, [...shownControls.map((name): NodeSpec => [name, 4]), ...extra]);
const captured = (capture: string, tree = page()): CaptureSpec => ({ capture, outcome: "performed", tree });
const around = [captured("before"), captured("after")];
const performed = (...actions: string[]): ActionSpec[] => actions.map((action) => ({ action, outcome: "performed" }));
const between = (action: string) => performed("capture:before", action, "capture:after");

/** The manifest of one case's run. */
function manifestOf(actions: readonly ActionSpec[], captures: readonly CaptureSpec[] = around, of: SourceInventory = app): CoverageManifest {
  const folder = writeRun(scratch(), runId, [{ case: caseName, actions, captures }]);
  return buildCoverageManifest({
    inventory: of, scope: pressScope, scopePath: pressScope.path,
    plan: [{ name: caseName, mode: "build", captures: captures.map((item) => item.capture) }], runs: [readRunObservation(folder)],
  });
}

const unrun = (of: SourceInventory = app) => buildCoverageManifest({ inventory: of, scope: pressScope, scopePath: pressScope.path, plan: [], runs: [] });

const exercised = (manifest: CoverageManifest) => manifest.interactions.filter((item) => item.status === "exercised").map((item) => item.id);

/** The actions measure when the capture before the press matched and the one after it did or did not. */
function measured(manifest: CoverageManifest, afterMatches: boolean, of: SourceInventory = app) {
  const compared = new Map<string, ComparedCapture[]>([[caseName, [
    { capture: "before", actionIndex: 0, matches: true }, { capture: "after", actionIndex: 2, matches: afterMatches },
  ]]]);
  return screenCoverage({ inventory: of, manifest, compared, goal: { exceptions: [] } }).actions;
}

const reasonOf = (counted: ReturnType<typeof measured>, id: string) => counted.outOfReach.find((entry) => entry.items.includes(id))?.reason;

test("a doubleClick proves a DoubleClick and nothing else, a pointerClick a tree node's MouseDown or a picture's Click", () => {
  const proofs: [string, string[]][] = [
    ["doubleClick:treGear=Commlink", ["frmCreate.treGear.DoubleClick"]],
    ["doubleClick:lstGear=Commlink", ["frmCreate.lstGear.DoubleClick"]],
    ["pointerClick:treGear=Commlink = 2", ["frmCreate.treGear.MouseDown"]],
    ["pointerClick:imgNotes", ["frmCreate.imgNotes.Click"]],
    ["pointerClick:imgLink", []],
    ["pointerClick:lblOne", []],
    ["doubleClick:lblOne=Commlink", []],
    ["pointerClick:lstGear=Commlink", []],
    ["selectItem:treGear=Commlink", []],
  ];
  for (const [action, expected] of proofs) deepStrictEqual(exercised(manifestOf(between(action))), expected, action);

  const manifest = manifestOf(performed("capture:before", "wait:500", "doubleClick:lstGear=Commlink", "waitFor:Karma", "capture:after"));
  deepStrictEqual(exercised(manifest), ["frmCreate.lstGear.DoubleClick"]);
  const once = manifestOf(between("doubleClick:lstGear=Commlink"));
  ok(measured(once, true).coveredBy.has("frmCreate.lstGear.DoubleClick"));
  ok(!measured(once, false).coveredBy.has("frmCreate.lstGear.DoubleClick"), "a capture that differs shows nothing as compared");
});

test("a press proves nothing when it failed, lacks the capture before it, hit one of two classes or lies under an overlay", () => {
  const action = "doubleClick:lstGear=Commlink";
  const failed: ActionSpec[] = [{ action: "capture:before", outcome: "performed" }, { action, outcome: "failed" }, { action: "capture:after", outcome: "performed" }];
  deepStrictEqual(exercised(manifestOf(failed)), []);
  deepStrictEqual(exercised(manifestOf(performed(action, "capture:after"), [captured("after")])), []);
  deepStrictEqual(exercised(manifestOf(performed("capture:before", "click:cmdAdd", action, "capture:after"))), ["frmCreate.cmdAdd.Click"]);
  // The page's list and, in a skill row on the same page, another of the same name.
  const row = 6 + shownControls.length;
  const two = captured("before", page(["SkillControl", 4], ["lstGear", row]));
  deepStrictEqual(exercised(manifestOf(between(action), [two, captured("after")])), []);
  for (const overlay of [
    ["", 0, { name: "A tooltip.", controlType: "ControlType.ToolTip" }],
    ["", 0, { name: "", controlType: "ControlType.Menu" }],
  ] satisfies NodeSpec[]) {
    deepStrictEqual(exercised(manifestOf(between(action), [captured("before"), captured("after", page(overlay))])), []);
  }
});

test("a press makes no deferred class reachable and no unsafe binding safe", () => {
  for (const id of ["frmCreate.lstGear.DoubleClick", "frmCreate.treGear.MouseDown", "frmCreate.imgNotes.Click"]) {
    const opening = altered(id, { opens: ["frmSelectGear"] });
    const reach = checkScope(pressScope, opening, pressScope.path);
    deepStrictEqual([...reach.reachable], [], id);
    deepStrictEqual([...reach.unsafe], [[id, "unsafe: opens frmSelectGear"]], id);
  }
  const effect = altered("frmCreate.lstGear.DoubleClick", { effects: ["network"] });
  const manifest = manifestOf(between("doubleClick:lstGear=Commlink"), around, effect);
  deepStrictEqual(exercised(manifest), []);
  equal(reasonOf(measured(manifest, true, effect), "frmCreate.lstGear.DoubleClick"), "unsafe: network");
});

test("the bindings a press proves are no longer out of reach, and every other keeps its reason", () => {
  const counted = measured(unrun(), true);
  for (const id of ["treGear.DoubleClick", "treGear.MouseDown", "treRoles.MouseDown", "lstGear.DoubleClick", "imgNotes.Click"]) {
    ok(counted.uncovered.includes(`frmCreate.${id}`), id);
    equal(reasonOf(counted, `frmCreate.${id}`), undefined, id);
  }
  const kept: [string, string][] = [
    ["frmCreate.imgLink.Click", "a case cannot do it: Click"],
    ["frmCreate.lblOne.Click", "a case cannot do it: Click"],
    ["frmCreate.lblOne.DoubleClick", "a case cannot do it: DoubleClick"],
    ["frmMain.mnuFile.DoubleClick", "a case cannot do it: DoubleClick"],
    ["frmCreate.lstGear.MouseDown", "a case cannot do it: MouseDown"],
    ["frmCreate.lvwGear.ColumnClick", "a case cannot do it: ColumnClick"],
    ["frmSelectGear.lstArmor.DoubleClick", "opened by a button"],
  ];
  for (const [id, reason] of kept) equal(reasonOf(counted, id), reason, id);
});

test("targets give each binding a press proves its exact action", () => {
  const document = TargetsDocumentSchema.parse(computeTargets({
    baselineThread: "wf-1", inventory: app, manifest: unrun(), provedControls: new Set(), provedInteractions: new Set(),
  }));
  const target = (id: string) => document.targets.find((item) => item.id === id)!;
  const note = "pointerClick and doubleClick do use the mouse, whatever is said elsewhere about what a scenario cannot do.";
  const tree = target("frmCreate#TreeView_MouseDown");
  deepStrictEqual(tree.interactions, ["frmCreate.treGear.MouseDown", "frmCreate.treRoles.MouseDown"]);
  equal(tree.proof, "A capture, then a pointerClick with control treGear or treRoles and the text of one of its nodes as item, then a capture, "
    + `proves the MouseDown of that tree view. The node must exist and must not be selected yet. ${note}`);
  equal(target("frmCreate#lstGear_DoubleClick").proof, "A capture, then a doubleClick with control lstGear and the text of one of its rows as item, "
    + `then a capture, proves the DoubleClick of that control. The row must exist. ${note}`);
  equal(target("frmCreate#imgNotes_Click").proof, `A capture, then a pointerClick with control imgNotes and item null, then a capture, proves the Click of that picture. ${note}`);
  equal(document.outOfReach.total, 6);
});

function act(type: PlanAction["type"], fields: Partial<PlanAction> = {}): PlanAction {
  return { type, name: null, label: null, milliseconds: null, optional: null, control: null, value: null, item: null, button: null, ...fields };
}

function vocabularyOf(of: SourceInventory = app): PlanVocabulary {
  return {
    fixtures: [{ case: "build-Alpha", form: "frmCreate" }], labels: new Set(), classes: buildPlanVocabulary(of, unrun(of), []),
    caseActions: new Set(planActionTypes),
  };
}

const planned = (...actions: PlanAction[]) => ({ case: "build-Alpha", expect: [], actions: [...actions, act("capture", { name: "after" })] });
const validated = (of: PlanVocabulary, ...actions: PlanAction[]) => validatePlan(planned(...actions), of);

test("a plan follows the dialog a press opens and the one a double click closes", () => {
  const notes = [act("pointerClick", { control: "imgNotes" }), act("doubleClick", { control: "lstNotes", item: "First" })];
  deepStrictEqual(validated(vocabularyOf(), ...notes, act("click", { control: "cmdAdd" })), []);
  const staying = vocabularyOf(altered("frmNotes.lstNotes.DoubleClick", { closes: false }));
  deepStrictEqual(validated(staying, ...notes, act("click", { control: "cmdAdd" })), ["action 3 (click): frmNotes has no control 'cmdAdd'"]);
  const closing = vocabularyOf(altered("frmCreate.treGear.DoubleClick", { closes: true }));
  deepStrictEqual(validated(closing, act("doubleClick", { control: "treGear", item: "Commlink" })), [
    "action 1 (doubleClick): treGear closes frmCreate, the case's form",
  ]);
});

test("a plan presses only a control with the binding the press proves, with an item where one is needed", () => {
  const vocabulary = vocabularyOf();
  const refused: [PlanAction, string][] = [
    [act("pointerClick", { control: "lstGear", item: "x" }), "action 1 (pointerClick): lstGear of frmCreate is a ListBox, which does not take pointerClick"],
    [act("doubleClick", { control: "imgNotes", item: "x" }), "action 1 (doubleClick): imgNotes of frmCreate is a PictureBox, which does not take doubleClick"],
    [act("pointerClick", { control: "treGear" }), "action 1 (pointerClick): treGear of frmCreate is a TreeView, on which pointerClick needs the text of a node as item"],
    [act("pointerClick", { control: "imgNotes", item: "x" }), "action 1 (pointerClick): imgNotes of frmCreate is a PictureBox, on which pointerClick takes no item"],
    [act("pointerClick", { control: "imgLink" }), "action 1 (pointerClick): imgLink of frmCreate has no Click binding that opens a window, which pointerClick would prove"],
    [act("doubleClick", { control: "treRoles", item: "x" }), "action 1 (doubleClick): treRoles of frmCreate has no DoubleClick binding, which doubleClick would prove"],
    [act("doubleClick", { control: "lstGear" }), "action 1 (doubleClick): it needs item"],
  ];
  for (const [action, reason] of refused) deepStrictEqual(validated(vocabulary, action), [reason]);
});

test("a press is refused when any binding it can raise is unsafe", () => {
  const vocabulary = vocabularyOf();
  const tree = (event: string, unsafe: string | null): VocabularyBinding =>
    ({ id: `frmCreate.treGear.${event}${unsafe === null ? "" : ".unsafe"}`, control: "treGear", event, opens: [], prompts: false, closes: false, unsafe });
  const also = (event: string): PlanVocabulary => ({
    ...vocabulary,
    classes: vocabulary.classes.map((item) => (item.name === "frmCreate"
      ? { ...item, bindings: [tree("MouseDown", null), tree("DoubleClick", null), tree(event, "unsafe: network")] } : item)),
  });
  const forbidden = (type: string, event: string) => [`action 1 (${type}): it raises the unsafe binding frmCreate.treGear.${event}.unsafe (unsafe: network)`];
  const single = act("pointerClick", { control: "treGear", item: "x" });
  const double = act("doubleClick", { control: "treGear", item: "x" });
  for (const event of ["MouseDown", "MouseUp", "Click", "MouseClick", "NodeMouseClick", "AfterSelect", "BeforeExpand", "ItemDrag"]) {
    deepStrictEqual(validated(also(event), single), forbidden("pointerClick", event), event);
    deepStrictEqual(validated(also(event), double), forbidden("doubleClick", event), event);
  }
  for (const event of ["DoubleClick", "MouseDoubleClick", "NodeMouseDoubleClick"]) {
    deepStrictEqual(validated(also(event), single), [], `${event}: a single press does not double click`);
    deepStrictEqual(validated(also(event), double), forbidden("doubleClick", event), event);
  }
});

test("both are actions of the case file, which a scenario states as the plan does", () => {
  // The case file's actions as generated from its schema.
  ok(caseFileActions.has("pointerClick"));
  ok(caseFileActions.has("doubleClick"));
  deepStrictEqual(vocabularyGaps([...caseFileActions]), []);
  const plan = planned(
    act("pointerClick", { control: "treGear", item: "a=b" }), act("pointerClick", { control: "imgNotes" }), act("doubleClick", { control: "lstNotes", item: "First" }),
  );
  const stated = [
    { type: "pointerClick", control: "treGear", item: "a=b" }, { type: "pointerClick", control: "imgNotes" },
    { type: "doubleClick", control: "lstNotes", item: "First" }, { type: "capture", name: "after" },
  ];
  deepStrictEqual(scenarioActions(plan), stated);
  deepStrictEqual(stated.map((item) => ScenarioActionSchema.parse(item)), stated);
  ok(!ScenarioActionSchema.safeParse({ type: "doubleClick", control: "lstNotes" }).success);
  deepStrictEqual(actedControlNames(plan.actions), ["treGear", "imgNotes", "lstNotes"]);
  ok(JSON.stringify(jsonSchemaOf(ScenarioOutputSchema)).includes("do press the mouse button"));
});
