# Design

## Decisions

- **Word for word.** Nothing is shortened or dropped, so a review only has to look at the new text of `AGENTS.md`. Much in the guides is also told by the specs; to take that out is a change of its own, guide by guide.
- **Plain files with a table, not nested `AGENTS.md` files or `.claude/rules/`.** A part's code lies in several folders, and the C# and TypeScript sides of one part in two trees. Claude Code loads a nested file only after it opened a file there; the loop's own jobs and Codex don't do so at all. A table works for all of them.
- **A few rules stand twice**, short in `AGENTS.md` and in full in a guide: those that do harm when somebody breaks them without having opened the guide.
- **The harness's own jobs are not touched.** They run without the instructions of the repository. Some are told that `AGENTS.md` describes how the program is meant to work; it still does, by naming the guide to open. So no prompt changes its version.
- **A limit, or it grows back.** The new file has room for a third more.
- **The hash of the canonical executable stays in `AGENTS.md`**, where a C# test compares it.
