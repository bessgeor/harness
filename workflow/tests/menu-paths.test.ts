import { deepStrictEqual, equal, ok } from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { jsonSchemaOf } from "../src/agents/job-output.js";
import { screenCoverage, type ComparedCapture } from "../src/coverage/screen-coverage.js";
import { planActionTypes, ScenarioOutputSchema, type PlanAction } from "../src/discovery/job-schemas.js";
import { actedControlNames, caseFileActions, scenarioActions, validatePlan, vocabularyGaps, type PlanVocabulary } from "../src/discovery/plan-validator.js";
import { buildPlanVocabulary, PlanVocabularyDocumentSchema, type VocabularyClass } from "../src/discovery/plan-vocabulary.js";
import { ScenarioActionSchema } from "../src/discovery/registry-document.js";
import { computeTargets, TargetsDocumentSchema } from "../src/discovery/targets.js";
import type { CoverageManifest } from "../src/inventory/coverage-manifest-document.js";
import { buildCoverageManifest } from "../src/inventory/coverage-manifest.js";
import { parseDesigner } from "../src/inventory/designer-parser.js";
import { languageFile } from "../src/inventory/language-strings.js";
import { menuPathProofs, resolveMenuPath } from "../src/inventory/menu-paths.js";
import { analyzeReach } from "../src/inventory/reach.js";
import { readRunObservation } from "../src/inventory/run-observations.js";
import { buildSourceInventory } from "../src/inventory/source-inventory.js";
import type { InventoryControl, SourceInventory } from "../src/inventory/source-inventory-document.js";
import { formTree, inventory, nodes, scope, scratch, writeRun, type ActionSpec, type CaptureSpec, type NodeSpec } from "./inventory-fixtures.js";

const caseName = "build-Alpha@paths";
const runId = "20261228T120000Z-0000cccc";

function added(name: string, formsType: string, fields: Partial<InventoryControl> = {}): InventoryControl {
  return {
    name, type: `System.Windows.Forms.${formsType}`, parent: null, line: 1, text: null, tag: null, contextMenu: null, dialogResult: null,
    dropDownStyle: null, formsType, nodeMenus: [], ...fields,
  };
}

const item = (name: string, parent: string, text: string, fields: Partial<InventoryControl> = {}) =>
  added(name, "ToolStripMenuItem", { parent, text, ...fields });

/**
 * The examples' inventory with menus: the main window's strip with a File menu whose recent files the code writes, and a
 * Tools menu; the form's hidden strip, merged into it; and a button whose context menu has a submenu.
 */
function withPaths(): SourceInventory {
  const app = structuredClone(inventory);
  const main = app.classes.find((entry) => entry.name === "frmMain")!;
  const create = app.classes.find((entry) => entry.name === "frmCreate")!;
  main.controls.find((entry) => entry.name === "mnuFile")!.dropDown = true;
  main.controls.push(
    item("mnuRecent", "mnuFile", "[MRU0]", { codeText: true }),
    item("mnuTools", "menuStrip", "&Tools", { dropDown: true }),
    item("mnuRoller", "mnuTools", "Dice &Roller"),
  );
  create.controls.find((entry) => entry.name === "cmdAdd")!.contextMenu = "cmsVehicle";
  create.controls.push(
    added("mnuCreateMenu", "MenuStrip", { parent: "(self)" }),
    item("mnuCreateFile", "mnuCreateMenu", "&File", { dropDown: true, mergeAction: "MatchOnly" }),
    item("mnuSave", "mnuCreateFile", "&Save", { mergeAction: "Insert" }),
    item("mnuSpecial", "mnuCreateMenu", "&Special", { dropDown: true, mergeAction: "Insert" }),
    item("mnuReapply", "mnuSpecial", "&Re-apply", { tagText: "Re-apply Improvements" }),
    item("mnuOnline", "mnuSpecial", "Check Online"),
    added("cmsVehicle", "ContextMenuStrip", { windowName: "cmsVehicle" }),
    item("tsGear", "cmsVehicle", "&Gear", { dropDown: true }),
    item("tsGearAdd", "tsGear", "Add Gear"),
    item("tsGearNexus", "tsGear", "Nexus"),
    item("tsName", "cmsVehicle", "&Name"),
    item("tsTwin", "cmsVehicle", "Twin"),
    item("tsTwinToo", "cmsVehicle", "&Twin"),
  );
  const prompt = { id: "Message_Reapply", text: "Are you sure?", keys: ["Message_Reapply"], ambiguous: false };
  const bindings = [
    ["mnuSpecial", "DropDownOpening", {}], ["mnuReapply", "Click", { prompts: [prompt] }], ["mnuOnline", "Click", { effects: ["network"] }],
    ["mnuSave", "Click", { effects: ["file dialog"] }], ["cmsVehicle", "Opening", {}], ["tsGear", "DropDownOpening", {}],
    ["tsGearAdd", "Click", { opens: ["frmSelectGear"] }], ["tsGearNexus", "Click", {}],
  ] as const;
  for (const [target, event, reach] of bindings) {
    create.interactions.push({
      id: `frmCreate.${target}.${event}`, target, member: null, event, handlerType: "System.EventHandler", handler: `${target}_${event}`,
      handlerFile: "Chummer/frmCreate.cs", handlerLine: 90, designerLine: 90, opens: [], prompts: [], effects: [], closes: false,
      ...structuredClone(reach) as object,
    });
  }
  return app;
}

/** The same inventory as one that records nothing of what its menu items hold or show. */
function older(app: SourceInventory): SourceInventory {
  const copy = structuredClone(app);
  for (const control of copy.classes.flatMap((entry) => entry.controls)) {
    delete control.dropDown;
    delete control.mergeAction;
    delete control.codeText;
    delete control.tagText;
  }
  return copy;
}

const app = withPaths();
const classOf = (name: string, of: SourceInventory = app) => of.classes.find((entry) => entry.name === name)!;
const controlOf = (owner: string, name: string) => classOf(owner).controls.find((entry) => entry.name === name)!;

const page = () => formTree("Skills", null, [["menuStrip", 0], ["cmdAdd", 4]]);
/** The page with shown menus over it, outermost first: each menu's node under the root, then its items. */
function opened(...menus: readonly (readonly string[])[]) {
  let tree = page();
  for (const items of menus) {
    const position = tree.length;
    tree = [...tree, ...nodes([
      ["", 0, { name: "", controlType: "ControlType.Menu" }],
      ...items.map((name): NodeSpec => ["", position, { name, controlType: "ControlType.MenuItem", className: "" }]),
    ])];
  }
  return tree;
}
const messageBox = nodes([
  ["", null, { name: "Question", controlType: "ControlType.Window", className: "#32770" }],
  ["65535", 0, { name: "Are you sure?", controlType: "ControlType.Text", className: "Static" }],
]);

const captured = (capture: string, tree = page()): CaptureSpec => ({ capture, outcome: "performed", tree });
const performed = (...actions: string[]): ActionSpec[] => actions.map((action) => ({ action, outcome: "performed" }));
const special = captured("after", opened(["Re-apply Improvements", "Check Online"]));
const openSpecial = performed("capture:before", "openMenu:menuStrip=Special", "capture:after");

function manifestOf(actions: readonly ActionSpec[], captures: readonly CaptureSpec[], of: SourceInventory = app): CoverageManifest {
  const folder = writeRun(scratch(), runId, [{ case: caseName, actions, captures }]);
  return buildCoverageManifest({
    inventory: of, scope, scopePath: scope.path, plan: [{ name: caseName, mode: "build", captures: captures.map((entry) => entry.capture) }],
    runs: [readRunObservation(folder)],
  });
}

const unrunOf = (of: SourceInventory) => buildCoverageManifest({ inventory: of, scope, scopePath: scope.path, plan: [], runs: [] });
const unrun = unrunOf(app);

const observedItems = (manifest: CoverageManifest) => manifest.controls
  .filter((entry) => entry.status === "observed" && /^(mnu|ts|cms)/.test(entry.name)).map((entry) => entry.name).sort();
const exercised = (manifest: CoverageManifest) => manifest.interactions
  .filter((entry) => entry.status === "exercised").map((entry) => `${entry.target}.${entry.event}`).sort();
const statusOf = (manifest: CoverageManifest, id: string) => manifest.controls.find((entry) => entry.id === id)?.status;

test("the inventory records drop-downs, merge actions, items the code writes and the texts of their tags", () => {
  const designer = `namespace Chummer
{
    partial class frmSample
    {
        private void InitializeComponent()
        {
            this.mnuStrip.Items.AddRange(new System.Windows.Forms.ToolStripItem[] {
            this.mnuRecent});
            this.mnuRecent.DropDownItems.AddRange(new System.Windows.Forms.ToolStripItem[] {
            this.mnuFirst,
            this.mnuPlain});
            this.mnuRecent.MergeAction = System.Windows.Forms.MergeAction.MatchOnly;
            this.mnuRecent.Text = "&Recent";
            this.mnuFirst.Text = "[MRU0]";
            this.mnuPlain.Tag = "Menu_Plain";
            this.mnuPlain.Text = "&Old";
        }

        private System.Windows.Forms.MenuStrip mnuStrip;
        private System.Windows.Forms.ToolStripMenuItem mnuRecent;
        private System.Windows.Forms.ToolStripMenuItem mnuFirst;
        private System.Windows.Forms.ToolStripMenuItem mnuPlain;
    }
}
`;
  const code = `namespace Chummer
{
    public partial class frmSample : Form
    {
        private void Fill()
        {
            ToolStripMenuItem objItem = null;
            objItem = mnuFirst;
            this.mnuPlain.Text = "New";
        }
    }
}
`;
  const parsed = parseDesigner({ designerPath: "Chummer/frmSample.Designer.cs", designerText: designer, codePath: "Chummer/frmSample.cs", codeText: code })!;
  deepStrictEqual(parsed.controls.map((entry) => [entry.name, entry.dropDown, entry.mergeAction]), [
    ["mnuStrip", undefined, undefined], ["mnuRecent", true, "MatchOnly"], ["mnuFirst", undefined, undefined], ["mnuPlain", undefined, undefined],
  ]);

  const root = scratch();
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  write("Chummer/frmSample.Designer.cs", designer);
  write("Chummer/frmSample.cs", code);
  const read = () => buildSourceInventory(root, ["Chummer/frmSample.Designer.cs"]);
  const facts = () => read().classes[0]!.controls.map((entry) => [entry.name, entry.codeText, entry.tagText]);
  const without = [["mnuStrip", undefined, undefined], ["mnuRecent", undefined, undefined], ["mnuFirst", true, undefined], ["mnuPlain", undefined, undefined]];
  deepStrictEqual(facts(), without);
  equal(read().languageSha256, null);
  write(languageFile(), "<strings><string><key>Menu_Plain</key><text>&amp;New</text></string></strings>");
  deepStrictEqual(facts(), [...without.slice(0, 3), ["mnuPlain", undefined, "&New"]]);
  ok(read().languageSha256 !== null);
});

test("a path resolves through a merged strip and a submenu, and to nothing where its texts cannot tell the item", () => {
  const main = classOf("frmMain");
  const create = classOf("frmCreate");
  const strip = controlOf("frmMain", "menuStrip");
  const button = controlOf("frmCreate", "cmdAdd");
  const found = (path: string) => resolveMenuPath(main, strip, create, path)?.items.map((entry) => `${entry.class}.${entry.name}`) ?? null;
  deepStrictEqual(found("Special > Re-apply Improvements"), ["frmCreate.mnuSpecial", "frmCreate.mnuReapply"]);
  deepStrictEqual(found("Special > Re-apply"), ["frmCreate.mnuSpecial", "frmCreate.mnuReapply"], "the designer's text");
  deepStrictEqual(found("Tools > Dice Roller"), ["frmMain.mnuTools", "frmMain.mnuRoller"]);
  equal(found("File > Save"), null, "the code writes an item of the File menu");
  equal(found("Special > Missing"), null);
  equal(resolveMenuPath(main, strip, null, "Special"), null, "no form to merge");
  equal(resolveMenuPath(create, button, null, "Gear > Add Gear")?.menu, "cmsVehicle");
  equal(resolveMenuPath(create, button, null, "Twin"), null, "two items have the text");

  const proofs = menuPathProofs(app);
  deepStrictEqual([...proofs.openable.keys()].sort(), ["frmCreate.mnuSpecial", "frmCreate.tsGear", "frmMain.mnuTools"]);
  deepStrictEqual([...proofs.invocable.keys()].sort(), [
    "frmCreate.mnuOnline", "frmCreate.mnuReapply", "frmCreate.tsGearAdd", "frmCreate.tsGearNexus", "frmCreate.tsName", "frmMain.mnuRoller",
  ]);
  ok(!proofs.shown.has("frmCreate.mnuSave") && !proofs.shown.has("frmMain.mnuRecent"));
});

test("an inventory without the fields tells no path, and the scope's reach is the same with and without them", () => {
  const before = older(app);
  equal(menuPathProofs(before).shown.size, 0);
  equal(statusOf(unrunOf(before), "frmCreate.mnuReapply"), "windowless");
  equal(statusOf(unrun, "frmCreate.mnuReapply"), "unobserved");
  equal(statusOf(unrun, "frmCreate.mnuSave"), "windowless");
  ok(buildPlanVocabulary(before, unrunOf(before), []).every((entry) => entry.menuBar === undefined));
  const reach = analyzeReach(app, scope.classes, scope.deferredEvents);
  deepStrictEqual(reach, analyzeReach(before, scope.classes, scope.deferredEvents));
  deepStrictEqual([...reach.reachable.keys()], [], "a submenu item makes no dialog reachable");
  equal(reach.unsafe.get("frmCreate.tsGearAdd.Click"), "unsafe: opens frmSelectGear");
  equal(reach.unsafe.get("frmCreate.mnuOnline.Click"), "unsafe: network");
});

test("an opened menu observes the opened item and the items it shows, and proves the openings on the way", () => {
  const manifest = manifestOf(openSpecial, [captured("before"), special]);
  deepStrictEqual(observedItems(manifest), ["mnuOnline", "mnuReapply", "mnuSpecial"]);
  deepStrictEqual(exercised(manifest), ["mnuSpecial.DropDownOpening"], "no item was clicked");

  const context = manifestOf(performed("capture:before", "openMenu:cmdAdd=Gear", "capture:after"),
    [captured("before"), captured("after", opened(["Gear", "Name", "Twin", "Twin"], ["Add Gear", "Nexus"]))]);
  deepStrictEqual(observedItems(context), ["tsGear", "tsGearAdd", "tsGearNexus"]);
  deepStrictEqual(exercised(context), ["cmsVehicle.Opening", "tsGear.DropDownOpening"]);

  const hidden = manifestOf(openSpecial, [captured("before"), captured("after", opened(["Re-apply Improvements"]))]);
  equal(statusOf(hidden, "frmCreate.mnuOnline"), "unobserved", "an item the menu does not show");

  const counted = (matches: boolean) => screenCoverage({
    inventory: app, manifest, goal: { exceptions: [] },
    compared: new Map<string, ComparedCapture[]>([[caseName, [
      { capture: "before", actionIndex: 0, matches: true }, { capture: "after", actionIndex: 2, matches },
    ]]]),
  });
  ok(counted(true).controls.coveredBy.has("frmCreate.mnuReapply"));
  ok(counted(true).actions.coveredBy.has("frmCreate.mnuSpecial.DropDownOpening"));
  ok(counted(false).controls.uncovered.includes("frmCreate.mnuReapply"));
  ok(counted(false).actions.uncovered.includes("frmCreate.mnuSpecial.DropDownOpening"));
  const reasons = counted(true).actions.outOfReach;
  ok(!reasons.some((entry) => entry.items.includes("frmCreate.mnuReapply.Click")), "a case can invoke it");
  ok(reasons.some((entry) => entry.reason === "unsafe: opens frmSelectGear" && entry.items.includes("frmCreate.tsGearAdd.Click")));
});

test("an opened menu proves nothing without both captures, a shown item and one form whose strip is merged", () => {
  const without: [string, ActionSpec[], CaptureSpec[]][] = [
    ["no capture before", performed("openMenu:menuStrip=Special", "capture:after"), [special]],
    ["no capture after", performed("capture:before", "openMenu:menuStrip=Special"), [captured("before")]],
    ["a failed action", [openSpecial[0]!, { action: "openMenu:menuStrip=Special", outcome: "failed" }, openSpecial[2]!], [captured("before"), special]],
    ["no menu in the tree", openSpecial, [captured("before"), captured("after")]],
    ["none of its items", openSpecial, [captured("before"), captured("after", opened(["Other"]))]],
    ["a path that cannot be told", performed("capture:before", "openMenu:menuStrip=File", "capture:after"), [captured("before"), special]],
  ];
  for (const [what, actions, captures] of without) {
    const manifest = manifestOf(actions, captures);
    deepStrictEqual(observedItems(manifest), [], what);
    deepStrictEqual(exercised(manifest), [], what);
  }

  const two = withPaths();
  classOf("frmSelectGear", two).controls.push(added("mnuGearStrip", "MenuStrip", { parent: "(self)" }));
  // The extra nodes start at index 6, so the dialog is node 7.
  const both = formTree("Skills", null, [["menuStrip", 0], ["frmSelectGear", 0], ["cmdOK", 7]]);
  const manifest = manifestOf(openSpecial, [captured("before", both), special], two);
  deepStrictEqual(observedItems(manifest), [], "two forms could be the merged one");
});

test("an invoked item proves its click, the openings on the way and the message of the next capture", () => {
  const manifest = manifestOf(performed("capture:before", "invokeMenu:menuStrip=Special > Re-apply Improvements", "capture:after"),
    [captured("before"), captured("after", messageBox)]);
  deepStrictEqual(exercised(manifest), ["mnuReapply.Click", "mnuSpecial.DropDownOpening"]);
  const click = manifest.interactions.find((entry) => entry.id === "frmCreate.mnuReapply.Click")!;
  ok("prompts" in click && click.prompts.every((prompt) => prompt.status === "proved"));

  const context = manifestOf(performed("capture:before", "invokeMenu:cmdAdd=Gear > Nexus", "capture:after"), [captured("before"), captured("after")]);
  deepStrictEqual(exercised(context), ["cmsVehicle.Opening", "tsGear.DropDownOpening", "tsGearNexus.Click"]);
  for (const action of ["invokeMenu:menuStrip=Special", "invokeMenu:cmdAdd=Gear", "invokeMenu:menuStrip=Special > Missing"]) {
    deepStrictEqual(exercised(manifestOf(performed("capture:before", action, "capture:after"), [captured("before"), captured("after")])), [], action);
  }
});

function act(type: PlanAction["type"], fields: Partial<PlanAction> = {}): PlanAction {
  return { type, name: null, label: null, milliseconds: null, optional: null, control: null, value: null, item: null, button: null, ...fields };
}
const open = (control: string, path: string) => act("openMenu", { control, item: path });
const invoke = (control: string, path: string) => act("invokeMenu", { control, item: path });
const planOf = (...actions: PlanAction[]) => ({ case: "build-Alpha", expect: [], actions: [...actions, act("capture", { name: "after" })] });

const classes = buildPlanVocabulary(app, unrun, []);
const form = classes.find((entry) => entry.name === "frmCreate")!;
const vocabularyOf = (of: readonly VocabularyClass[]): PlanVocabulary =>
  ({ fixtures: [{ case: "build-Alpha", form: "frmCreate" }], labels: new Set(), classes: of, caseActions: new Set(planActionTypes) });

test("the vocabulary offers the menu bar over a form and the submenus of context menus", () => {
  equal(form.menuBar?.control, "menuStrip");
  deepStrictEqual(form.menuBar?.items.map((entry) => [entry.name, entry.items?.map((child) => child.name)]), [
    ["mnuTools", ["mnuRoller"]], ["mnuSpecial", ["mnuReapply", "mnuOnline"]],
  ]);
  equal(form.menuBar?.bindings.find((binding) => binding.id === "frmCreate.mnuOnline.Click")?.unsafe, "unsafe: network");
  const gear = form.menus.find((menu) => menu.name === "cmsVehicle")!.items.find((entry) => entry.name === "tsGear")!;
  deepStrictEqual(gear.items?.map((entry) => entry.name), ["tsGearAdd", "tsGearNexus"]);
  deepStrictEqual(PlanVocabularyDocumentSchema.parse(JSON.parse(JSON.stringify(classes))), classes);
});

test("a plan opens and invokes by path, and is refused what cannot be told or is unsafe", () => {
  const vocabulary = vocabularyOf(classes);
  const valid = planOf(
    open("menuStrip", "Special"), act("capture", { name: "menu" }), invoke("menuStrip", "Special > Re-apply Improvements"),
    act("answerMessageBox", { button: "No" }), open("cmdAdd", "Gear"), invoke("cmdAdd", "Gear > Nexus"),
  );
  deepStrictEqual(validatePlan(valid, vocabulary), []);
  const refused: [PlanAction, RegExp][] = [
    [open("menuStrip", "File"), /no menu of 'menuStrip' has the path 'File'/],
    [invoke("menuStrip", "Special > Check Online"), /unsafe binding frmCreate\.mnuOnline\.Click/],
    [invoke("cmdAdd", "Gear > Add Gear"), /unsafe binding frmCreate\.tsGearAdd\.Click/],
    [invoke("menuStrip", "Special > Nothing"), /no menu of 'menuStrip' has the path/],
    [invoke("menuStrip", "Special"), /opens a drop-down, which openMenu opens/],
    [open("menuStrip", "Special > Check Online"), /opens no drop-down/],
    [open("cmdAdd", "Twin"), /no menu of 'cmdAdd' has the path/],
    [open("tabAllPages", "Special"), /has no menu strip or control with a context menu 'tabAllPages'/],
    [act("openMenu", { control: "menuStrip" }), /it needs item/],
    [act("openMenu", { control: "menuStrip", item: "Special", value: "x" }), /it takes no value/],
  ];
  for (const [action, reason] of refused) ok(validatePlan(planOf(action), vocabulary).some((entry) => reason.test(entry)), String(reason));

  const { menuBar: _, ...bare } = form;
  const dialog: VocabularyClass = {
    ...bare, name: "frmSelectGear", tabTexts: [], menus: [], bindings: [], hosted: [],
    controls: [{ name: "cmdOK", type: "Button", text: null, menus: [], dropDownStyle: null, dialogResult: null }],
  };
  const click = { id: "frmCreate.cmdAdd.Click", control: "cmdAdd", event: "Click", opens: ["frmSelectGear"], prompts: false, closes: false, unsafe: null };
  const withDialog = vocabularyOf([{ ...form, bindings: [click] }, dialog]);
  deepStrictEqual(validatePlan(planOf(act("click", { control: "cmdAdd" }), act("click", { control: "cmdOK" }), open("menuStrip", "Special")), withDialog),
    ["action 3 (openMenu): only the window of the case's form shows the menu strip 'menuStrip'"]);
});

test("registry, schema and answer agree on the two actions, and targets give the exact one", () => {
  deepStrictEqual(vocabularyGaps([...caseFileActions]), []);
  const actions = scenarioActions(planOf(open("menuStrip", "Special"), invoke("cmdAdd", "Gear > Nexus")));
  deepStrictEqual(actions.slice(0, 2), [
    { type: "openMenu", control: "menuStrip", item: "Special" }, { type: "invokeMenu", control: "cmdAdd", item: "Gear > Nexus" },
  ]);
  for (const action of actions) deepStrictEqual(ScenarioActionSchema.parse(action), action);
  deepStrictEqual(actedControlNames(actions), ["menuStrip", "cmdAdd"]);
  ok(JSON.stringify(jsonSchemaOf(ScenarioOutputSchema)).includes("do open the main menu"));

  const targets = TargetsDocumentSchema.parse(computeTargets({
    baselineThread: "wf-1", inventory: app, manifest: unrun, provedControls: new Set(), provedInteractions: new Set(),
  })).targets;
  const target = (id: string) => targets.find((entry) => entry.id === id);
  deepStrictEqual(target("frmCreate/-#menu-mnuSpecial")?.controls.map((entry) => entry.name), ["mnuSpecial", "mnuReapply", "mnuOnline"]);
  ok(target("frmCreate/-#menu-mnuSpecial")?.proof?.includes('openMenu with control menuStrip and item "Special"'));
  deepStrictEqual(target("frmCreate/tabRanks#menu-tsGear")?.controls.map((entry) => entry.name), ["tsGearAdd", "tsGearNexus"]);
  ok(target("frmCreate/tabRanks#menu-tsGear")?.proof?.includes('openMenu with control cmdAdd and item "Gear"'));
  ok(target("frmCreate#mnuReapply_Click")?.proof?.includes('invokeMenu with control menuStrip and item "Special > Re-apply Improvements"'));
  ok(target("frmCreate#tsGearNexus_Click")?.proof?.includes('invokeMenu with control cmdAdd and item "Gear > Nexus"'));
  deepStrictEqual(target("frmCreate#tsGearNexus_Click")?.pages.map((entry) => entry.page), ["tabRanks"]);
  ok(!targets.some((entry) => entry.interactions.includes("frmCreate.mnuOnline.Click")));
});
