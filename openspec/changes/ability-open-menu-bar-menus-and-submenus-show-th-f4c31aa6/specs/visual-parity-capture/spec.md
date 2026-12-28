## ADDED Requirements

### Requirement: Menu bar menus and submenus open by a path of texts
An `openMenu` and an `invokeMenu` action SHALL name a `control` and an `item`, the path: the texts of menu items without accelerator ampersands, joined with ` > `. The control SHALL be a menu strip, which UI Automation reports as a menu bar and whose own items the path starts at, or else a control with a context menu, which opens as for `contextMenu` and whose items the path starts at. The items of a strip or menu on a path SHALL be those MSAA reports for its window by index, so that a hidden item does not end the list as it can end UI Automation's walk from one item to the next. An item has a drop-down when MSAA reports children for it or its UI Automation element offers the expand pattern, and no item is pressed to find that out. Each item on the way that has one SHALL be opened by its MSAA default action, and its drop-down is the new visible top-level window that holds menu items. Neither action SHALL move the pointer or press Alt. An action SHALL fail when a part names no item of its menu or several, listing the items the menu has, without the paths of files; when an item is disabled or off screen; when a drop-down does not open within 5 s; or when a menu or a selected item of the strip is still on screen after it was closed. On every failure the runner SHALL close what the action opened.

Menus SHALL be closed with Escape, once for each that is still open, innermost first, and after a strip once more only while an item of the strip has the keyboard focus. No Escape SHALL be pressed once another window is active than the one the menus were opened in.

An `openMenu` SHALL fail when the last item of the path has no drop-down. It SHALL read and picture every menu it opened as `contextMenu` without an `item` does, close them all with nothing invoked, and keep them for the next capture. That capture SHALL draw each menu over the window where it stood, also past the window's edge, and its recorded UI tree SHALL hold one `ControlType.Menu` node under the root for each, outermost first, with that menu's own items under it. Any other action but `wait` and `waitFor` SHALL forget the menus, and a capture SHALL fail when another window became active since they opened. A highlighted item of the strip is not pictured, since the menus are closed before the window is captured.

An `invokeMenu` SHALL invoke the last item of the path, so that a dialog it opens does not block the runner. It SHALL fail when that item has a drop-down or cannot be invoked, and on a menu strip when the path has one part only. It SHALL close a menu the item leaves open unless another window became active. While the same window stays active, it SHALL fail when the press opened a new menu, or a new window, which the next capture would not show.

#### Scenario: A drop-down of the menu bar is shown
- **WHEN** a case performs `openMenu` on `menuStrip` with `Special` and then captures
- **THEN** the picture shows the window with the drop-down drawn over it, the tree holds its menu and items, no item was invoked and no menu stays open

#### Scenario: A submenu of a context menu
- **WHEN** a case performs `openMenu` on a control with a context menu with the text of an item that has a drop-down
- **THEN** the next capture shows both menus, the context menu first

#### Scenario: An item of the menu bar is invoked
- **WHEN** a case performs `invokeMenu` on `menuStrip` with `Special > Re-apply Improvements`
- **THEN** that item is clicked once

#### Scenario: An item opens a window that is not modal
- **WHEN** `invokeMenu` invokes an item that shows a window and leaves the app's window active
- **THEN** the action is `failed`

#### Scenario: A disabled item
- **WHEN** the path names a disabled item
- **THEN** the action is `failed` and no menu stays open

#### Scenario: An item right on the strip
- **WHEN** `invokeMenu` on a menu strip has a path of one part
- **THEN** the action is `failed` and nothing is opened
