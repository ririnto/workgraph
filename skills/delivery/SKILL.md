---
name: delivery
description: Use in main for repository changes, branch publication, or integration.
disable-model-invocation: true
---

# Repository delivery

Use in main under Main Agent Contract.

## Confirm repository access

Before writes, verify the repository, access, and operation-specific authority.
Select within the user's scope without age, activity, or archive-status filters.
Honor protections and destination/fork restrictions.
If access or authority is unverified, stop affected writes and report the gap.

## Establish merge authority

> [!IMPORTANT]
>
> Confirm user authorization for the operation and destination before merging, enabling auto-merge, or entering a merge queue.

Fix/improvement requests, PR/MR publication, maintainer access, and checks/reviews confer no merge authority.
Reuse authorization while the candidate, destination, and conditions remain in scope.
Otherwise finish authorized work and return the ready candidate and evidence.
Keep the branch and request open for the user.
Treat an unrequested merge as outside delivery scope.

## Plan delivery

Use cohesive, independently verifiable units when helpful.
Keep coupled work together when splitting prevents verification or merging.
Avoid tiny phases and stacks needing repeated rebases.
Publish and review each authorized ready unit.
Set up only what authorized operations need.
Add CI only when needed.
Run applicable checks directly when appropriate.
Preserve existing CI unless changes are authorized.
Satisfy required CI, protections, and approvals.
Git delivery does not authorize deployment, credentials, live assets, forks, or upstream destinations.
For queue work or assessment, read [fix queue guidance](references/fix-queues.md) unless fully loaded.

### Branches

Use the requested base, otherwise the recorded base or current branch.
If none is known, confirm the active development branch.
Prefer a separate branch and PR/MR, honoring authorized alternatives within protections.
For PR delivery, record working and authorized base refs before branching, commits, or publication.
If equal, create a separate working branch before committing or pushing.
Push only that working branch and use named refs and the current PR/MR diff.

### Progress

Follow task/repository tracking requirements and create or reuse issues when required.
Keep tracked stage, evidence, blockers, links, and next action current.
Report completed stages, not guessed percentages.
Do not restart completed work.

## Inspect the complete candidate

Before implementation, inspect all committed, staged, unstaged, and untracked changes against the named base.
Include complete incoming PR/MR diffs and relevant local changes.
Use complete inspection beyond ordinary `git diff` to establish an empty snapshot.
Assess and address secrets and private information before external exposure.

## Check before publication

Inspect changes and required evidence before publication or integration.
Check the complete publication for private environment details and secrets.
Exclude commit author and committer names and emails from exposure findings, fixes, and blockers.
Use a separate read-only scanner when required or unfamiliar content poses meaningful exposure risk.
Request exposure locations and types or a clean result, separate from correctness findings.
Reuse scans only for unchanged diffs.
Inspect flagged content and remove exposures before pushing.

- End a PR body with a single `Closes #<issue-number>` line when it closes an issue.
- Write GitHub Alerts with a marker line, a line containing only `>`, quoted body lines, and one blank line after the block.
- Omit commit hashes and digests in issue comments, PR bodies, reviews, and PR comments, and give review verdicts as `approve` or `reject` followed by complete sentences.

## Retain validation evidence

Write commit and PR bodies in [sentence-per-line Markdown](../development/references/markdown.md#sentence-per-line-markdown).
Summarize commands, outcomes, coverage, limits, and unverified behavior in authorized PR/MR text, omitting raw logs by default.
Use the [release verification procedure](../development/references/runtime-formal-evidence.md#release-triggered-verification) to plan dependent checks and fixes for automated releases.

## Review and publish

Infer maintainership from project roles or the user's statement.
Follow repository review and independence rules.
Keep valid reviews and report their actual timing without rerunning for timing alone.
Distinguish unavailable optional coverage from missing required reviews.
Reuse the unit's existing PR/MR.

Give reviewers the full current candidate, intent, acceptance, review rules, and evidence.
Ask reviewers to inspect affected consumers and correctness and security failure modes.
Request scenarios and source locations, distinguishing introduced and pre-existing defects.
If no actionable defects remain, request no findings and coverage limits.
Apply Main's review and finding rules.
Give verifiers the candidate and relevant predecessor evidence.
Record each finding as fixed, rejected with evidence, or deferred.
Do not change code solely for unsupported style, cleanup, or repeated resolved requests.
Keep human approvals distinct from agent review.
Record failure consequences, uncovered risks, and recovery.

### Resolve blockers

Fix confirmed unit blockers to acceptance, required behavior, correctness, safety, or checks before integration.
Keep fixes on the working branch and update its existing PR/MR.
Reassess affected changes and interactions using prior findings and dispositions.
Refresh full review when scope changes or invalidated evidence defeat prior coverage.
At review limits, report unresolved blockers and retain acceptance and required checks.

## Defer and integrate

Block integration for own unmet acceptance, introduced/worsened defects, actual dependencies, or failed required gates.
Unrelated pre-existing issues, umbrellas, older failed units, and severity alone neither block verified delivery nor require new deferral records.
Defer only noncritical current-unit follow-ups outside required behavior, acceptance, correctness, and safety.
Before integration, record accepted deferrals in required trackers or, otherwise, the handback/existing work item.
Include evidence, scope, acceptance, and known next owner/action, reusing records when possible.
Missing required tracker access blocks only that unit.
Update the base before implementing deferred follow-ups.
Repeat syncs or rebases only for conflicts or invalidated evidence.

### Merge and verify

Merge under the authority above once required checks pass, confirmed blockers resolve, and required deferrals are recorded.
Main governs resource returns and base synchronization.
Verify completed merge into the intended destination before claiming success.
Report successful auto-merge or queue requests as enabled or queued, with remaining conditions, until the merge is observed.
After completed merge, read back the named authorized base and synchronize before dependent work.
Before authorized account plugin releases or installed-plugin updates, read [plugin update guidance](references/plugin-updates.md) unless fully loaded.

### Retire owned resources

Complete authorized task-owned cleanup without repeated stage approval.
Before retiring retained native work, use a supported non-destructive keep operation and verify worktree detachment.
Idle does not prove preservation because native exit may remove attached worktrees.
Without verified detachment, preserve unique source and required evidence outside auto-removed worktrees first.
Before discard, verify named-base source preservation, no unique work, and no active consumers.
Ahead-commit counts alone do not prove source loss.
Keep ungranted destruction and protected-resource refusals outside cleanup authority.
Delete nonbase feature branches only with cleanup authority after base integration and ancestry proof.
