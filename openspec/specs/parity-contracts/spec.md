# parity-contracts Specification

## Purpose
Defines how data shared between the .NET parity tools and TypeScript tooling is specified once as JSON Schema and turned into checked-in, drift-checked code for both languages.

## Requirements

### Requirement: JSON Schema is the single source for cross-language data
Every file format that is read or written by more than one language SHALL be defined by a JSON Schema under `contracts/schemas/`. C# code (System.Text.Json) and TypeScript zod code SHALL be generated from those schemas with a pinned `quicktype` version and checked in under `contracts/generated/`. Generated files SHALL NOT be edited by hand.

#### Scenario: Regenerating produces the checked-in code
- **WHEN** a contributor runs `npm run contracts:generate` on a clean checkout
- **THEN** the files under `contracts/generated/` are unchanged

#### Scenario: Schema change without regeneration is caught
- **WHEN** a schema is edited and the generated code is not regenerated
- **THEN** `npm run contracts:check` names the stale files
- **AND** exits with a non-zero status

#### Scenario: Stray generated file is caught
- **WHEN** a file under `contracts/generated/` has no matching schema
- **THEN** `npm run contracts:check` names the extra file
- **AND** exits with a non-zero status

### Requirement: Every schema has a round-trip contract test
Each schema SHALL have an example document under `contracts/examples/`. A C# test SHALL deserialize it with the generated types and serialize it again, and a TypeScript test SHALL parse it with the generated zod schema and serialize it again. Both SHALL require the result to equal the example as a JSON value.

#### Scenario: Round-trip passes for an up-to-date schema
- **WHEN** the generated code matches the schemas
- **THEN** the C# and TypeScript round-trip tests pass for every schema

#### Scenario: Schema without an example fails the tests
- **WHEN** a schema has no example document
- **THEN** the contract tests fail and name the schema

### Requirement: C# readers reject invalid documents
C# code that reads a contract document SHALL reject missing required properties, unknown properties and explicit nulls for non-nullable properties, and SHALL name the offending file in the error. It SHALL NOT substitute defaults for invalid input.

#### Scenario: Unknown property
- **WHEN** a case file contains a property the schema does not define
- **THEN** loading fails with an error naming the file and the property

#### Scenario: Missing required property
- **WHEN** a case file omits a required property
- **THEN** loading fails with an error naming the file and the property

### Requirement: Generated C# and the tool sources keep one line-ending form
The parity tools' C# sources, project files, props, targets and solution, and the generated C# under `contracts/generated/csharp/`, SHALL have their line endings pinned to CRLF in `.gitattributes`, and the contract generator SHALL write generated C# with CRLF, so that every checkout compiles the same assemblies. `npm run contracts:check` SHALL compare generated C# byte for byte and generated TypeScript ignoring line endings, and SHALL name a C# file whose line endings differ as stale. `npm run contracts:test` SHALL cover that check.

#### Scenario: Generated C# with LF endings
- **WHEN** a generated C# file holds LF line endings and its content is otherwise current
- **THEN** `npm run contracts:check` names the file as stale
- **AND** exits with a non-zero status

#### Scenario: Generated TypeScript with CRLF endings
- **WHEN** a generated TypeScript file holds CRLF line endings and its content is otherwise current
- **THEN** `npm run contracts:check` passes

#### Scenario: Regenerating keeps the pinned endings
- **WHEN** a contributor runs `npm run contracts:generate` on a clean checkout
- **THEN** the generated C# files hold CRLF line endings and `git diff` shows no change

### Requirement: A case file declares menu actions by their path
`parity-cases.schema.json` SHALL list the action types `openMenu` and `invokeMenu`, each with a `control` and an `item` that is a path of menu item texts joined with ` > `, and `parity-capture-timing.schema.json` SHALL list both as operations. The loader SHALL fail, naming the action, when one of them lacks a field or has another one, when its `control` or `item` holds `=`, which the action's record uses to separate them, or when a part of its path is empty. A case file without these actions SHALL stay valid and mean the same.

#### Scenario: An empty part
- **WHEN** an `openMenu` has the item `Special > `
- **THEN** loading fails naming the action

#### Scenario: The record of an action
- **WHEN** a side performs `invokeMenu` on `menuStrip` with `Special > Re-apply Improvements`
- **THEN** its record reads `invokeMenu:menuStrip=Special > Re-apply Improvements`

### Requirement: A case file declares presses of the mouse
`parity-cases.schema.json` SHALL list the action types `pointerClick`, with a `control` and an optional `item`, and `doubleClick`, with a `control` and an `item`, and `parity-capture-timing.schema.json` SHALL list both as operations. The loader SHALL fail, naming the action, when one of them lacks a field it needs or has one it does not take, when its `control` holds `=`, which the action's record uses to separate it from the item, or when its `control` or a given `item` is blank. An `item` MAY hold `=`. A case file without these actions SHALL stay valid and mean the same.

#### Scenario: A double click without item
- **WHEN** a `doubleClick` has no `item`
- **THEN** loading fails naming the action

#### Scenario: The record of a press
- **WHEN** a side performs `pointerClick` on `treGear` with `Commlink` and on `imgNotes` without item
- **THEN** its records read `pointerClick:treGear=Commlink` and `pointerClick:imgNotes`

### Requirement: A case file declares presses of keys
`parity-cases.schema.json` SHALL list the action type `pressKey`, with a `control` and an `item` that is the key, and `parity-capture-timing.schema.json` SHALL list it as an operation. The loader SHALL fail, naming the action, when it lacks a field or has one it does not take, when its `control` holds `=`, which the action's record uses to separate it from the key, when its `control` or `item` is blank, or when its `item` is not exactly `Delete`, `Up`, `Down`, `Escape` or `Space`. A case file without this action SHALL stay valid and mean the same.

#### Scenario: A key that is not pressed
- **WHEN** a `pressKey` has the item `Enter` or `delete`
- **THEN** loading fails naming the action and the five keys

#### Scenario: The record of a key
- **WHEN** a side performs `pressKey` on `treGear` with `Delete`
- **THEN** its record reads `pressKey:treGear=Delete`
