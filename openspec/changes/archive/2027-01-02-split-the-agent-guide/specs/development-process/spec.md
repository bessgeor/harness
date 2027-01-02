## ADDED Requirements

### Requirement: The agent guide is short and names a guide for each part
`AGENTS.md` SHALL hold only what applies to every change, and a table that names, for each part of the harness, its guide in `docs/guide/` and the sections that guide holds. It SHALL have at most 16 000 characters and 200 lines. How a part works, and the rules for it alone, SHALL stand in that part's guide. `npm run ci:test` SHALL fail when `AGENTS.md` is longer, when a guide is missing in the table, or when the table names a guide or a section that does not exist.

#### Scenario: A part is described in the wrong place
- **WHEN** a change adds the description of a part to `AGENTS.md` and it has more than 16 000 characters
- **THEN** `npm run ci:test` fails and says to move it into the part's guide

#### Scenario: A guide nobody would find
- **WHEN** a change adds a file to `docs/guide/` and not to the table
- **THEN** `npm run ci:test` fails
