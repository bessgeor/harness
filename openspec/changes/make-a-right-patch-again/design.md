# Design

## Decisions

- **Only the prompt changes.** The number of attempts and every check stay as they are, so a wrong patch made again costs at most the attempt that is there anyway, and cannot pass.
- **Once.** A patch that two attempts made is not made a third time, so a profile with more attempts does not spend them all on one patch.
- **No example of another cause.** The prompt does not say what such a cause could be: the job has to find it in the reason and the source.
- **Not in this change:** the pictures of the captures that rejected the patch. The retro asks for them, too. Today the reason names these captures, for the check with how much still differs. Pictures need a place in the sealed context and are a change of their own.
- Tests prove what the prompt says. Only a live run can show that a model uses it, and the retro's own count (the share of `no_patch`) that it helps.
