# Verification

- A script compared the old `AGENTS.md` with the new files: each of its 276 lines that are not empty stands in the new `AGENTS.md` or in one guide, as often as before, and none in both.
- `AGENTS.md` had 165,883 bytes and has 11,564.
- `node --test ci/test/*.test.mjs` on Linux, without the packages installed: 57 pass, none fails, 1 is skipped because no project is there. Two trials fail as they should: an extra file in `docs/guide/`, and `AGENTS.md` with 5,000 characters more, which names the limit.
- Searched for `AGENTS.md` and the names of its sections outside the archive: `README.md` and a comment in `ci.yml` were corrected, the spec on capturing is with this archive.
- Pull request 72, commit 57d40d73: `plan` (which runs `npm run ci:test`), `specs` (`npm run openspec:validate`), `tools` (which compares the canonical hash in `AGENTS.md`), `typecheck`, the four `workflow` jobs and the others pass.
- An independent review of the new text found ten problems, all fixed.

## Unverified

- What a session saves. By size it is about 35,000 to 40,000 tokens at its start; no session was measured.
- Whether sessions open the guide of the part they change. The next pull requests show it.
- `npm run openspec:validate` was not run before the local commits, since the packages are not installed here. CI ran it.
