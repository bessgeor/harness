import { isWindowless } from "./tree-matching.js";
import type { InventoryClass, InventoryInteraction } from "./source-inventory-document.js";

/** The actions of a case file that press a mouse button. */
export type PointerAction = "pointerClick" | "doubleClick";

/** The WinForms types whose rows a `doubleClick` can name. */
const rowTypes: ReadonlySet<string> = new Set(["TreeView", "ListBox", "ListView"]);

/**
 * The pointer action that proves a binding, or null when none does: a `doubleClick` the `DoubleClick` of a tree view, list
 * box or list view, and a `pointerClick` the `MouseDown` of a tree view, pressed on one of its nodes, or the `Click` of a
 * picture box that opens a class, without which nothing shows that the press did anything. Only a control that is a window
 * can be pressed.
 *
 * These bindings are no part of `isProvable`: that also decides which deferred classes the scope reaches and which bindings
 * are unsafe, and a press changes neither.
 */
export function pointerAction(item: InventoryClass, interaction: InventoryInteraction): PointerAction | null {
  if (interaction.target === null || interaction.member !== null) return null;
  const control = item.controls.find((entry) => entry.name === interaction.target);
  if (control === undefined || isWindowless(control.type)) return null;
  switch (interaction.event) {
    case "DoubleClick":
      return rowTypes.has(control.formsType) ? "doubleClick" : null;
    case "MouseDown":
      return control.formsType === "TreeView" ? "pointerClick" : null;
    case "Click":
      return control.formsType === "PictureBox" && interaction.opens.length > 0 ? "pointerClick" : null;
    default:
      return null;
  }
}
