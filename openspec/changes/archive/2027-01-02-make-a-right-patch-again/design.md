# Design

## Decisions

- **Only the prompt changes.** The number of attempts and every check stay as they are, so a wrong patch made again costs at most the attempt that is there anyway, and cannot pass.
- **Once.** A patch that two attempts made is not made a third time, so a profile with more attempts does not spend them all on one patch. Tries of one attempt count as one, and a rejection at stage `deadline` does not count, since nothing judged the patch. An attempt of several tries carries the stage of one of them, so the stage of the try that made the patch decides.
- **The section is shared.** The plan, subtask and review prompts print it, too, so it says what a job does that makes only a part or only plans, and that a reviewer, who does not see the author's reason, does not refuse a patch only for its earlier rejection. What the reason shows the change to break stays a possible finding, so the review gets no looser.
- **No example of another cause.** The prompt does not say what such a cause could be: the job has to find it in the reason and the source.
- **Not in this change:** the pictures of the captures that rejected the patch. The retro asks for them, too. Today the reason names these captures, for the check with how much still differs. Pictures need a place in the sealed context and are a change of their own.
- Tests prove what the prompt says. Only a live run can show that a model uses it, and the retro's own count (the share of `no_patch`) that it helps.
