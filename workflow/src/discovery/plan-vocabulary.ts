import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { SetupError } from "../host/setup-error.js";
import type { CoverageManifest } from "../inventory/coverage-manifest-document.js";
import { writeReason } from "../inventory/dialog-reach.js";
import { formClasses, menuItems, rootMenu, toldItems, type MenuNode } from "../inventory/menu-paths.js";
import { hoveredTooltip, menusOf, toldMenus } from "../inventory/reach.js";
import type { InventoryClass, InventoryControl, SourceInventory } from "../inventory/source-inventory-document.js";
import { sha256FileSync } from "../steps/fingerprint.js";
import { knownTabTexts, type LanguageString } from "./known-texts.js";

/**
 * The WinForms types each acting action takes, as the capture runner reaches them: through UI Automation, for
 * `pointerClick` and `doubleClick` with the mouse, or for `pressKey` with the keyboard.
 */
export const actingTypes = {
  setValue: ["TextBox", "MaskedTextBox", "RichTextBox", "NumericUpDown", "ComboBox"],
  click: ["Button", "CheckBox", "RadioButton"],
  selectItem: ["ComboBox", "ListBox", "ListView", "TreeView"],
  pointerClick: ["TreeView", "PictureBox"],
  doubleClick: ["TreeView", "ListBox", "ListView"],
  pressKey: ["TreeView", "TextBox"],
} as const satisfies Record<string, readonly string[]>;

const VocabularyControlSchema = z.strictObject({
  name: z.string().min(1),
  /** Its WinForms type: the declared type, or for a type the app's sources declare, the first base outside them. */
  type: z.string().min(1),
  text: z.string().nullable(),
  /** The context menus it opens: its designer menu and, for a tree view, the menus the code assigns to its nodes. */
  menus: z.array(z.string().min(1)),
  dropDownStyle: z.string().min(1).nullable(),
  dialogResult: z.string().min(1).nullable(),
  /** Present when the code gives the control, or a tree view's nodes, a tooltip, which `hover` shows. */
  tooltip: z.literal(true).optional(),
});
export type VocabularyControl = z.infer<typeof VocabularyControlSchema>;

const VocabularyBindingSchema = z.strictObject({
  id: z.string().min(1),
  control: z.string().min(1),
  event: z.string().min(1),
  /** The inventoried form classes its code creates. */
  opens: z.array(z.string().min(1)),
  /** Whether its code can show a message box. */
  prompts: z.boolean(),
  /** Whether its handler closes its own form. */
  closes: z.boolean(),
  /** `unsafe: …` when the inventory defers it as unsafe, else null. */
  unsafe: z.string().min(1).nullable(),
});
export type VocabularyBinding = z.infer<typeof VocabularyBindingSchema>;

/** An item of a drop-down that a path of `openMenu` or `invokeMenu` can name, with the class that declares it. */
const VocabularyMenuItemSchema: z.ZodType<MenuNode> = z.lazy(() => z.strictObject({
  name: z.string().min(1),
  class: z.string().min(1),
  text: z.string().nullable(),
  /** The English text of its tag's language string where it differs; the item can show either. */
  tagText: z.string().min(1).optional(),
  /** Set for an item with a drop-down, which `openMenu` opens when `items` lists what it holds. */
  dropDown: z.boolean().optional(),
  items: z.array(VocabularyMenuItemSchema).optional(),
}));

/** The menu strip over the window of a form, with what WinForms merges into it from the form's own strip. */
const VocabularyMenuBarSchema = z.strictObject({
  /** The strip's name, the `control` of a path on it. */
  control: z.string().min(1),
  /** Its items with a drop-down a path can go through. */
  items: z.array(VocabularyMenuItemSchema),
  /** The bindings of the strip and of the items. */
  bindings: z.array(VocabularyBindingSchema),
});

/** The controls of one class a plan may act on, their menus and their bindings. */
const vocabularyParts = {
  /** Its controls with their WinForms types; `actingTypes` and their menus say which actions each takes. */
  controls: z.array(VocabularyControlSchema),
  /**
   * The context menus those controls open, each with its top-level items and their designer texts; `capturable` is present
   * when a capture after a `contextMenu` without item can tell the menu, which then counts it.
   */
  menus: z.array(z.strictObject({
    name: z.string().min(1),
    items: z.array(z.strictObject({
      name: z.string().min(1), text: z.string().nullable(),
      tagText: z.string().min(1).optional(), dropDown: z.boolean().optional(), items: z.array(VocabularyMenuItemSchema).optional(),
    })),
    capturable: z.literal(true).optional(),
  })),
  /** The bindings of its controls, menus and menu items. */
  bindings: z.array(VocabularyBindingSchema),
};

const VocabularyHostedSchema = z.strictObject({ name: z.string().min(1), ...vocabularyParts });
export type VocabularyHosted = z.infer<typeof VocabularyHostedSchema>;

const VocabularyClassSchema = z.strictObject({
  name: z.string().min(1),
  scope: z.enum(["active", "reachable"]),
  /** The tab texts a `selectTab` may name while the class is the window a plan acts in. */
  tabTexts: z.array(z.string()),
  ...vocabularyParts,
  /**
   * The active and reachable user-control classes it hosts, and those they host in turn, each with its controls, menus and
   * bindings: a plan acts on them in the window of this class.
   */
  hosted: z.array(VocabularyHostedSchema),
  /** Present for a form a case opens whose window's menu strip offers a drop-down. */
  menuBar: VocabularyMenuBarSchema.optional(),
  /**
   * The bindings that closing its window raises and that have an effect or write, each with that reason: `closeDialog` must
   * not close it. Absent when there is none.
   */
  closeUnsafe: z.string().min(1).optional(),
});
export type VocabularyClass = z.infer<typeof VocabularyClassSchema>;

/** `vocabulary.json` of a sealed context: what a plan may act on in each active and reachable class. */
export const PlanVocabularyDocumentSchema = z.array(VocabularyClassSchema);

function ordinal(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/** The bindings of a class on its controls themselves, those `keep` chooses. */
function bindingsOf(item: InventoryClass, unsafe: ReadonlyMap<string, string>, keep: (target: string) => boolean): VocabularyBinding[] {
  return item.interactions
    .filter((interaction) => interaction.target !== null && interaction.member === null && keep(interaction.target))
    .map((interaction): VocabularyBinding => ({
      id: interaction.id, control: interaction.target!, event: interaction.event, opens: [...interaction.opens], prompts: interaction.prompts.length > 0, closes: interaction.closes,
      unsafe: unsafe.get(interaction.id) ?? null,
    }));
}

/**
 * The menu bar of the window that shows a form: the one menu strip of an active or reachable class that is no such form,
 * with what the form's strip adds to it. None for another class, and when no drop-down of it can be told.
 */
function menuBarOf(
  form: InventoryClass, inventory: SourceInventory, unsafe: ReadonlyMap<string, string>, inScope: (name: string) => boolean,
): z.infer<typeof VocabularyMenuBarSchema> | undefined {
  if (!inventory.classes.some((item) => item.controls.some((control) => control.dropDown === true))) return undefined;
  const forms = formClasses(inventory);
  if (!forms.includes(form)) return undefined;
  const strips = inventory.classes
    .filter((owner) => !forms.includes(owner) && inScope(owner.name))
    .flatMap((owner) => owner.controls.filter((control) => control.formsType === "MenuStrip").map((control) => ({ owner, control })));
  if (strips.length !== 1) return undefined;
  const { owner, control } = strips[0]!;
  const items = toldItems(rootMenu(owner, control, form)).filter((item) => item.items !== undefined);
  if (items.length === 0) return undefined;
  const offered = new Set([`${owner.name}.${control.name}`]);
  const collect = (level: readonly MenuNode[]): void => {
    for (const item of level) {
      offered.add(`${item.class}.${item.name}`);
      collect(item.items ?? []);
    }
  };
  collect(items);
  const bindings = [owner, form].flatMap((item) => bindingsOf(item, unsafe, (target) => offered.has(`${item.name}.${target}`)));
  return { control: control.name, items, bindings };
}

/** An item of a context menu, with the drop-down a path can go through. */
function contextItem(control: InventoryControl, nodes: readonly MenuNode[]): VocabularyClass["menus"][number]["items"][number] {
  const node = nodes.find((entry) => entry.name === control.name);
  const below = toldItems(node?.items ?? []);
  return {
    name: control.name, text: control.text,
    ...(node?.tagText === undefined ? {} : { tagText: node.tagText }),
    ...(control.dropDown === true ? { dropDown: true } : {}),
    ...(below.length > 0 ? { items: below } : {}),
  };
}

function classParts(item: InventoryClass, unsafe: ReadonlyMap<string, string>): Omit<VocabularyHosted, "name"> {
  const tooltips = new Set(item.tooltips ?? []);
  const controls = item.controls.map((control): VocabularyControl => ({
    name: control.name, type: control.formsType, text: control.text,
    menus: menusOf(control).sort(ordinal),
    dropDownStyle: control.dropDownStyle, dialogResult: control.dialogResult,
    ...(tooltips.has(hoveredTooltip(control)) ? { tooltip: true as const } : {}),
  }));
  const menuNames = [...new Set(controls.flatMap((control) => control.menus))].sort(ordinal);
  const told = toldMenus(item);
  const menus = menuNames.map((name) => {
    const nodes = menuItems(item, name);
    return {
      name, items: item.controls.filter((control) => control.parent === name).map((control) => contextItem(control, nodes)),
      ...(told.has(name) ? { capturable: true as const } : {}),
    };
  });
  return { controls, menus, bindings: bindingsOf(item, unsafe, () => true) };
}

/**
 * The active and reachable user-control classes a class hosts, directly or through the ones it hosts (also through a deferred
 * one, whose own controls are not listed), by name.
 */
function hostedClasses(item: InventoryClass, byName: ReadonlyMap<string, InventoryClass>, inScope: (name: string) => boolean): InventoryClass[] {
  const seen = new Set<string>([item.name]);
  const queue = [item];
  for (let next = 0; next < queue.length; next++) {
    for (const name of queue[next]!.hosts) {
      const found = byName.get(name);
      if (seen.has(name) || found === undefined) continue;
      seen.add(name);
      queue.push(found);
    }
  }
  return queue.slice(1).filter((entry) => inScope(entry.name)).sort((left, right) => ordinal(left.name, right.name));
}

/** The events a window raises while it closes. */
const closingEvents: ReadonlySet<string> = new Set(["Closing", "Closed", "FormClosing", "FormClosed"]);

/** What closing a class's window raises that a plan must not, or undefined: no binding of a form itself is in the vocabulary. */
function closingReason(item: InventoryClass, writes: NonNullable<SourceInventory["writes"]>): string | undefined {
  const found = item.interactions.flatMap((interaction) => {
    if (interaction.target !== null || !closingEvents.has(interaction.event)) return [];
    const reason = interaction.effects.length > 0 ? interaction.effects.join(", ") : writeReason(writes, interaction.id);
    return reason === null ? [] : [`${interaction.id} (unsafe: ${reason})`];
  });
  return found.length === 0 ? undefined : found.join(", ");
}

/** The plan vocabulary of the baseline's active and reachable classes, by class name. */
export function buildPlanVocabulary(inventory: SourceInventory, manifest: CoverageManifest, strings: readonly LanguageString[]): VocabularyClass[] {
  const unsafe = new Map(manifest.interactions.flatMap((interaction) => (interaction.status === "deferred" && interaction.reason.startsWith("unsafe: ")
    ? [[interaction.id, interaction.reason] as const] : [])));
  const scopes = new Map(manifest.classes.map((item) => [item.name, item.scope]));
  const byName = new Map(inventory.classes.map((item) => [item.name, item]));
  const inScope = (name: string) => scopes.get(name) === "active" || scopes.get(name) === "reachable";
  return inventory.classes
    .flatMap((item) => {
      const scope = scopes.get(item.name);
      if (scope !== "active" && scope !== "reachable") return [];
      // The language file's tab texts name pages of the classes that have them; a class without tab pages has none to select.
      const tabTexts = item.controls.some((control) => control.formsType === "TabPage") ? knownTabTexts(item.name, inventory, manifest, strings) : [];
      const hosted = hostedClasses(item, byName, inScope).map((entry) => ({ name: entry.name, ...classParts(entry, unsafe) }));
      const menuBar = menuBarOf(item, inventory, unsafe, inScope);
      const closeUnsafe = closingReason(item, inventory.writes ?? {});
      return [{
        name: item.name, scope, tabTexts, ...classParts(item, unsafe), hosted, ...(menuBar === undefined ? {} : { menuBar }),
        ...(closeUnsafe === undefined ? {} : { closeUnsafe }),
      }];
    })
    .sort((left, right) => ordinal(left.name, right.name));
}

/** The plan vocabulary of a sealed context folder; a file that differs from the hash its context records is a setup error. */
export function readPlanVocabulary(folder: string, context: { readonly vocabulary: { readonly path: string; readonly sha256: string } }): VocabularyClass[] {
  const path = join(folder, context.vocabulary.path);
  if (!existsSync(path)) throw new SetupError(`The vocabulary file ${path} of a sealed context is missing.`);
  if (sha256FileSync(path) !== context.vocabulary.sha256) throw new SetupError(`The vocabulary file ${path} changed after its context was sealed.`);
  return PlanVocabularyDocumentSchema.parse(JSON.parse(readFileSync(path, "utf8")));
}
