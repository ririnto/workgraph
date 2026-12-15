# Project ownership and checkouts

If the user selects a host or project thread, verify the active thread there and confirm it can reach the intended checkout.
A saved project records a location and a task subagent handles a bounded assignment.
Resume the existing owner without interrupting unrelated work or starting a second owner.

Check the repository root, branch, commit and local changes from the owner's checkout with `git rev-parse --show-toplevel HEAD` and `git status --short --branch`.
After a pause, context compaction or handoff, reconcile the latest request with the original goal, corrections and remaining constraints.
Compare the owner's scope and checkout with open PRs and what already works on `main`.
If they disagree, preserve existing changes, investigate the discrepancy and continue only confirmed, unfinished work you own.

Give each shared resource one writer and isolate concurrent edits.
Before transferring ownership, confirm that the previous writer has stopped and the new owner can reach the changes and verification evidence.

Reuse a suitable checkout.
When isolation requires a worktree, prefer the host's worktree manager and verify the resulting checkout.
If managed creation is required but unavailable, report the limitation and pause only the dependent work.
Do not substitute a manual worktree in that case.

Keep the owner available for pending follow-ups.
When the assignment ends, retire only its resources under the [cleanup checks](pull-requests.md#read-back-and-clean-up).
