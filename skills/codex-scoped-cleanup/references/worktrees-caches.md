# Worktree and cache cleanup

## Preserve source and data

Check staged, unstaged, untracked and required ignored files.
Verify that retained branches, tags or snapshots preserve unique source.
Dangling objects and expiring reflogs are unreliable recovery paths.
Keep required configuration, database contents and runtime storage separately when the snapshot excludes them.

Check processes, open handles, running containers and other checkouts for use of the selected paths.
Treat worktree ownership separately from thread activity.
Use the supported worktree manager and never force removal past unpreserved work.

## Archive and restore

Verify the installed worktree archive and restore operations independently of conversation archival.
An archive may remove the checkout and retain a Git snapshot.
A restore may create a detached checkout with previous edits in a snapshot commit.
Verify restored files and associations before relying on their staging state.

## Reclaim cache space

Remove only unused, reproducible cache or build directories within scope.
For quarantined paths, confirm device, inode and owner before removal.
Preserve hard-linked files and permissions shared with other checkouts.
Include quarantine paths in the removal check and measure reclaimed space by the volume's available capacity.
