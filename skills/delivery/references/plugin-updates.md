# Update a plugin

Identify the requested source, installation, current version and enabled state.
For a source change, follow the [pull request procedure](pull-requests.md) through the authorized release branch.

## Account releases

For a Git-managed plugin, follow its configured release process and verify the resulting revision.
For an editable release, compare its files with the authorized source and preserve account-specific metadata, settings and audience.
When the update overlays an existing package, explicitly remove superseded files.
Reconcile concurrent changes before retrying and read back the saved release.

## Marketplace installations

Refresh the requested marketplace and installed plugin through the host's supported controls.
For Workgraph, use the appropriate update instructions for [Claude Code](../../../docs/harness/claude-code.md#updates), [Codex](../../../docs/harness/codex.md#update), [Copilot](../../../docs/harness/copilot.md#update) or [Cursor](../../../docs/harness/cursor.md#update).
Check the installed version and enabled state.
Open the active package and confirm added, changed and removed paths, especially if the version stayed the same.
Use a fresh session to verify selection and behavior when available.
