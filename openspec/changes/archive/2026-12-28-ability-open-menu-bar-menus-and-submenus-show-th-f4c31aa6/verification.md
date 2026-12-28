# Verification

The loop checked the change before it committed this:

- The program compiles with it.
- The new tests (`parity/tests/Parity.Tests/MenuPathTests.cs`, `workflow/tests/menu-paths.test.ts`) pass with the change and not without it.
- The changed capture tool used the ability on both real apps: every action succeeded, the original app looked different after it, and the unchanged tool did not pass the same trial:

```text
{
"case": "career-Skull Carver - career",
"actions": [
{
"type": "selectTab",
"name": "Vehicles & Drones"
},
{
"type": "openMenu",
"control": "cmdAddVehicle",
"item": "Gear"
},
{
"type": "invokeMenu",
"control": "menuStrip",
"item": "Special > Re-apply Improvements"
},
{
"type": "answerMessageBox",
"button": "No"
},
{
"type": "capture",
"name": "before"
},
{
"type": "openMenu",
"control": "menuStrip",
"item": "Special"
},
{
"type": "capture",
"name": "after"
}
]
}
```

- Both apps looked the same in that trial.
- The coverage counts 8 of its 84 planned items as reached by that trial.
- Its window tests passed on the loop's machine.
- A reviewer approved it after 3 revisions.
- Found the cause: claude-opus-5-6.
- Wrote the change and its test: claude-sonnet-5-6.
- Reviewed it: claude-opus-5-6.

## Unverified

- All other tests: CI runs them on the pull request.
- The ability in the loop's own cases: its next runs are the first.
