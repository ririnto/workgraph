---
name: memory-maintenance
description: Update or reconcile durable user preferences, project memory, or the index used to find those records.
---

# Memory maintenance

Identify the authorized store, its format, index and current writer.
Write durable records only when the user has authorized a memory update.
Keep project decisions with the project and reusable preferences in user memory where the store supports that split.
Use the store's supported write mechanism and preserve another writer's work.

Read the index, related records and links needed to interpret the change.
For a whole-store reconciliation, cover every record in scope.
Check dates and sources against current instructions.
Separate past observations from current preferences and flag conflicts that the evidence cannot resolve.

Update the existing record when possible.
Merge duplicates and remove superseded guidance while preserving distinct requirements.
Keep transient conversation details, private runtime identifiers and facts already maintained in source control out of durable notes.
Update the affected index entries and links.

Read back the changed records and index.
Check that the intended preference is discoverable, old advice no longer competes and unrelated facts remain intact.
Report coverage and unresolved conflicts without exposing private contents.
