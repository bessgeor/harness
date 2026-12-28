# Design

- One function answers what may run here, for all places that take a program in. When the newest commit may not, it answers
  with an older one, at the least the one the checkout holds, so every caller can go on.
- **An equal tree is not enough.** A merge often has the content of its pull request's last commit, whose CI passed. That run
  may have skipped jobs, and the exception would be one more rule to get wrong. A wait costs minutes.
- **After a failure** the newer commit is named as what the loop waits for. The supervisor's rule for open proposals then
  applies: it goes on once for each kind of failure, and asks every ten minutes when the same one comes back.
- **CI refused the commit:** the default branch may stay so for long. Repairs and abilities then start from the program here.
  A failure that a merged repair answers already is not paid for twice.
- A commit that changes nothing of the program is not asked for, since nothing of it runs.
- At most ten commits are asked for in one look. A newer push cancels the CI run of an older one, which then counts as not
  passed.
- Tools are still made from the newest commit: they don't run here, and CI checks them.
