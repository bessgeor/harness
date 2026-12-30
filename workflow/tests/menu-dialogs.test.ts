import { deepStrictEqual, equal, ok } from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { jsonSchemaOf } from "../src/agents/job-output.js";
import { screenCoverage, type ComparedCapture } from "../src/coverage/screen-coverage.js";
import { planActionTypes, ScenarioOutputSchema, type PlanAction } from "../src/discovery/job-schemas.js";
import { caseFileActions, scenarioActions, validatePlan, vocabularyGaps, type PlanVocabulary } from "../src/discovery/plan-validator.js";
import { buildPlanVocabulary, PlanVocabularyDocumentSchema, type VocabularyClass } from "../src/discovery/plan-vocabulary.js";
import { ScenarioActionSchema } from "../src/discovery/registry-document.js";
import { computeTargets, TargetsDocumentSchema, type Target } from "../src/discovery/targets.js";
import type { CoverageManifest } from "../src/inventory/coverage-manifest-document.js";
import { buildCoverageManifest } from "../src/inventory/coverage-manifest.js";
import { withMenuDialogs } from "../src/inventory/dialog-reach.js";
import { readRunObservation } from "../src/inventory/run-observations.js";
import { checkScope, type Scope } from "../src/inventory/scope.js";
import type { InventoryClass, InventoryControl, InventoryInteraction, SourceInventory } from "../src/inventory/source-inventory-document.js";
import { buildSourceInventory } from "../src/inventory/source-inventory.js";
import { formTree, inventory, nodes, scope, scratch, writeRun, type ActionSpec, type CaptureSpec } from "./inventory-fixtures.js";

const caseName = "build-Alpha@dialogs";
const runId = "20261230T120000Z-0000dddd";

function added(name: string, formsType: string, fields: Partial<InventoryControl> = {}): InventoryControl {
  return {
    name, type: `System.Windows.Forms.${formsType}`, parent: null, line: 1, text: null, tag: null, contextMenu: null, dialogResult: null,
    dropDownStyle: null, formsType, nodeMenus: [], ...fields,
  };
}

function bound(owner: string, target: string | null, event: string, fields: Partial<InventoryInteraction> = {}): InventoryInteraction {
  return {
    id: `${owner}.${target ?? "(self)"}.${event}`, target, member: null, event, handlerType: "System.EventHandler", handler: `${target ?? owner}_${event}`,
    handlerFile: `Chummer/${owner}.cs`, handlerLine: 90, designerLine: 90, opens: [], prompts: [], effects: [], closes: false, ...fields,
  };
}

const classOf = (app: SourceInventory, name: string) => app.classes.find((entry) => entry.name === name)!;
const bindingOf = (app: SourceInventory, id: string) => app.classes.flatMap((entry) => entry.interactions).find((entry) => entry.id === id)!;

/** A made-up dialog with a button that writes, and two tab pages. */
function palette(): InventoryClass {
  return {
    name: "frmPalette", namespace: "Chummer", baseType: "Form", designerFile: "Chummer/frmPalette.Designer.cs", codeFile: "Chummer/frmPalette.cs",
    instanceName: "frmPalette", hosts: [],
    controls: [
      added("cmdStore", "Button", { parent: "(self)" }),
      added("tabShades", "TabControl", { parent: "(self)" }),
      added("tabColors", "TabPage", { parent: "tabShades", text: "Colors" }),
      added("tabSizes", "TabPage", { parent: "tabShades", text: "Sizes" }),
    ],
    interactions: [bound("frmPalette", "cmdStore", "Click"), bound("frmPalette", null, "Load")],
  };
}

/**
 * The examples' inventory with a Palette item in the main window's File menu, which opens the dialog, and a strip of the
 * form's own, without which a path on the main window's strip cannot be told.
 */
function menuApp(change: (app: SourceInventory) => void = () => {}): SourceInventory {
  const app = structuredClone(inventory);
  const main = classOf(app, "frmMain");
  main.controls.find((entry) => entry.name === "mnuFile")!.dropDown = true;
  main.controls.push(added("mnuPalette", "ToolStripMenuItem", { parent: "mnuFile", text: "&Palette" }));
  main.interactions.push(bound("frmMain", "mnuPalette", "Click", { opens: ["frmPalette"] }));
  classOf(app, "frmCreate").controls.push(added("mnuSheetMenu", "MenuStrip", { parent: "(self)" }));
  app.classes.push(palette());
  app.writes = { "frmPalette.cmdStore.Click": ["registry"], "frmCreate.cmdAdd.Click": ["registry"] };
  change(app);
  return app;
}

const scoped = (reason = "The palette, from the File menu; no case opens it."): Scope => ({
  ...scope, classes: { ...scope.classes, frmPalette: { scope: "deferred", reason } }, deferredEvents: { MdiChildActivate: "lifecycle" },
});

const app = menuApp();

const unrunOf = (of: SourceInventory) => buildCoverageManifest({ inventory: of, scope: scoped(), scopePath: scope.path, plan: [], runs: [] });
const unrun = unrunOf(app);

const reasonOf = (manifest: CoverageManifest, id: string) => {
  const found = manifest.interactions.find((entry) => entry.id === id)!;
  return found.status === "deferred" ? found.reason : null;
};

test("a dialog that only a menu item opens is reachable with that item as its entry", () => {
  const declared = unrun.classes.find((entry) => entry.name === "frmPalette")!;
  equal(declared.scope, "reachable");
  deepStrictEqual(declared.entries, ["frmMain.mnuPalette.Click"]);
  equal(reasonOf(unrun, "frmMain.mnuPalette.Click"), null);
  equal(reasonOf(unrun, "frmPalette.cmdStore.Click"), "unsafe: writes the registry");
  equal(reasonOf(unrun, "frmCreate.cmdAdd.Click"), null, "the same write in a class that was active stays as it was");
  equal(checkScope(scoped(), app, scope.path).reachable.has("frmPalette"), false, "the scope's own check does not follow menu paths");
});

test("a dialog stays deferred unless everything about opening it is known to be harmless", () => {
  const opener = "frmMain.mnuPalette.Click";
  const load = "frmPalette.(self).Load";
  const closed = "unsafe: opens frmPalette";
  const cases: [string, SourceInventory, Scope, string][] = [
    ["a reason that says something else", app, scoped("It prints the sheet."), closed],
    ["a Load with an effect", menuApp((of) => { bindingOf(of, load).effects = ["HttpWebRequest"]; }), scoped(), closed],
    ["a Load that writes", menuApp((of) => { of.writes![load] = ["files"]; }), scoped(), closed],
    ["an opener with an effect", menuApp((of) => { bindingOf(of, opener).effects = ["HttpWebRequest"]; }), scoped(), "unsafe: HttpWebRequest"],
    ["an opener that writes", menuApp((of) => { of.writes![opener] = ["files"]; }), scoped(), closed],
    ["an opener of a closed dialog too", menuApp((of) => { bindingOf(of, opener).opens = ["frmPalette", "frmSelectGear"]; }), scoped(),
      "unsafe: opens frmPalette, frmSelectGear"],
    ["an item whose text the code writes", menuApp((of) => { classOf(of, "frmMain").controls.find((entry) => entry.name === "mnuPalette")!.codeText = true; }),
      scoped(), closed],
    ["an inventory that does not say what is written", menuApp((of) => { delete of.writes; }), scoped(), closed],
  ];
  for (const [what, of, declared, reason] of cases) {
    const reach = withMenuDialogs(checkScope(declared, of, scope.path), of, declared);
    equal(reach.reachable.has("frmPalette"), false, what);
    equal(reach.unsafe.get(opener), reason, what);
  }
});

test("a binding that was unsafe and writes stays unsafe when its dialog opens", () => {
  const of = menuApp((changed) => {
    classOf(changed, "frmCreate").interactions.push(bound("frmCreate", "cmdAdd", "KeyDown", { opens: ["frmPalette"] }));
    changed.writes!["frmCreate.cmdAdd.KeyDown"] = ["files", "registry"];
  });
  equal(checkScope(scoped(), of, scope.path).unsafe.get("frmCreate.cmdAdd.KeyDown"), "unsafe: opens frmPalette");
  equal(reasonOf(unrunOf(of), "frmCreate.cmdAdd.KeyDown"), "unsafe: writes the registry, writes files");
});

/** A designer file of buttons, each with a `Click` handler named after it. */
function designer(name: string, buttons: readonly string[]): string {
  return [
    "namespace Chummer", "{", `    partial class ${name}`, "    {", "        private void InitializeComponent()", "        {",
    ...buttons.map((button) => `            this.${button}.Click += new System.EventHandler(this.${button}_Click);`),
    "        }", "",
    ...buttons.map((button) => `        private System.Windows.Forms.Button ${button};`),
    "    }", "}", "",
  ].join("\n");
}

test("the inventory records what a handler writes to the registry and to files, and nothing it only reads or cannot tell", () => {
  const sources: Readonly<Record<string, string>> = {
    "Chummer/frmLedger.Designer.cs": designer("frmLedger", ["cmdRemember", "cmdExport", "cmdRead", "cmdShared"]),
    "Chummer/frmLedger.cs": `namespace Chummer
{
    public partial class frmLedger : Form
    {
        private void cmdRemember_Click(object sender, EventArgs e) { Remember(); }

        private void Remember()
        {
            RegistryKey objKey = Registry.CurrentUser.CreateSubKey("Sample");
            objKey.SetValue("shade", "dark");
        }

        private void cmdExport_Click(object sender, EventArgs e) { new LedgerSheet().Spill(); }

        private void cmdRead_Click(object sender, EventArgs e)
        {
            // objKey.SetValue and File.WriteAllText would write here.
            RegistryKey objKey = Registry.CurrentUser.OpenSubKey("Sample");
            string strShade = objKey.GetValue("shade") + "FileMode.Create File.Delete";
        }

        private void cmdShared_Click(object sender, EventArgs e) { objStore.Persist(); }
    }
}
`,
    "Chummer/LedgerSheet.cs": `namespace Chummer
{
    public class LedgerSheet
    {
        public void Spill() { FileStream objStream = new FileStream("sheet.txt", FileMode.Create); }
    }
}
`,
    "Chummer/Stores.cs": `namespace Chummer
{
    public class FirstStore { public void Persist() { File.Delete("first.txt"); } }
    public class SecondStore { public void Persist() { } }
}
`,
  };
  const root = scratch();
  for (const [path, text] of Object.entries(sources)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  const built = buildSourceInventory(root, Object.keys(sources));
  deepStrictEqual(built.writes, { "frmLedger.cmdExport.Click": ["files"], "frmLedger.cmdRemember.Click": ["registry"] });
  deepStrictEqual(classOf(built, "frmLedger").interactions.flatMap((entry) => entry.effects), []);
});

const page = () => formTree("Skills", null, [["menuStrip", 0]]);
const shownDialog = () => nodes([
  ["frmPalette", null, { controlType: "ControlType.Window" }],
  ["cmdStore", 0],
]);
const captured = (capture: string, tree = page()): CaptureSpec => ({ capture, outcome: "performed", tree });
const performed = (...actions: string[]): ActionSpec[] => actions.map((action) => ({ action, outcome: "performed" }));

function manifestOf(actions: readonly ActionSpec[], captures: readonly CaptureSpec[]): CoverageManifest {
  const folder = writeRun(scratch(), runId, [{ case: caseName, actions, captures }]);
  return buildCoverageManifest({
    inventory: app, scope: scoped(), scopePath: scope.path, plan: [{ name: caseName, mode: "build", captures: captures.map((entry) => entry.capture) }],
    runs: [readRunObservation(folder)],
  });
}

test("a matching capture of the opened dialog counts its controls, its loading and the item's click", () => {
  const manifest = manifestOf(
    performed("capture:before", "invokeMenu:menuStrip=File > Palette", "capture:after", "closeDialog", "capture:closed"),
    [captured("before"), captured("after", shownDialog()), captured("closed")],
  );
  const counted = (matches: boolean) => screenCoverage({
    inventory: app, manifest, goal: { exceptions: [] },
    compared: new Map<string, ComparedCapture[]>([[caseName, [
      { capture: "before", actionIndex: 0, matches: true }, { capture: "after", actionIndex: 2, matches }, { capture: "closed", actionIndex: 4, matches: true },
    ]]]),
  });
  ok(counted(true).controls.coveredBy.has("frmPalette.cmdStore"));
  ok(counted(true).actions.coveredBy.has("frmMain.mnuPalette.Click"));
  ok(counted(true).actions.coveredBy.has("frmPalette.(self).Load"));
  ok(counted(false).controls.uncovered.includes("frmPalette.cmdStore"));
  ok(counted(false).actions.uncovered.includes("frmMain.mnuPalette.Click"));
  ok(counted(false).actions.uncovered.includes("frmPalette.(self).Load"));
});

test("closing a dialog proves nothing, and no tab proof spans it", () => {
  const exercised = (manifest: CoverageManifest) => manifest.interactions.filter((entry) => entry.status === "exercised").map((entry) => entry.id);
  deepStrictEqual(exercised(manifestOf(performed("capture:before", "closeDialog", "capture:after"), [captured("before", shownDialog()), captured("after")])), []);
  const captures = [captured("from"), captured("to", formTree("Street Gear", "Armor"))];
  ok(exercised(manifestOf(performed("capture:from", "selectTab:Street Gear", "capture:to"), captures)).includes("frmCreate.tabAllPages.SelectedIndexChanged"));
  deepStrictEqual(exercised(manifestOf(performed("capture:from", "selectTab:Street Gear", "closeDialog", "capture:to"), captures)), []);
});

function act(type: PlanAction["type"], fields: Partial<PlanAction> = {}): PlanAction {
  return { type, name: null, label: null, milliseconds: null, optional: null, control: null, value: null, item: null, button: null, ...fields };
}
const planOf = (...actions: PlanAction[]) => ({ case: "build-Alpha", expect: [], actions: [...actions, act("capture", { name: "after" })] });
const open = act("invokeMenu", { control: "menuStrip", item: "File > Palette" });
const close = act("closeDialog");

const vocabularyOf = (classes: readonly VocabularyClass[]): PlanVocabulary =>
  ({ fixtures: [{ case: "build-Alpha", form: "frmCreate" }], labels: new Set(), classes, caseActions: new Set(planActionTypes) });
const classes = buildPlanVocabulary(app, unrun, []);

test("the vocabulary holds the dialog, its tab texts and its opener as safe", () => {
  const dialog = classes.find((entry) => entry.name === "frmPalette")!;
  equal(dialog.scope, "reachable");
  deepStrictEqual(dialog.tabTexts, ["Colors", "Sizes"]);
  equal(dialog.closeUnsafe, undefined);
  const bar = classes.find((entry) => entry.name === "frmCreate")!.menuBar!;
  equal(bar.bindings.find((entry) => entry.id === "frmMain.mnuPalette.Click")?.unsafe, null);
  deepStrictEqual(PlanVocabularyDocumentSchema.parse(JSON.parse(JSON.stringify(classes))), classes);
});

test("a plan opens the dialog, leaves it and goes on in the form", () => {
  const vocabulary = vocabularyOf(classes);
  deepStrictEqual(validatePlan(planOf(open, act("selectTab", { name: "Colors" }), act("capture", { name: "colors" }), close, act("click", { control: "cmdAdd" })), vocabulary), []);
  deepStrictEqual(validatePlan(planOf(close), vocabulary), ["action 1 (closeDialog): the plan acts in the case's form, which closeDialog does not close"]);
  deepStrictEqual(validatePlan(planOf(open, act("closeDialog", { control: "cmdStore" })), vocabulary), ["action 2 (closeDialog): it takes no control"]);
  deepStrictEqual(validatePlan(planOf(open, act("click", { control: "cmdStore" })), vocabulary),
    ["action 2 (click): it raises the unsafe binding frmPalette.cmdStore.Click (unsafe: writes the registry)"]);
});

test("a plan does not close a dialog whose closing writes", () => {
  const of = menuApp((changed) => {
    bindingOf(changed, "frmCreate.cmdAdd.Click").opens = ["frmSelectGear"];
    classOf(changed, "frmSelectGear").interactions.push(bound("frmSelectGear", null, "FormClosing"));
    changed.writes!["frmSelectGear.(self).FormClosing"] = ["files"];
  });
  const offered = buildPlanVocabulary(of, unrunOf(of), []);
  equal(offered.find((entry) => entry.name === "frmSelectGear")?.closeUnsafe, "frmSelectGear.(self).FormClosing (unsafe: writes files)");
  deepStrictEqual(validatePlan(planOf(act("click", { control: "cmdAdd" }), close), vocabularyOf(offered)),
    ["action 2 (closeDialog): closing the dialog raises the unsafe binding frmSelectGear.(self).FormClosing (unsafe: writes files)"]);
});

test("registry, schema and answer agree on closeDialog", () => {
  deepStrictEqual(vocabularyGaps([...caseFileActions]), []);
  const actions = scenarioActions(planOf(open, close));
  deepStrictEqual(actions[1], { type: "closeDialog" });
  for (const action of actions) deepStrictEqual(ScenarioActionSchema.parse(action), action);
  ok(JSON.stringify(jsonSchemaOf(ScenarioOutputSchema)).includes("closeDialog takes no field"));
});

const targetsOf = (of: SourceInventory): Target[] => TargetsDocumentSchema.parse(computeTargets({
  baselineThread: "wf-1", inventory: of, manifest: unrunOf(of), provedControls: new Set(), provedInteractions: new Set(),
})).targets;

test("the targets of the dialog say how to open and leave it, and no other target changes", () => {
  const targets = targetsOf(app);
  const own = targets.filter((entry) => entry.class === "frmPalette");
  ok(own.length > 0);
  for (const target of own) {
    ok(target.proof?.includes('an invokeMenu with control menuStrip and item "File > Palette", and closeDialog leaves it'), target.id);
  }
  const others = (all: readonly Target[]) => all.filter((entry) => entry.class !== "frmPalette" && !entry.interactions.includes("frmMain.mnuPalette.Click"));
  deepStrictEqual(others(targets), others(targetsOf(menuApp((of) => { delete of.writes; }))));

  const fromForm = targetsOf(menuApp((of) => {
    const form = classOf(of, "frmCreate");
    form.controls.push(
      added("mnuExtras", "ToolStripMenuItem", { parent: "mnuSheetMenu", text: "&Extras", dropDown: true, mergeAction: "Insert" }),
      added("mnuShades", "ToolStripMenuItem", { parent: "mnuExtras", text: "&Shades" }),
    );
    form.interactions.push(bound("frmCreate", "mnuShades", "Click", { opens: ["frmPalette"] }));
  }));
  ok(fromForm.find((entry) => entry.id === "frmPalette/-")?.proof?.includes('item "Extras > Shades" in a case that works on frmCreate'));
});
