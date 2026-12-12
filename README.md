# Workgraph

Workgraph provides engineering coordination and development skills for coding agents.
Choose a skill when you need it.
Workgraph no longer loads role instructions when a session or subagent starts.

## Install

Follow the adapter for your host, then select a skill and describe the task.

| Host | Start a task as Main | Work on an existing Worker assignment |
| --- | --- | --- |
| [Claude Code](docs/harness/claude-code.md) | `/workgraph:main-agent-contract` | `/workgraph:subagent-context` |
| [Codex](docs/harness/codex.md) | `$workgraph:main-agent-contract` | `$workgraph:subagent-context` |
| [ChatGPT](docs/harness/codex.md) | Choose Workgraph's `main-agent-contract` from `@`. | Choose `subagent-context` from `@`. |
| [GitHub Copilot](docs/harness/copilot.md) | `/main-agent-contract` | `/subagent-context` |
| [Cursor](docs/harness/cursor.md) | `/main-agent-contract` | `/subagent-context` |

For example, in Claude Code:

```text
/workgraph:main-agent-contract Fix the parser's escaped-quote bug and verify the original trigger.
```

If you previously relied on startup hooks, update the plugin and start a fresh session before trying the command.
The host controls execution, model settings, permissions, and completion notifications.
Selecting a skill grants no permissions and creates no dispatch.

## Skill invocation

[Main](skills/main-agent-contract/SKILL.md) coordinates the task and selects the procedures it needs.
When Main delegates, it passes the [Worker contract](skills/subagent-context/SKILL.md) with the assignment rather than relying on the recipient's startup context.
Each role reads its own reference for Claude Code or Codex and uses native tool descriptions on other hosts.

You can also select a procedure directly, such as `/workgraph:development` in Claude Code or `$workgraph:development` in Codex.

| Skill | When to use it |
| --- | --- |
| [Development](skills/development/SKILL.md) | Select the playbook and language references for source work or verification. |
| [Delivery](skills/delivery/SKILL.md) | Manage repository changes and authorized publication as Main. |
| [Memory Maintenance](skills/memory-maintenance/SKILL.md) | Update durable memory within the authorized scope. |
| [Codex Scoped Cleanup](skills/codex-scoped-cleanup/SKILL.md) | Retire authorized Codex resources. |

All skills allow user invocation and block implicit model invocation.
Claude Code, Cursor, and Copilot read `disable-model-invocation: true`, and Codex reads each skill's `agents/openai.yaml` policy.
Once selected, a skill directs agents to read linked files from the same plugin as needed.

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
