# Design

- **A folder for each slice.** GSD Path looks back only within one plan, and its way from a finished build to the next plan
  leads through its own publishing, which the harness does not use. A new folder starts free.
- **The goal's folder keeps the decisions.** It stays at the end of Decide. What a person agreed to is compared there, and
  every slice copies it.
- **GSD Path's own steps.** The slice passes the phases with GSD Path's commands, and its checks read the copied records
  again. No state is written by hand.
- **The start.** GSD Path ties a branch only to the newest commit of the default branch. The harness starts there and then
  sets the new branch, which has no work yet, to the accepted commit. A start that was interrupted does this again.
- **Answered questions.** Deciding takes a question that research answered out of the intent, and GSD Path's check of the
  research wants it there. The slice passes that check with the question put back, and gets the decided intent before the
  check of the decisions.
