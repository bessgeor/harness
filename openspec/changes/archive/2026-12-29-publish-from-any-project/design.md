# Design

- The stand-in (`workflow/tests/stand-in-github.ts`) takes the place of the program `gh` alone. Git's own commands run
  as they are, against a bare repository. It refuses a merge whose head it did not see pass, as a protected branch does.
- A GitHub server for tests was looked for: Gitea and Forgejo run locally, but `gh` does not speak to them, and they
  would be a further program to install in CI. The existing fake of `publication-fixtures.ts` answers inside the test's
  process and runs no checks, so it stays for the cases of single rules.
- Whether there is an original is asked of the adapter, as everywhere else.
