# Native attachment cleanup

Confirm that the installed client can remove the selected worktree connection type.
A pull request attachment may have different controls.
Establish the effect on checkout files, Git refs, archive contents and history before detaching anything.

List connections for every thread that can own the worktree.
Match the attachment ID, type, path and payload and keep necessary reattachment data until verification.
Preserve independent pull request links.

Use `lstat` or `lexists` so a dangling symlink remains visible.
A missing active path can leave a stale link, while an archived path may still carry recovery state.
Check for pending creation or restoration, recreated checkouts and changed payloads.
Leave the attachment intact if its recovery value or continued use is uncertain.

Remove only the verified connection through its owner.
Read back the owner's connections and check the physical checkout separately.
