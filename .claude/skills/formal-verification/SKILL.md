---
name: formal-verification
description: Check release version synchronization before changing manifest resolution, validation, update planning, or write ordering.
---

# Formal verification

Run the locked checks from the repository root.

```sh
pnpm --filter @workgraph/formal-verification install --frozen-lockfile
pnpm --filter @workgraph/formal-verification check
```

The [model](assets/release-sync/ReleaseSync.tla) checks that every manifest is prepared before the first file write.
It explores all valid and invalid subsets of the seven configured positions, in their actual sequential traversal order.
An invalid input leaves every file unchanged.
Use Pstack's `statechart` skill to interpret the shortest failing path and visualize the passing model.
The CLI must reject the [early-write model](assets/release-sync/EarlyWrite.cfg).

The [Lean proof](assets/release-sync/ReleaseSync.lean) covers arbitrary finite lists, with an abstract validity flag and opaque non-version payload.
It proves that a successful update changes the target version without changing the payload, and a rejected plan leaves the original list unchanged.
The proof checker also rejects variants that accept invalid inputs, overwrite payloads, or reset rejected plans.

The [actual CLI replay](../../../test/release-sync.test.ts) copies the real seven manifests to isolated directories.
It checks the failed command status and unchanged bytes for a malformed file at each position, then checks all decoded manifests after a successful command with unrelated marketplace entries.
These checks cover [path definitions](../../../release/plugin-release.ts) and the [release synchronizer](../../../release/sync-plugin-version.ts).
They do not prove atomic filesystem writes after preflight, concurrent processes, platform-specific I/O failures, or every JSON validity rule.

Comparison commit: `7a87f9552631a1e428f8e1a5ab5e485a222f12b6`.
Recheck the mapping when either covered source file changes.
In a disposable copy, move a file write into preflight or overwrite an unrelated payload.
Require the actual CLI replay to fail before restoring the candidate.
Advance the comparison only after the model, proof, implementation replay, and negative controls pass.
