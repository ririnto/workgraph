---
name: codex-scoped-cleanup
description: Use for requests to archive Codex threads or clean up selected Codex connections, worktrees, recovery copies, or caches.
---

# Codex scoped cleanup

## Identify the resources

Act on an identified cleanup request and keep the requested operation and scope.
Match the requested operation to exact resource IDs, owners and current state using supported Codex controls.
Keep archive, permanent deletion, detachment and physical removal separate.
Permanent deletion requires explicit human authorization for that scope and any confirmation the host requires.
Support for one resource type says nothing about another.
Leave resources intact when ownership, scope or a supported operation is unclear.
Never edit raw host storage or stop unrelated workers to bypass a guard.

For a collection, cover the relevant active and archived inventories with consistent filters.
Follow pagination through empty pages until the final cursor, and flag repeated cursors or failed pages as incomplete.
Include affected descendants and owners even when a thread has no user messages.
Protect ancestors whose removal might affect a retained or unverified subtree.

## Preserve ongoing work

Check the latest request and result, live turns, descendants, pending operations and other consumers.
Age, idleness and archive status alone cannot establish completion.
Keep current, unfinished, blocked, recurring and explicitly retained work and its recovery material.
Protect primary, shared and pinned checkouts during task cleanup.

Record the required before-state and recovery references privately.
Check the relevant procedure before changing [worktrees or caches](references/worktrees-caches.md) or [native attachments](references/native-attachments.md).
Refresh identities and ownership immediately before acting.
Serialize writes to each resource and stop affected work on unexplained changes.

## Verify each effect

Use the supported owner operation and confirm its result.
A parent operation can stop a runtime or remove files before a descendant refuses the change.
After an error or interruption, inspect all affected resources before retrying only the work that remains.

| Operation | Readback |
| --- | --- |
| Archive | Each selected ID left the active inventory and appears in the archive. |
| Delete | Exact-ID lookups and complete active and archived inventories confirm absence without access or connection errors. |
| Detach | The selected association disappeared and protected associations remain. |
| Remove files | The intended paths are gone and required source, data and recovery material remain accessible. |

Report partial results and retained resources privately.
Keep recovery material until verification finishes and use supported restore operations for authorized recovery.
