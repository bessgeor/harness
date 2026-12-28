## ADDED Requirements

### Requirement: A case file declares menu actions by their path
`parity-cases.schema.json` SHALL list the action types `openMenu` and `invokeMenu`, each with a `control` and an `item` that is a path of menu item texts joined with ` > `, and `parity-capture-timing.schema.json` SHALL list both as operations. The loader SHALL fail, naming the action, when one of them lacks a field or has another one, when its `control` or `item` holds `=`, which the action's record uses to separate them, or when a part of its path is empty. A case file without these actions SHALL stay valid and mean the same.

#### Scenario: An empty part
- **WHEN** an `openMenu` has the item `Special > `
- **THEN** loading fails naming the action

#### Scenario: The record of an action
- **WHEN** a side performs `invokeMenu` on `menuStrip` with `Special > Re-apply Improvements`
- **THEN** its record reads `invokeMenu:menuStrip=Special > Re-apply Improvements`
