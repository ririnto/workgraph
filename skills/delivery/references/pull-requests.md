# Deliver a repository change

## Establish the destination

Confirm the repository, base branch, working branch and access for the requested operations.
An assignment to own delivery through merge includes verification, publication, review, integration, base readback and cleanup of task-owned resources.
Use that authorization without asking again at each step.
Respect narrower requests such as review only or prepare a PR for a human to merge.
Write access and passing checks alone grant no authority to merge, publish to a fork, deploy or change credentials.

Work on a separate branch for a pull request.
Reuse the existing request for the same change.
Split work only where each part can be verified and integrated independently.

## Check the candidate

Inspect the complete diff against the named base, including incoming changes, staged and unstaged edits, and untracked files.
Keep unrelated changes out of the publication.
Review the outgoing files, commit text and PR description for secrets and private details before publishing.
Use repository-relative paths and portable examples.

Test the proposed integration against its current base through the affected consumers.
Record the head, base and tested tree so a reviewer can identify what passed.
Summarize the reason, behavior, checks and material limits in the PR.

## Review and integrate

Give reviewers the candidate, acceptance criteria, affected consumers and verification evidence.
Verify findings against source or a reproduction.
Fix confirmed defects on the same branch and explain any rejected or deferred finding.
Refresh checks and review where a changed head or base invalidates earlier evidence.
Keep independent technical review distinct from required human approval.

Resolve acceptance blockers and satisfy repository checks, protections and approvals.
Use the repository's normal merge path for the reviewed head when authorized.
If the change enters a queue, wait for the merge result before reporting it merged.
For a publication-only request, leave the branch and PR available for the next owner.

## Read back and clean up

Verify the merge on the intended remote branch.
In a clean checkout of that branch, synchronize with `git pull --ff-only`.
Preserve local changes or divergence and verify the remote result separately if synchronization is blocked.

Compare the merged tree with the tested integration, including after squash or rebase.
If the base advanced, confirm ancestry and inspect later changes that affect the result.
Repeat the relevant user action on the integrated version.

Retire only task-owned branches and worktrees after checking their current tips, active users and any uncommitted or unique content.
Confirm source and required evidence survive removal, including files outside Git and worktrees the host may remove on exit.
Read back the remaining refs and worktrees and explain any resource retained for recovery or ongoing use.
