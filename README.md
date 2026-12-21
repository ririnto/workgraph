# Workgraph

Describe the task and your host can select the matching Workgraph skill.
You can also choose a skill directly.

## Install

Follow the setup guide for your host.
The table shows how to select a skill directly.

| Host | Implement a change | Maintain memory |
| --- | --- | --- |
| [Codex](docs/harness/codex.md) | `$workgraph:development` | `$workgraph:memory-maintenance` |
| [ChatGPT](docs/harness/codex.md) | Select `development` from `@`. | Select `memory-maintenance` from `@`. |
| [Claude Code](docs/harness/claude-code.md) | `/workgraph:development` | `/workgraph:memory-maintenance` |
| [GitHub Copilot](docs/harness/copilot.md) | `/development` | `/memory-maintenance` |
| [Cursor](docs/harness/cursor.md) | `/development` | `/memory-maintenance` |

## Skill invocation

For example, start a Codex task with the skill and the behavior to preserve.

```text
$workgraph:development Fix the parser's escaped-quote bug and verify the original trigger.
```

| Skill | When to use it |
| --- | --- |
| [Development](skills/development/SKILL.md) | Implement, debug or verify a change using the relevant playbook and language guidance. |
| [Memory Maintenance](skills/memory-maintenance/SKILL.md) | Reconcile durable records and their index. |
| [Codex Scoped Cleanup](skills/codex-scoped-cleanup/SKILL.md) | Retire selected Codex resources while preserving ongoing work. |

The host controls permissions and model settings.
Skill selection leaves operation approvals to the host and user.
After an upgrade, check the installed version and available skills in a fresh session.

## Development

[AGENTS.md](AGENTS.md) lists contributor setup and checks.
[CONTRIBUTING.md](CONTRIBUTING.md) covers issue, commit, and pull request formats.
The [verification map](docs/verification-map.md) explains CI timing and native evaluation.
To reuse a lint check, follow [Copy Markdownlint rules](skills/development/references/markdown.md#copy-rules-into-an-existing-project).
Read [the design](docs/design.md) for instruction ownership and host packaging.
[Third-party notices](THIRD_PARTY_NOTICES.md) retain attribution and link to supporting research.

## Version updates

Changes under `skills/`, including reference documentation, require a newer version.
The same rule applies to [host manifests and marketplace catalogs](release/plugin-release.ts).
Changes confined to tests or documentation outside those paths need no version bump.

1. Choose the next [calendar version](skills/development/references/dependencies.md#calendar-releases) after the target branch's release.
2. Run `pnpm version:sync <version>` to update the manifests and catalog entries together.
3. Run `pnpm check:plugin-version origin/main` against the current base.
   Run the other [checks for your change](AGENTS.md#build-and-checks).
4. Commit the changes and versions together.

PR CI compares the merge candidate with its first parent.
If another release lands first, check the version again against the updated base.

A working-branch push reaches installed users only when their marketplace source tracks that branch.
Follow the authorized repository release process to update the distribution branch.
Use the matching [host adapter](#install) for installed-plugin updates and fresh-session checks.
