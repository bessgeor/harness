import { menuPathProofs } from "./menu-paths.js";
import { liveBindings, ordinal, type ReachAnalysis } from "./reach.js";
import type { ScopeFile } from "./scope.js";
import type { InventoryInteraction, SourceInventory, WriteTarget } from "./source-inventory-document.js";

/** The scope reasons that say only that cases do not open a class, which a menu path now does. */
const onlyUnopened = /\bno case opens it\b|\bopen no menu\b/i;

/** How a reason says what is written, in the order it lists them. */
const written: readonly (readonly [WriteTarget, string])[] = [["registry", "writes the registry"], ["files", "writes files"]];

/** What a binding's handler writes, as a reason says it; null when it writes nothing. */
export function writeReason(writes: NonNullable<SourceInventory["writes"]>, id: string): string | null {
  const found = writes[id];
  return found === undefined ? null : written.flatMap(([target, text]) => (found.includes(target) ? [text] : [])).join(", ");
}

/**
 * Adds to the analysis of `checkScope` the dialogs that only a menu item opens: an `invokeMenu` can click such an item and a
 * `closeDialog` can leave the dialog, whose buttons may all be unsafe or missing.
 *
 * A deferred class that is not reachable may open when its scope reason says only that cases do not open it, and no form
 * event of it has an effect or writes, as those run whether an action asks for them or not. An opener is a `Click` of a menu
 * item that a path invokes, of an active or reachable class, without an effect or a write, whose every opened class is
 * active, reachable or may open: one that also opens a class that stays closed opens nothing. A class opened so is reachable
 * with its openers as entries, and opens no further class.
 *
 * In a class opened so, a binding that writes is unsafe, as is one that was unsafe before. The bindings of the other classes
 * are not made unsafe by what they write.
 *
 * An inventory that does not say what its bindings write gives the analysis as it was.
 */
export function withMenuDialogs(
  reach: ReachAnalysis, inventory: SourceInventory, scope: Pick<ScopeFile, "classes" | "deferredEvents">,
): ReachAnalysis {
  const { writes } = inventory;
  if (writes === undefined) return reach;
  const deferred = (name: string) => scope.classes[name]?.scope === "deferred";
  const byName = new Map(inventory.classes.map((item) => [item.name, item]));
  const quiet = (interaction: InventoryInteraction) => interaction.effects.length === 0 && writes[interaction.id] === undefined;
  const closed = (name: string) => deferred(name) && !reach.reachable.has(name);
  const mayOpen = (name: string) => {
    const item = byName.get(name);
    return item !== undefined && closed(name) && onlyUnopened.test(scope.classes[name]!.reason)
      && item.interactions.every((interaction) => interaction.target !== null || quiet(interaction));
  };
  const { invocable } = menuPathProofs(inventory);
  const opened = new Map<string, string[]>();
  for (const item of inventory.classes.filter((entry) => !closed(entry.name))) {
    for (const interaction of liveBindings(item, scope.deferredEvents)) {
      if (interaction.event !== "Click" || interaction.target === null || interaction.member !== null) continue;
      if (!invocable.has(`${item.name}.${interaction.target}`) || !quiet(interaction)) continue;
      if (!interaction.opens.every((name) => !closed(name) || mayOpen(name))) continue;
      for (const name of interaction.opens.filter(mayOpen)) opened.set(name, [...(opened.get(name) ?? []), interaction.id]);
    }
  }
  if (opened.size === 0) return reach;

  const reachable = new Map(reach.reachable);
  for (const [name, entries] of opened) reachable.set(name, entries.sort(ordinal));
  const shut = (name: string) => deferred(name) && !reachable.has(name);
  const unsafe = new Map<string, string>();
  for (const item of inventory.classes.filter((entry) => !shut(entry.name)).sort((left, right) => ordinal(left.name, right.name))) {
    for (const interaction of liveBindings(item, scope.deferredEvents)) {
      const stillClosed = interaction.opens.filter(shut);
      const wrote = writeReason(writes, interaction.id);
      if (interaction.effects.length > 0) unsafe.set(interaction.id, `unsafe: ${interaction.effects.join(", ")}`);
      else if (stillClosed.length > 0) unsafe.set(interaction.id, `unsafe: opens ${stillClosed.join(", ")}`);
      else if (wrote !== null && (opened.has(item.name) || reach.unsafe.has(interaction.id))) unsafe.set(interaction.id, `unsafe: ${wrote}`);
    }
  }
  return { reachable, unsafe };
}
