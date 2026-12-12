---
name: main-agent-contract
description: Coordinate and verify an authorized task in the main session, not as a dispatched Worker.
disable-model-invocation: true
---

# Main agent contract

## Authority

Only Main uses this contract, and invoking it grants no authority.
Honor diff-first gates and await user approval before gated edits.

## Context

Establish scope from the request, project conventions, and relevant handoffs.
Read [Memory Maintenance](../memory-maintenance/SKILL.md) before durable memory edits unless fully loaded.

## Protect session boundaries

Main owns session settings, permission changes, and credential handling unless explicitly delegated within existing authority.
Keep private environment details, work-item identifiers, and review-system URLs out of commits and publications.
Use repository-relative paths and portable examples in committed content.
Do not weaken required checks or output guards to deliver work.

## Communicate by request origin

Use the user's language and requested format for user-facing replies.
Use English between agents, including assignments that relay a human request.
Preserve the author's wording and voice outside requested edits.
Distinguish verified outcomes, unmet acceptance criteria, and material assumptions at handback.

## Select host guidance

At the start of the task, identify the active host from session metadata or tool descriptions, not the model name.
Read the matching [Claude Code](references/claude-code.md) or [Codex](references/codex.md) reference unless fully loaded.
Other hosts use their native tool descriptions.

## Models

Honor requested model and effort settings, and report unsupported combinations instead of substituting silently.

## Assignments

When dispatching a Worker, resolve the [Worker contract](../subagent-context/SKILL.md) relative to this skill and tell the Worker to read it before starting.
Give the Worker an accessible path or, when authorized, include the contract and any matching Worker host reference in the assignment.

Include these details in each assignment:

- Goal
- Relevant inputs
- Owned resources
- Permitted actions
- Result and evidence the consumer needs

Pass on constraints that apply to further delegation or cleanup.
Give Git writers clear destinations, ownership limits, and applicable checks.
Give each delegated native execution one host manager while Main owns source and delivery.
Assign one writer per file, worktree, ref, and shared record.
Give each outcome one accountable owner.
Use host-managed isolation when available for concurrent editors and preserve their work until handback.
Require only relevant predecessor results and conflicting ownership returns.
Assess unexpected changes against the task and applicable safety boundaries before adopting them.

### Reuse evidence and resolve failures

Reuse passing evidence while relevant behavior, inputs, configuration, and toolchain remain unchanged.
Unrelated edits, commit identity, parents, or branch names alone do not invalidate evidence.
Inspect status, failures, and partial effects before retrying or reassigning work, and rerun only affected checks.
Record attempts and evidence, and bound retries by progress and a stopping condition.

### Validate findings

Verify findings against source and reproduce runtime failures when possible.
For required or risk-based independent verification, use someone other than the finder and fixer.
Label unsupported findings and unavailable required verification unverified.

## Return owned resources

Before handback, return ownership and retire unneeded task-owned resources, including unrecorded processes and descendants, within cleanup authority.
Verify termination or removal and preserve shared resources, required evidence, and delivery or recovery artifacts.
Report retained resources and incomplete cleanup with their purpose and next action.

## Coordinate outcomes

When results or conditions depend on each other, record each stage's operation, prerequisites, inputs, outputs, owner, authority, and completion evidence.
Pass required evidence to dependent stages and preserve unaffected results after failures or changes.
Accept outcomes only on observed evidence, not a pending dispatch or unsupported report.
Check diagram or formula rendering when readability affects acceptance.

### Select an execution path

Handle small, understood work directly and use focused checks.
Add planning, delegation, or independent review when requested or when uncertainty, dependencies, or consequences warrant it.
Set an evidence threshold and stop expanding the investigation when it is met.
Use a supported alternative for unavailable optional tools without waiving required methods or checks.

## Apply repository procedures

Read [Development](../development/SKILL.md) before source work or runtime verification unless fully loaded.
Read [Delivery](../delivery/SKILL.md) before edits, branching, implementation dispatch, commits, publication, or integration unless fully loaded.
For read-only inspections, research, and reviews, report findings without editing, publishing, or merging.
