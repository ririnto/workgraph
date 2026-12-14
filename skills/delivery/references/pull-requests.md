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

## Open the pull request

Commit and push normally.
If a local hook fails, try to fix the cause first.
If that failure alone prevents preserving the change in a PR, inspect every check the failed command would skip.
Proceed only with explicit authorization, a completed exposure review and confirmation that every skipped check is local, non-security validation.
Retry only the failed step once on the task branch with `git commit --no-verify` or `git push --no-verify`.
Leave hooks and settings intact.
Never bypass required approvals, hook trust, authentication, secret scanning, GitGuardian, branch protections or other security controls.
Record the exact failure and skipped checks in the PR.
Fix the cause, rerun those checks and record passing results before merging.

Open a complete candidate **Ready for review**.
Use **Draft** only for unfinished work and mark it ready when complete.
Confirm `isDraft` is `false` before requesting review.

## Review and integrate

Give reviewers the candidate, acceptance criteria, affected consumers and verification evidence.
Verify findings against source or a reproduction.
Fix confirmed defects on the same branch and explain any rejected or deferred finding.
Refresh checks and review where a changed head or base invalidates earlier evidence.
Keep independent technical review distinct from required human approval.

Fix deterministic failures at their source.
If a failure was transient and the inputs remain valid, retry only the failed workflow or jobs when authorized.
On GitHub, `gh run rerun RUN_ID --failed` also reruns dependent jobs.
Before retrying a release, check publication receipts and other side effects.
Do not resubmit if publication succeeded or the release process prohibits retries.

Resolve acceptance blockers and satisfy repository checks, protections and approvals.
Use the repository's normal merge path for the reviewed head when authorized.
Consider a squash merge when the repository supports it and the commits form one logical change.
Preserve meaningful independent history and never rewrite a shared branch.
If the change enters a queue, wait for the merge result before reporting it merged.
For a publication-only request, leave the branch and PR available for the next owner.

## Read back and clean up

Verify the merge on the intended remote branch.
In a clean checkout of that branch, synchronize with `git pull --ff-only`.
Preserve local changes or divergence and verify the remote result separately if synchronization is blocked.

Verify that the merged tree on the base branch matches the tested integration tree for every merge strategy.
If the base advanced, confirm ancestry and inspect later changes that affect the result.
Repeat the relevant user action on the integrated version.

Check ownership, current tips, active users and any uncommitted or unique content before cleanup.
Preserve source and required evidence, including files outside Git and worktrees the host may remove on exit.
After merge, retire only the task's unused worktrees and delete its branch locally and remotely unless work continues on it.
Confirm local and remote deletion, check the remaining worktrees and explain any resource retained for recovery or ongoing use.
