import { isWindowless } from "./tree-matching.js";
import type { InventoryClass, InventoryInteraction } from "./source-inventory-document.js";

/** The keys a `pressKey` names as its item; it presses no other. */
export const pressedKeys = ["Delete", "Up", "Down", "Escape", "Space"] as const;
export type PressedKey = (typeof pressedKeys)[number];

/**
 * The events a control raises only if its window is still there once the handlers of the key's first event have run: the key
 * can have gone up in another window, and a check can have been cancelled. Only the capture after the press shows which.
 */
export const eventsAfterTheKey: ReadonlySet<string> = new Set(["KeyUp", "AfterCheck"]);

/**
 * The keys that prove a binding of an event of a control of a WinForms type, `closes` telling whether its handler closes its
 * own form: `Delete` the `KeyDown` of a tree view and `Space` its `BeforeCheck` and `AfterCheck`; of a text box `Escape` a
 * `KeyDown` that closes the form, `Up` or `Down` any other, and `Up` its `KeyUp`. Empty when no key does.
 */
export function bindingKeys(formsType: string, event: string, closes: boolean): readonly PressedKey[] {
  if (formsType === "TreeView") {
    if (event === "KeyDown") return ["Delete"];
    return event === "BeforeCheck" || event === "AfterCheck" ? ["Space"] : [];
  }
  if (formsType !== "TextBox") return [];
  if (event === "KeyDown") return closes ? ["Escape"] : ["Up", "Down"];
  return event === "KeyUp" ? ["Up"] : [];
}

/**
 * The keys that prove a binding (see `bindingKeys`), or an empty list. Only a control that is a window can have the focus, and
 * only a binding of the control itself, not of a part of it, is proved.
 *
 * These bindings are no part of `isProvable` or `analyzeReach`: those also decide which deferred classes the scope reaches and
 * which bindings are unsafe, and a key press changes neither.
 */
export function keysOf(item: InventoryClass, interaction: InventoryInteraction): readonly PressedKey[] {
  if (interaction.target === null || interaction.member !== null) return [];
  const control = item.controls.find((entry) => entry.name === interaction.target);
  if (control === undefined || isWindowless(control.type)) return [];
  return bindingKeys(control.formsType, interaction.event, interaction.closes);
}
