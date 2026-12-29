# Verification

The loop checked the change before it committed this:

- The program compiles with it.
- The new tests (`parity/tests/Parity.Tests/KeyActionsTests.cs`, `workflow/tests/key-actions.test.ts`) pass with the change and not without it.
- The changed capture tool used the ability on both real apps: every action succeeded, the original app looked different after it, and the unchanged tool did not pass the same trial:

```text
{
"case": "career-facemage_Sam_career",
"actions": [
{
"type": "selectTab",
"name": "Spells and Spirits"
},
{
"type": "waitFor",
"label": "Selected Combat Spells"
},
{
"type": "selectItem",
"control": "treSpells",
"item": "Influence"
},
{
"type": "capture",
"name": "before"
},
{
"type": "pressKey",
"control": "treSpells",
"item": "Delete"
},
{
"type": "capture",
"name": "after"
}
]
}
```

- Both apps looked the same in that trial.
- The coverage counts 1 of its 54 planned items as reached by that trial.
- Its window tests passed on the loop's machine.
- Revised for CI refused 2df9e93.
- A reviewer approved it.
- Found the cause: claude-opus-5-6.
- Wrote the change and its test: claude-sonnet-5-6.
- Reviewed it: claude-opus-5-6.

## Unverified

- All other tests: CI runs them on the pull request.
- The ability in the loop's own cases: its next runs are the first.
