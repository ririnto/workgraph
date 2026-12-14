# Workgraph

Choose a skill for the work you need.
Workgraph loads no instructions when a session or subagent starts.

## Install

Follow the setup guide for your host, then select a skill and describe the task.

| Host | Implement a change | Check a handoff |
| --- | --- | --- |
| [Codex](docs/harness/codex.md) | `$workgraph:development` | `$workgraph:delivery` |
| [ChatGPT](docs/harness/codex.md) | Select `development` from `@`. | Select `delivery` from `@`. |
| [Claude Code](docs/harness/claude-code.md) | `/workgraph:development` | `/workgraph:delivery` |
| [GitHub Copilot](docs/harness/copilot.md) | `/development` | `/delivery` |
| [Cursor](docs/harness/cursor.md) | `/development` | `/delivery` |

In Claude Code, install directly from this repository.

```text
/plugin install workgraph --marketplace ririnto/workgraph
```

## Skill invocation

For example, start a Codex task with the skill and the behavior to preserve.

```text
$workgraph:development Fix the parser's escaped-quote bug and verify the original trigger.
```

| Skill | When to use it |
| --- | --- |
| [Development](skills/development/SKILL.md) | Implement, debug or verify a change using the relevant playbook and language guidance. |
| [Delivery](skills/delivery/SKILL.md) | Review or integrate a change, [check a handoff offline](skills/delivery/references/handoff.md) or update a released plugin. |
| [Memory Maintenance](skills/memory-maintenance/SKILL.md) | Reconcile durable records and their index. |
| [Codex Scoped Cleanup](skills/codex-scoped-cleanup/SKILL.md) | Retire selected Codex resources while preserving ongoing work. |

Each skill works on its own.
All four require explicit selection.
The host controls permissions and model settings.
After an upgrade, check the installed version and available skills in a fresh session.

## Development

[AGENTS.md](AGENTS.md) lists contributor setup and checks.
[CONTRIBUTING.md](CONTRIBUTING.md) covers issue, commit, and pull request formats.
The [verification map](docs/verification-map.md) explains CI timing and native evaluation.
Read [the design](docs/design.md) for instruction ownership and host packaging.
[Third-party notices](THIRD_PARTY_NOTICES.md) retain attribution and link to supporting research.

## Version updates

Maintain one release number across the four native host manifests and three marketplace entries.
Use `yyyy.MM.dd-seq`, with a four-digit year, two-digit month and day, and a hyphen before the daily sequence.
Write the sequence as a positive decimal integer without leading zeros.
Start the sequence at `1` on a new date and increment it for another release that day.
Claude Code reads the plugin manifest version before an optional marketplace entry version.
Set the catalog's version only on the Workgraph plugin entry and omit it from the private development package.
Keep root `plugin.json` absent so it cannot shadow the native manifests.

1. Run `pnpm version:sync <version>` to update all four host manifests and three marketplace entries.
2. Verify the package with the [contributor checks](AGENTS.md#build-and-checks).
3. Commit the changes and versions together.

PR CI compares shipped skills, manifests, and catalogs with the merge candidate's base parent and requires a newer release for changes to those files.
Test changes alone do not require a release.

A working-branch push reaches installed users only when their marketplace source tracks that branch.
Follow the authorized repository release process to update the distribution branch.
Use the matching [host adapter](#install) for installed-plugin updates and fresh-session checks.
