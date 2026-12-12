# Plugin update guidance

After the version reaches the authorized source, use the update procedure for the destination the user requested.
Follow Delivery's merge-authority rule if distribution requires a source merge.

## ChatGPT account plugin

Identify the existing plugin and its current release through the account's supported plugin tools.
Check whether its source is Git-managed or manually editable.
For a Git-managed plugin, follow its configured release process and read back the resulting revision.
For a manually editable plugin, compare its published files with the authorized source, preserving account-specific metadata, settings, and audience.
Update the existing plugin against the release you inspected, including explicit removal of superseded files when the update overlays the old package.
If the release changed, reconcile the new contents before retrying.
Read back the saved release, affected files, and removed paths.
Claim activation in a running client only when observed there.

## Marketplace installations

Update the requested marketplace and installed plugin with its supported controls.
Refresh all configured marketplaces only when requested.

### Claude Code

Follow the [Claude Code update procedure](../../../docs/harness/claude-code.md#updates).

### Codex

Follow the [Codex update procedure](../../../docs/harness/codex.md#update).

Use the host's reload mechanism or a fresh session to verify activation when available.
For other hosts, use their supported update mechanism and report any missing capability that affects the requested result.
Read back the installed version and enabled state after either path.
Check the installed files when an unchanged version cannot distinguish old and new content.
Opening the plugin browser alone does not establish that cached files refreshed.
For Workgraph, [verify explicit skill selection](../../../docs/harness/codex.md#verify-the-loaded-copy) after refreshing the installed copy.
For plugins with hooks, preserve host trust requirements and distinguish installation, current trust, and observed execution in the completion report.
