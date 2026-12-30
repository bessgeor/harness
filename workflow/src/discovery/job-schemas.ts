import { z } from "zod";

export const rankPromptVersion = "rank-v7";
export const scenarioPromptVersion = "scenario-v6";

export const feasibilities = ["feasible", "uncertain", "infeasible"] as const;
/** The case-file actions a plan may use; `planActions` in the plan validator gives each its fields, its rule and its case-file action. */
export const planActionTypes = ["selectTab", "waitFor", "wait", "capture", "setValue", "click", "selectItem", "contextMenu", "answerMessageBox", "saveReload", "hover", "openMenu", "invokeMenu", "pointerClick", "doubleClick", "pressKey", "closeDialog"] as const;
/** What the answer schema says about `hover`, which the versioned prompt texts do not list. */
const hoverDescription = "hover takes control: it rests the mouse pointer on a control that vocabulary.json marks with tooltip (a tree view: on its "
  + "selected node, which must have a note, as the note is the tooltip, so select a node with a note first) until the tooltip shows, and "
  + "fails when none shows or a tree only repeats the node's name. It changes nothing in the app. Follow it "
  + "directly with a capture, which shows the tooltip and is what compares it: any other action but wait and waitFor moves the pointer away. "
  + "The tooltip hides part of the window, so that capture proves the tooltip only: capture what else should count, and what an earlier "
  + "action or tab selection did, before the hover.";
/** What the answer schema says about `contextMenu` without item, which the versioned prompt texts do not list either. */
const menuDescription = "contextMenu with item null only opens the control's context menu, and the next capture shows it. Follow it "
  + "directly with a capture: any other action but wait and waitFor forgets the menu. That capture proves the menu, its items and its "
  + "Opening only: capture what else should count before opening the menu. vocabulary.json marks with capturable the menus worth opening. "
  + "On a tree view the menu is the selected node's, so first select a node that has the wanted menu.";
/** What the answer schema says about the menu paths, which the versioned prompt texts do not list either. */
const pathDescription = "openMenu and invokeMenu take control and item and do open the main menu and submenus, whatever else is said about "
  + "what a scenario cannot do. control is the menuBar.control of the case's form in vocabulary.json, or a control with a context menu; "
  + "item is the way to a menu item, the texts of the items (without accelerator ampersands) joined by ' > ', from menuBar.items or "
  + "from the menu's items. openMenu opens the drop-down of the last item and invokes nothing; follow it directly with a capture, which "
  + "shows every opened menu and is what compares it. invokeMenu invokes the last item, which has no drop-down, as contextMenu with an "
  + "item does.";
/** What the answer schema says about the presses of the mouse, which the versioned prompt texts do not list either. */
const pressDescription = "pointerClick and doubleClick do press the mouse button, whatever else is said about what a scenario cannot do. Use "
  + "them only on a control with the binding they prove, and follow them with a capture. pointerClick takes control and, on a TreeView "
  + "with a MouseDown binding, item: the text of a node, which must exist and must not be selected yet. On a PictureBox with a Click "
  + "binding that opens a window it takes item null. doubleClick takes control and item, the text of a node or row that exists, on a "
  + "TreeView, ListBox or ListView with a DoubleClick binding; it fails unless a window opens or closes.";
/** What the answer schema says about the presses of keys, which the versioned prompt texts do not list either. */
const keyDescription = "pressKey does press a key, whatever else is said about what a scenario cannot do. It takes control and item, and item is "
  + "exactly Delete, Up, Down, Escape or Space. Use it only on a control with the binding the key proves, and put a capture directly before "
  + "and after it. Delete (KeyDown) and Space (BeforeCheck, AfterCheck of a tree with check boxes) take a TreeView with a selected node, so "
  + "select a node first, for Delete one below the root nodes. Up and Down take the search TextBox with a KeyDown binding, beside a list or "
  + "tree with rows; Up also proves its KeyUp. Escape takes a TextBox whose KeyDown closes its window. It fails when the key has no effect.";
/** What the answer schema says about `closeDialog`, which the versioned prompt texts do not list either. */
const closeDescription = "closeDialog takes no field: it closes the dialog the scenario is in without pressing a button, as Alt+F4 does. "
  + "Use it to leave a dialog whose buttons are unsafe or missing, or to go on in the form. It proves nothing itself, so capture the "
  + "dialog before it. It does not answer a message box, which answerMessageBox does, and it never closes the case's form.";
/** The case-file actions a plan may not use, each with its reason. */
export const planExclusions = { include: "a plan writes its actions out instead of naming a sequence of the case file" } as const satisfies Record<string, string>;
/** The roles of the message box buttons `answerMessageBox` presses. */
export const messageBoxButtons = ["OK", "Cancel", "Yes", "No", "Abort", "Retry", "Ignore"] as const;
/** The action types an answer may state: the plan actions and the exclusions, which the plan validator rejects with their reason. */
const answerActionTypes = [...planActionTypes, ...Object.keys(planExclusions) as (keyof typeof planExclusions)[]] as const;

/*
 * As with the diagnosis jobs, the schemas carry types, enums, nullability and descriptions only: both structured-output
 * implementations accept them. Counts, ranges, references and the action vocabulary are checked afterwards.
 */

const RankingSchema = z.strictObject({
  targetId: z.string(),
  /** How likely a scenario in the case-file actions shows the target, from 0 to 1. */
  score: z.number(),
  feasibility: z.enum(feasibilities),
  /** The fixture case a scenario would use, or null. */
  case: z.string().nullable(),
  reason: z.string(),
});

export const RankOutputSchema = z.strictObject({ rankings: z.array(RankingSchema) });

/** A case-file action as a plan states it; the plan validator decides which fields each type takes. */
export const PlanActionSchema = z.strictObject({
  type: z.enum(answerActionTypes).describe(`${hoverDescription} ${menuDescription} ${pathDescription} ${pressDescription} ${keyDescription} ${closeDescription}`),
  name: z.string().nullable(),
  label: z.string().nullable(),
  milliseconds: z.number().nullable(),
  optional: z.boolean().nullable(),
  /** The control's WinForms name. */
  control: z.string().nullable(),
  /** The text `setValue` gives the control. */
  value: z.string().nullable(),
  /**
   * The list, drop-down, tree or context menu item, without accelerator ampersands; for `openMenu` and `invokeMenu` a path of
   * them, for `pressKey` the key.
   */
  item: z.string().nullable(),
  button: z.enum(messageBoxButtons).nullable(),
});

export const PlanSchema = z.strictObject({
  /** A fixture case of the case file. */
  case: z.string(),
  actions: z.array(PlanActionSchema),
  /** The target's controls the plan expects its captures to show. */
  expect: z.array(z.string()),
});

export const ScenarioOutputSchema = z.strictObject({
  outcome: z.enum(["plan", "abstain"]),
  reason: z.string(),
  plan: PlanSchema.nullable(),
});

export type Ranking = z.infer<typeof RankingSchema>;
export type RankOutput = z.infer<typeof RankOutputSchema>;
export type PlanAction = z.infer<typeof PlanActionSchema>;
export type PlanActionType = (typeof planActionTypes)[number];
export type Plan = z.infer<typeof PlanSchema>;
export type ScenarioOutput = z.infer<typeof ScenarioOutputSchema>;
