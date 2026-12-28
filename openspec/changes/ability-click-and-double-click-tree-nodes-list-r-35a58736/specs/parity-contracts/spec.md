## ADDED Requirements

### Requirement: A case file declares presses of the mouse
`parity-cases.schema.json` SHALL list the action types `pointerClick`, with a `control` and an optional `item`, and `doubleClick`, with a `control` and an `item`, and `parity-capture-timing.schema.json` SHALL list both as operations. The loader SHALL fail, naming the action, when one of them lacks a field it needs or has one it does not take, when its `control` holds `=`, which the action's record uses to separate it from the item, or when its `control` or a given `item` is blank. An `item` MAY hold `=`. A case file without these actions SHALL stay valid and mean the same.

#### Scenario: A double click without item
- **WHEN** a `doubleClick` has no `item`
- **THEN** loading fails naming the action

#### Scenario: The record of a press
- **WHEN** a side performs `pointerClick` on `treGear` with `Commlink` and on `imgNotes` without item
- **THEN** its records read `pointerClick:treGear=Commlink` and `pointerClick:imgNotes`
