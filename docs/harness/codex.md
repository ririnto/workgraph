# Workgraph in ChatGPT and Codex

## Install from the marketplace

Run `codex plugin marketplace list --json` to check for an existing registration.
If the source is already registered, use its name in place of `workgraph` after `@`, with `--marketplace` and in the upgrade command.
Otherwise, register the GitHub source before installing.

```sh
codex plugin marketplace add ririnto/workgraph
codex plugin add workgraph@workgraph
```

For a local marketplace, run `codex plugin marketplace add .` from the Workgraph checkout instead of registering the GitHub source.

In the ChatGPT desktop app, open Plugins and select Workgraph from the available marketplace.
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
[Verify the loaded copy](#verify-the-loaded-copy) after either update path.
Inspect the installed files when the version alone cannot distinguish the changes.
The [marketplace source review](../research.md#codex-marketplace-resolution-and-updates) records version-specific behavior.
