# Verification

The loop checked the change before it committed this:

- The program compiles with it.
- The new tests (`parity/tests/Parity.Tests/PointerActionsTests.cs`, `workflow/tests/pointer-actions.test.ts`) pass with the change and not without it.
- The changed capture tool used the ability on both real apps: every action succeeded, the original app looked different after it, and the unchanged tool did not pass the same trial:

```text
{
"case": "career-Skull Carver - career",
"actions": [
{
"type": "selectTab",
"name": "Street Gear"
},
{
"type": "selectTab",
"name": "Lifestyle"
},
{
"type": "waitFor",
"label": "Selected Lifestyles"
},
{
"type": "pointerClick",
"control": "treLifestyles",
"item": "Puyallup bolthole - Carbonado mine squat"
},
{
"type": "wait",
"milliseconds": 500
},
{
"type": "capture",
"name": "before"
},
{
"type": "doubleClick",
"control": "treLifestyles",
"item": "Downtown Telestrian inn sub-pent"
},
{
"type": "wait",
"milliseconds": 1000
},
{
"type": "capture",
"name": "after"
}
]
}
```

- Both apps looked the same in that trial.
- The coverage counts 1 of its 55 planned items as reached by that trial.
- Its window tests passed on the loop's machine.
- A reviewer approved it after 1 revision.
- Found the cause: claude-opus-5-6.
- Wrote the change and its test: claude-sonnet-5-6.
- Reviewed it: claude-opus-5-6.

## Unverified

- All other tests: CI runs them on the pull request.
- The ability in the loop's own cases: its next runs are the first.
