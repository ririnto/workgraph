# Workgraph in ChatGPT and Codex

## Install from the marketplace

Register the repository with Codex CLI and install the plugin.

```sh
codex plugin marketplace add ririnto/workgraph
codex plugin add workgraph@workgraph
```

For a local marketplace, run `codex plugin marketplace add .` from the Workgraph checkout instead of registering the GitHub source.
The catalog at `.agents/plugins/marketplace.json` selects the root plugin.

In the ChatGPT desktop app, open Plugins and choose the Workgraph marketplace.
The [plugin guide](https://learn.chatgpt.com/docs/plugins.md) describes supported surfaces and workspace installation.

## Start a task

In Codex, type `$` and select the [skill](../../README.md#skill-invocation) for the task.
In ChatGPT, use `@` to choose the bundled skill.

```text
$workgraph:development Fix the parser's escaped-quote bug and verify the original trigger.
```

To check a handoff without changing a repository, start directly with Delivery.

```text
$workgraph:delivery Run the bundled example offline and explain what the checker can verify.
```

## Verify the loaded copy

```sh
codex plugin list --marketplace workgraph --json
```

Check the installed version, enabled state and marketplace identity.
In a fresh session, confirm that the picker offers the [current skills](../../README.md#skill-invocation) from that package.
If obsolete entries or hooks appear, check for stale or duplicate installations.
Each [Codex skill policy](../../skills/development/agents/openai.yaml) disables implicit invocation while preserving explicit selection.

## Update

For a Git marketplace, refresh the configured snapshot.

```sh
codex plugin marketplace upgrade workgraph
```

For a local marketplace, update the source checkout first.
To refresh an enabled installation from the local copy, run the add command again.

```sh
codex plugin add workgraph@workgraph
```

The add command enables the plugin.
For a disabled installation, use a refresh control that preserves that choice.
Use the registered marketplace name if it differs from `workgraph`.
[Verify the loaded copy](#verify-the-loaded-copy) after either update path.
Inspect the installed files when the version alone cannot distinguish the changes.
The [marketplace source review](../research.md#codex-marketplace-resolution-and-updates) records version-specific behavior.
