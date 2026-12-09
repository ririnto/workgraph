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
Before relying on automatic instructions, follow [Confirm hook activation](#confirm-hook-activation).

For local development, run `codex plugin marketplace add .` from the Workgraph checkout.
The repository catalog is `.agents/plugins/marketplace.json`.
Its source path selects the complete plugin at the repository root.

Workspace administrators can import a GitHub marketplace through their workspace plugin controls.
See the official [plugin guide](https://learn.chatgpt.com/docs/plugins.md) for supported surfaces and workspace installation.

## Choose a loading mode

| Surface | Workgraph loading |
| --- | --- |
| Local Codex or local-only Work with plugin hooks enabled and trusted | SessionStart loads Main, and SubagentStart loads Worker. |
| Cloud orchestration, including threads whose tools execute locally | Invoke the role skill explicitly at the start of its task. |
| Codex IDE extension | Plugins are unavailable on this surface, so use Codex CLI or the ChatGPT desktop app for plugin installation. |
| Other supported skill clients | Use the client's skill picker or name the required Workgraph skill. |

The native `.codex-plugin/plugin.json` selects the shared `skills/` directory and `hooks/codex-hooks.json`.
Each skill's `agents/openai.yaml`, such as [the Development policy](../../skills/development/agents/openai.yaml), sets `policy.allow_implicit_invocation: false`.
Codex then hides Workgraph skills from the model prompt while explicit selection still loads them.
Main and Worker read the linked bundled files instead, as the [source review](../research.md#native-skill-and-subagent-contracts) describes.
The [OpenAI hooks reference](https://learn.chatgpt.com/docs/hooks.md#plugin-bundled-hooks) documents this native hook registration.
Root `plugin.json` is intentionally absent because Codex `0.166.0` and the reviewed main source skip hook discovery for its portable Agent Plugins format.
See the [source review](../research.md#codex-native-hook-discovery-and-trust) for the difference between advertised extension support and the actual loader path.

Hook execution requires Node.js 24.23.0 or later within major version 24.
The commands use `PLUGIN_ROOT` and keep complete context inline through `additionalContextLimit: 0`.
Each context starts with the native `<skill>` fragment containing the qualified name, source path, and complete skill file with frontmatter.
Source labels and the selected host reference follow it.
The host still delivers a hook message, so matching the skill text does not create a user invocation or grant its permissions.

Main receives its [Codex reference](../../skills/main-agent-contract/references/codex.md).
Worker receives its [Codex reference](../../skills/subagent-context/references/codex.md).
Those references supplement the active host's execution and delegation instructions.

## Confirm hook activation

First identify the client and installed copy:

```sh
codex --version
codex plugin list --json
```

Check the installed version, enabled state, and marketplace identity, such as `workgraph@sinon` or `workgraph@workgraph`.
A catalog entry listed as available is not an installed plugin.
An older cached portable package can expose skills while contributing no hooks.

In a supported local Codex session, open `/hooks` and check that the Workgraph source lists SessionStart and SubagentStart.
Review and trust the current plugin through the host controls if you intend to run its hooks.
Installation and enablement alone do not grant trust.
Codex also checks plugin contents, so skill, documentation, or version changes can require renewed approval even when hook commands are unchanged.
The error `plugin contents changed; hook approval required` occurs before the command runs.
Preserve deliberately disabled hooks and managed policy.

After approval, start a fresh supported session and inspect the actual hook event result for failures or timeouts.
Main context should identify `workgraph:main-agent-contract` and `The active execution host is Codex.`.
Check SubagentStart separately when verifying Worker delivery.
A listed handler establishes registration, while a successful event and delivered context establish execution and injection for that event.
Directly running the Node script checks its payload but does not establish any installed-host lifecycle result.

For a reproducible smoke check, record the Codex version, plugin version or source revision, and each observation separately:

1. In a fresh session, observe a successful SessionStart and its `workgraph:main-agent-contract` context.
2. Start one native subagent with a read-only task and observe a successful SubagentStart and its `workgraph:subagent-context` context.
3. Explicitly select Development using the invocation below and observe that Codex loads the installed skill.

Record unavailable events, required trust approval, and failures instead of inferring them from the other observations.
Do not change account settings or bypass hook trust to obtain a result.

If Workgraph is missing from `/hooks`, verify the installed native manifest and refreshed files first.
If a registered command fails, inspect its error and confirm the supported Node executable is available in the host's environment.
The [OpenAI hooks reference](https://learn.chatgpt.com/docs/hooks.md) explains disabled hooks and managed policy.
Use the manual role entry below when the host cannot run local plugin hooks or its policy excludes them.

## Start a task

In Codex clients supporting dollar-prefixed skill invocation:

```text
$workgraph:main-agent-contract Fix the parser's escaped-quote bug and verify the original trigger.
```

In ChatGPT, select Workgraph from the `@` menu and ask it to use Main Agent Contract for the task.
An existing bounded worker assignment uses [Subagent Context](../../skills/subagent-context/SKILL.md).
Role invocation applies the role's instructions within the current host's tools and permissions.

For a focused task, select [Development](../../skills/development/SKILL.md) directly.
The [skill map](../../README.md#skill-invocation) lists the remaining procedures and their triggers.

Workgraph retains an 8,000-byte complete-file portability budget derived from Codex's reviewed portable-plugin selection path.
The current native package does not select that portable path.
The [source review](../research.md#native-skill-selection) identifies the revision and this distinction.
The compatibility check does not truncate hook output.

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
After either update path, follow [Confirm hook activation](#confirm-hook-activation) to review current trust and verify a fresh session's hook result.
The [marketplace source review](../research.md#codex-marketplace-resolution-and-updates) records these version-specific behaviors.

Check the installed version against [version updates](../../README.md#version-updates) when diagnosing stale instructions.
The [verification map](../verification-map.md) describes package, hook, and behavior checks.
