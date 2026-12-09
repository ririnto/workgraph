# Workgraph

Workgraph supplies engineering coordination and development instructions for coding agents.
Main Agent mode routes each task to the relevant skills, lifecycle playbooks, and host references.
Claude Code and supported Codex runtimes can load the selected Main or Worker role through native hooks.

The host controls execution, model settings, permissions, and completion notifications.
The hook runtime uses Node built-ins and needs no npm dependencies.

## Install

Native host manifests share the same skills across ChatGPT, Codex, Claude Code, GitHub Copilot, and Cursor.
Codex and Claude Code select their own hook configurations explicitly.

> [!IMPORTANT]
>
> Hooks require Node.js 24.23.0 or later within major version 24.

Choose the adapter for your execution host.

| Host | Setup and usage |
| --- | --- |
| Claude Code | Follow the [Claude Code adapter](docs/harness/claude-code.md) for installation, development loading, invocation, and updates. |
| ChatGPT / Codex | Follow the [OpenAI adapter](docs/harness/codex.md) for marketplace installation, manual invocation, and supported hook activation. |
| GitHub Copilot | Follow the [Copilot adapter](docs/harness/copilot.md) for CLI marketplace installation and shared skill usage. |
| Cursor | Follow the [Cursor adapter](docs/harness/cursor.md) for repository installation, invocation, and distribution options. |

The adapters describe user-facing setup, not role policy.
[Main and Worker host references](docs/design.md#separate-the-audiences) remain the injected execution adapters.
All host manifests declare the same release version through [Version Updates](#version-updates).

## Automatic instructions

The following events apply to the bundled Claude Code and Codex hook adapters.
Use the matching [host adapter](#install) to confirm native activation or load a role manually.

| Event | Recipient | Loaded sources |
| --- | --- | --- |
| SessionStart | Main session | The hook loads [Main Agent mode](skills/main-agent-contract/SKILL.md) and its selected host reference. |
| SubagentStart | Dispatched agent | The hook loads the [Worker contract](skills/subagent-context/SKILL.md) and its selected host reference. |

See [how the injector delivers context](docs/design.md#deliver-context) for event details and output formats.

## Skill invocation

All skills remain user-invocable and block model invocation.
Roles and procedures link each bundled `SKILL.md`, so models read the linked file instead of invoking the skill.
Users keep the explicit forms, such as `/workgraph:development` in Claude Code or `$workgraph:development` in Codex.
Claude Code, Cursor, and Copilot read `disable-model-invocation: true`, and Codex reads each skill's `agents/openai.yaml` policy.
Conditional skills load only when their stated task scope matches and their complete content is not already present.

[Development](skills/development/SKILL.md) routes source work to the relevant playbook and language reference.
[Delivery](skills/delivery/SKILL.md) covers repository changes and publication.
[The design](docs/design.md#separate-the-audiences) maps the remaining instruction and procedure owners.
Manual role loading does not change a session's role or permissions.

## Hook errors

Invalid hook arguments exit with code 2.
Missing, unreadable, or empty instruction files exit with code 1 and produce no context.
Missing or unclosed skill frontmatter and empty skill bodies also exit with code 1.
These failures do not prevent Claude Code from starting a session or subagent.
Inspect the hook error notice if instructions fail to load.
For missing Codex hooks or update-time trust errors, follow [Confirm hook activation](docs/harness/codex.md#confirm-hook-activation).

## Development

[AGENTS.md](AGENTS.md) lists contributor setup and checks.
[CONTRIBUTING.md](CONTRIBUTING.md) covers issue, commit, and pull request formats.
The [verification map](docs/verification-map.md) explains CI timing and native evaluation.
Read [the design](docs/design.md) for instruction ownership and hook mechanics.
[Third-party notices](THIRD_PARTY_NOTICES.md) retain attribution and link to supporting research.

## Version updates

Maintain one release number across the four native host manifests and three marketplace entries.
Use `yyyy.MM.dd-seq`, with a four-digit year, two-digit month and day, and a hyphen before the daily sequence.
Write the sequence as a positive decimal integer without leading zeros.
Start the sequence at `1` on a new date and increment it for another release that day.
Claude Code reads the plugin manifest version before an optional marketplace entry version.
Set the catalog's version only on the Workgraph plugin entry and omit it from the private development package.
Root `plugin.json` is intentionally absent because the reviewed Codex loader prioritizes that portable manifest and skips its hooks.

1. Run `pnpm version:sync <version>` to update all four host manifests and three marketplace entries.
2. Verify the package with the [contributor checks](AGENTS.md#build-and-checks).
3. Commit the changes and versions together.

PR CI compares shipped skills, hooks, manifests, and catalogs with the merge candidate's base parent and requires a newer release for changes to those files.
Hook tests alone do not require a release.

A working-branch push reaches installed users only when their marketplace source tracks that branch.
Follow the authorized repository release process to update the distribution branch.
Use the matching [host adapter](#install) for installed-plugin updates and fresh-session checks.
