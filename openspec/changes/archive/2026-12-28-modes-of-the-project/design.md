# Design

- **Read both forms.** The project's case files and the harness change at different times on the PC. Both readers (C# and TypeScript) gather `<mode>Actions` lists into `modeActions` before they check the file. The rule holds for any mode name, so it names none of Chummer's.
- **The registry's case file.** It is compared with its rendering. One rendered before, with an empty list for each mode, counts as today's rendering; one with actions in such a list does not. The next discovery that adds cases writes the new form.
- **No check gets more forgiving.** A file's own mode is still held against the declared one. Several modes without `savedMode` are refused by the adapter and by the capture runner. A mode the adapter does not name is refused where the two names stood before. A missing list used to refuse the file; it now does when an entry needs it.
- **Mode as a pattern in the contracts.** The generated readers do not check patterns, so the case file loader checks the name itself.
- **`ScenarioActionSchema` in a file of its own**, since the adapter needs it and the registry's document now needs the adapter.
