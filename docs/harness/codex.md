# Workgraph in ChatGPT and Codex

## Install from the marketplace

Register the GitHub marketplace with Codex CLI:

```sh
codex plugin marketplace add ririnto/workgraph
codex plugin marketplace list
```

Open `/plugins` in Codex CLI, select the `workgraph` marketplace, and install `workgraph`.
In the ChatGPT desktop app, open Plugins and choose the same marketplace.
Start a new session after installation.
Use [explicit skill selection](#start-a-task) for local and cloud tasks.

For local development, run `codex plugin marketplace add .` from the Workgraph checkout.
The repository catalog is `.agents/plugins/marketplace.json`.
Its source path selects the complete plugin at the repository root.

Workspace administrators can import a GitHub marketplace through their workspace plugin controls.
See the official [plugin guide](https://learn.chatgpt.com/docs/plugins.md) for supported surfaces and workspace installation.

## Start a task

In Codex, type `$` and select Workgraph's `main-agent-contract` skill.
For example:

```text
$workgraph:main-agent-contract Fix the parser's escaped-quote bug and verify the original trigger.
```

In ChatGPT, type `@` and select the bundled `main-agent-contract` skill.
The Codex IDE extension does not support plugins, so use Codex CLI or the ChatGPT desktop app.

[Main](../../skills/main-agent-contract/SKILL.md) reads its [Codex reference](../../skills/main-agent-contract/references/codex.md) when running in Codex.
For an existing bounded assignment, select `$workgraph:subagent-context` or choose `subagent-context` in the skill picker.
A dispatch carries the [Worker contract](../../skills/subagent-context/SKILL.md) or its path so the Worker can follow its own [Codex reference](../../skills/subagent-context/references/codex.md).
Other hosts use their native tool descriptions.
Role selection does not change permissions or create an assignment.

For a focused task, select [Development](../../skills/development/SKILL.md) directly with `$workgraph:development`.
The [skill map](../../README.md#skill-invocation) lists the remaining procedures and their triggers.

## Verify the loaded copy

```sh
codex --version
codex plugin list --json
```

Check the installed version, enabled state, and marketplace identity.
A catalog listing alone does not establish installation.
In a fresh session, expect no Workgraph handlers in `/hooks` and no role instructions from Workgraph at startup.
If an old handler remains, check for stale or duplicate installations without changing hook trust or managed policy.
Select Main and check that its instructions and matching reference come from the intended version.
Test Worker selection separately within a bounded assignment.

The native `.codex-plugin/plugin.json` selects the shared `skills/` directory.
Each skill's `agents/openai.yaml`, such as [the Development policy](../../skills/development/agents/openai.yaml), sets `policy.allow_implicit_invocation: false`.
Codex can still load explicitly selected skills, as the [skills guide](https://learn.chatgpt.com/docs/build-skills.md) describes.
Workgraph retains an 8,000-byte complete-file portability budget from the [reviewed portable loader](../research.md#native-skill-selection), not a limit on the native package.

## Update

For a Git marketplace registered from this repository, refresh its snapshot:

```sh
codex plugin marketplace upgrade workgraph
```

When the repository revision advances, this also refreshes configured installed plugins while preserving their enabled or disabled state.
Inspect Workgraph's installed version and state in `/plugins` or `codex plugin list --marketplace workgraph --json`.

If installed through Sinon, use `sinon` as the marketplace name.
An unchanged marketplace snapshot can leave an external Workgraph copy stale even when its upstream source advances.
For an already-enabled installation in that case, run `codex plugin add workgraph@sinon` and read back its installed version and state.

For a local marketplace registered with `marketplace add .`, update that checkout first.
Local installations use cached copies, so editing the checkout or opening `/plugins` alone does not establish an update.
If Workgraph is already enabled, reinstall the local copy:

```sh
codex plugin add workgraph@workgraph
```

The add command also enables a disabled plugin.
To keep a local installation disabled, use a client refresh control that preserves that state, if available.
Codex CLI 0.166.0 has no separate local refresh command that preserves disabled state.
Its `marketplace upgrade` command applies only to configured Git marketplaces.
Verify the installed copy and state after refreshing it.
Check the installed files when local edits retain the same manifest version.
After either update path, [verify the loaded copy](#verify-the-loaded-copy) in a fresh session.
The [marketplace source review](../research.md#codex-marketplace-resolution-and-updates) records these version-specific behaviors.

Check the installed version against [version updates](../../README.md#version-updates) when diagnosing stale instructions.
The [verification map](../verification-map.md) describes package, invocation, and behavior checks.
