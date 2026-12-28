/**
 * The menus a case file's `openMenu` and `invokeMenu` go through: a menu strip's drop-downs and the submenus of context
 * menus. A path names each item by its text, so a capture or an action record tells an item only where its text can name no
 * other one. A menu with an item whose text the code can write is not told at all.
 */
import { originalApp } from "../adapter.js";
import { menusOf, withoutAccelerators } from "./reach.js";
import type { InventoryClass, InventoryControl, SourceInventory } from "./source-inventory-document.js";

/** The separator between the texts of a path, as the capture tool reads it. */
export const menuPathSeparator = " > ";

/** An item of a menu, as a path can name it. */
export type PathItem = {
  readonly name: string;
  readonly text: string | null;
  readonly tagText?: string | undefined;
  /** Set for an item with a drop-down; without `items` its drop-down is not told. */
  readonly dropDown?: boolean | undefined;
  readonly items?: readonly PathItem[] | undefined;
};

/** A menu item of the inventory: an item of a path with the class that declares it. */
export type MenuNode = Omit<PathItem, "items"> & { readonly class: string; readonly items?: readonly MenuNode[] | undefined };

/** The texts an item can show: its designer's and its tag's, without accelerator ampersands. */
export function menuTexts(item: PathItem): string[] {
  const texts = [item.text, item.tagText].flatMap((text) => (text === null || text === undefined ? [] : [withoutAccelerators(text)]));
  return [...new Set(texts)].filter((text) => text !== "");
}

/** Whether a path can name an item of a menu: it has a text, and no other item of the menu has any of its texts. */
export function isTold(level: readonly PathItem[], item: PathItem): boolean {
  const texts = menuTexts(item);
  return texts.length > 0 && texts.every((text) => level.filter((other) => menuTexts(other).includes(text)).length === 1);
}

/** The items a path goes through, from the menu it starts in; null when a part names no item that can be told. */
export function walkPath<Item extends Omit<PathItem, "items"> & { readonly items?: readonly Item[] | undefined }>(level: readonly Item[], parts: readonly string[]): Item[] | null {
  const walked: Item[] = [];
  let menu: readonly Item[] | undefined = level;
  for (const part of parts) {
    const found: Item | undefined = menu?.find((item) => menuTexts(item).includes(part));
    if (found === undefined || !isTold(menu!, found)) return null;
    walked.push(found);
    menu = found.items;
  }
  return walked;
}

/** Where the items of one menu are declared: a class and the strip, menu or item that holds them. */
type Holder = { readonly owner: InventoryClass; readonly parent: string };

function itemsOf({ owner, parent }: Holder): InventoryControl[] {
  return owner.controls.filter((control) => control.formsType === "ToolStripMenuItem" && control.parent === parent);
}

/**
 * One menu as WinForms merges it: its own items, and those a merged strip adds. A merged item with the `MergeAction`
 * `MatchOnly` adds its drop-down to the own item with its text and never shows itself; every other merged item is one of
 * its own. Null when the code can write an item's text.
 */
function levelOf(own: readonly Holder[], merged: readonly Holder[]): MenuNode[] | null {
  const entries = own.flatMap((holder) => itemsOf(holder).map((control) => ({ owner: holder.owner, control, added: [] as { owner: InventoryClass; control: InventoryControl }[] })));
  for (const holder of merged) {
    for (const control of itemsOf(holder)) {
      if (control.mergeAction !== "MatchOnly") {
        entries.push({ owner: holder.owner, control, added: [] });
        continue;
      }
      const texts = menuTexts(control);
      const matched = entries.filter((entry) => menuTexts(entry.control).some((text) => texts.includes(text)));
      if (matched.length === 1) matched[0]!.added.push({ owner: holder.owner, control });
    }
  }
  if (entries.some((entry) => entry.control.codeText === true || entry.added.some((other) => other.control.codeText === true))) return null;
  return entries.map(({ owner, control, added }): MenuNode => {
    const dropDown = control.dropDown === true || added.some((other) => other.control.dropDown === true);
    const items = dropDown
      ? levelOf([{ owner, parent: control.name }], added.map((other) => ({ owner: other.owner, parent: other.control.name })))
      : null;
    return {
      class: owner.name, name: control.name, text: control.text,
      ...(control.tagText === undefined ? {} : { tagText: control.tagText }),
      ...(dropDown ? { dropDown } : {}),
      ...(items === null ? {} : { items }),
    };
  });
}

/**
 * The menu a path on a control starts in: a menu strip's, merged with the strips of the shown form, or the items of the
 * control's context menus, any of which the control may open.
 */
export function rootMenu(owner: InventoryClass, control: InventoryControl, form: InventoryClass | null): MenuNode[] {
  if (control.formsType === "MenuStrip") {
    const merged = form === null || form.name === owner.name
      ? []
      : form.controls.filter((entry) => entry.formsType === "MenuStrip").map((strip) => ({ owner: form, parent: strip.name }));
    return levelOf([{ owner, parent: control.name }], merged) ?? [];
  }
  const menus = menusOf(control).map((menu) => levelOf([{ owner, parent: menu }], []));
  return menus.some((menu) => menu === null) ? [] : menus.flatMap((menu) => menu!);
}

/** The own items of one context menu; none when the code can write an item's text. */
export function menuItems(owner: InventoryClass, menu: string): MenuNode[] {
  return levelOf([{ owner, parent: menu }], []) ?? [];
}

/** The items of a menu a path can name, each with the items of its drop-down it can name, if it has any such. */
export function toldItems(level: readonly MenuNode[]): MenuNode[] {
  return level.filter((item) => isTold(level, item)).map(({ items, ...item }) => {
    const below = toldItems(items ?? []);
    return below.length > 0 ? { ...item, items: below } : item;
  });
}

/** The items a path goes through and, for a path of a context menu, that menu; a menu strip's path has none. */
export type ResolvedPath = { readonly items: readonly MenuNode[]; readonly menu: string | null };

/** The items `path` names from a control of `owner`, while `form` is shown; null when they cannot be told. */
export function resolveMenuPath(owner: InventoryClass, control: InventoryControl, form: InventoryClass | null, path: string): ResolvedPath | null {
  const items = walkPath(rootMenu(owner, control, form), path.split(menuPathSeparator));
  if (items === null) return null;
  const menu = control.formsType === "MenuStrip" ? null : (owner.controls.find((entry) => entry.name === items[0]!.name)?.parent ?? null);
  return { items, menu };
}

/** How an action names an item: the class of its control, the controls that lead there and the path. */
export type MenuRoute = {
  readonly owner: string;
  /** A menu strip, or each control of the class with a context menu that the path starts in. */
  readonly controls: string[];
  readonly path: string;
  readonly strip: boolean;
};

/** The menu items, as `<Class>.<item>`, that paths can prove something of. */
export type MenuPathProofs = {
  /**
   * The items a capture after an `openMenu` can show: opened ones and those of their drop-downs, each with the item to open
   * for it, which is itself for one that opens.
   */
  readonly shown: ReadonlyMap<string, string>;
  /** The items whose drop-down an `openMenu` can open, which raises their `DropDownOpening`. */
  readonly openable: ReadonlyMap<string, MenuRoute>;
  /** The items an `invokeMenu` can invoke, which raises their `Click`. */
  readonly invocable: ReadonlyMap<string, MenuRoute>;
};

/** The control a walk over the menus starts at. */
type Start = { readonly owner: string; readonly control: string; readonly strip: boolean };

const proofsByInventory = new WeakMap<SourceInventory, MenuPathProofs>();

/** The form classes a fixture opens in, which merge their menu strips into the main window's. */
export function formClasses(inventory: SourceInventory): InventoryClass[] {
  const forms = new Set<string>(Object.values(originalApp().forms));
  return inventory.classes.filter((item) => forms.has(item.name));
}

/**
 * What paths can prove, computed once per inventory: from every menu strip of a window that is no such form, while each
 * form is shown, and from every control with a context menu. An inventory that records no drop-down gives nothing.
 */
export function menuPathProofs(inventory: SourceInventory): MenuPathProofs {
  const cached = proofsByInventory.get(inventory);
  if (cached !== undefined) return cached;
  const shown = new Map<string, string>();
  const openable = new Map<string, MenuRoute>();
  const invocable = new Map<string, MenuRoute>();
  const key = (node: MenuNode) => `${node.class}.${node.name}`;
  const route = (into: Map<string, MenuRoute>, node: MenuNode, start: Start, path: string) => {
    const known = into.get(key(node));
    if (known === undefined) into.set(key(node), { owner: start.owner, controls: [start.control], path, strip: start.strip });
    else if (known.owner === start.owner && known.path === path && !known.controls.includes(start.control)) known.controls.push(start.control);
  };
  const visit = (level: readonly MenuNode[], start: Start, above: readonly string[]): void => {
    for (const node of level) {
      if (!isTold(level, node)) continue;
      const items = node.items ?? [];
      const told = items.filter((item) => isTold(items, item));
      // The app translates its menus from their tags, so it shows the tag's text where there is one.
      const parts = [...above, node.tagText === undefined ? menuTexts(node)[0]! : withoutAccelerators(node.tagText)];
      const path = parts.join(menuPathSeparator);
      if (told.length > 0) {
        route(openable, node, start, path);
        shown.set(key(node), key(node));
        for (const item of told) if (!shown.has(key(item))) shown.set(key(item), key(node));
      } else if (node.dropDown !== true && !(start.strip && above.length === 0)) {
        route(invocable, node, start, path);
      }
      visit(items, start, parts);
    }
  };
  if (inventory.classes.some((item) => item.controls.some((control) => control.dropDown === true))) {
    const forms = formClasses(inventory);
    const names = new Set(forms.map((form) => form.name));
    for (const owner of inventory.classes) {
      for (const control of owner.controls) {
        if (control.formsType === "MenuStrip") {
          if (!names.has(owner.name)) {
            for (const form of forms) visit(rootMenu(owner, control, form), { owner: owner.name, control: control.name, strip: true }, []);
          }
        } else if (menusOf(control).length > 0) {
          visit(rootMenu(owner, control, null), { owner: owner.name, control: control.name, strip: false }, []);
        }
      }
    }
  }
  const proofs: MenuPathProofs = { shown, openable, invocable };
  proofsByInventory.set(inventory, proofs);
  return proofs;
}
