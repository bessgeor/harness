# Verification

The loop checked the change before it committed this:

- The program compiles with it.
- The new tests (`parity/tests/Parity.Tests/CloseDialogTests.cs`, `workflow/tests/menu-dialogs.test.ts`) pass with the change and not without it.
- The changed capture tool used the ability on both real apps: every action succeeded, the original app looked different after it, and the unchanged tool did not pass the same trial:

```text
{
"case": "build-rigger",
"actions": [
{
"type": "invokeMenu",
"control": "menuStrip",
"item": "Tools > Options"
},
{
"type": "wait",
"milliseconds": 1000
},
{
"type": "capture",
"name": "before"
},
{
"type": "closeDialog"
},
{
"type": "invokeMenu",
"control": "menuStrip",
"item": "Special > Change BP/Avail Limit"
},
{
"type": "capture",
"name": "after"
}
]
}
```

- Both apps looked the same in that trial.
- The coverage counts 44 of its 358 planned items as reached by that trial.
- Its window tests passed on the loop's machine.
- A reviewer approved it.
- Found the cause: claude-opus-5-6.
- Wrote the change and its test: claude-sonnet-5-6.
- Reviewed it: claude-opus-5-6.

## Unverified

- All other tests: CI runs them on the pull request.
- The ability in the loop's own cases: its next runs are the first.
