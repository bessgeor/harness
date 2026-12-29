## ADDED Requirements

### Requirement: A case file declares presses of keys
`parity-cases.schema.json` SHALL list the action type `pressKey`, with a `control` and an `item` that is the key, and `parity-capture-timing.schema.json` SHALL list it as an operation. The loader SHALL fail, naming the action, when it lacks a field or has one it does not take, when its `control` holds `=`, which the action's record uses to separate it from the key, when its `control` or `item` is blank, or when its `item` is not exactly `Delete`, `Up`, `Down`, `Escape` or `Space`. A case file without this action SHALL stay valid and mean the same.

#### Scenario: A key that is not pressed
- **WHEN** a `pressKey` has the item `Enter` or `delete`
- **THEN** loading fails naming the action and the five keys

#### Scenario: The record of a key
- **WHEN** a side performs `pressKey` on `treGear` with `Delete`
- **THEN** its record reads `pressKey:treGear=Delete`
