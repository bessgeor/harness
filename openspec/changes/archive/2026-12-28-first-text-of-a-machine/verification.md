# Verification

On fresh `windows-2025` machines of GitHub, with the original taken live, in the case whose karma chart differed. "Equal" means
that no pixel of any picture differs.

| Before the first launch | First launch against the next one |
|---|---|
| nothing (3 machines), the same with only that picture taken, a case without a chart, 8 minutes of idling | the letter K differs in 4 pixels, on all 6 |
| rotated text drawn by a script (2 machines), a chart drawn by a script (2) | equal, on all 4 |

- On two of those machines the original was launched 20 times: only the first launch differed. Repainting the window changes nothing.
- As built, with `npm run remote:answer` and the app built there from ChummerGenSR4 f6c2b44d (run 52355144431 of ChummerGenSR4): the cases
  `career-Шпала - карьера` and `career-mage_optional_career` are equal in every picture. The machine's environment is the same as before.
- The first attempt (run 52352638790) ended with a setup error, as a failing script should: it named the font in a way PowerShell refuses.
- `npm run workflow:typecheck`, `npm run openspec:validate` and the tests of `remote-desktop` pass.
