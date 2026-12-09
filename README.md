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
> Hooks require Node.js 24.22.3 or later within major version 24.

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
Enable and trust plugin hooks through the host's supported controls before relying on automatic loading.
Use manual skill loading when the active host does not run these hooks.

| Event | Recipient | Loaded sources |
| --- | --- | --- |
| SessionStart | Main session | The hook loads [Main Agent mode](skills/main-agent-contract/SKILL.md) and its selected host reference. |
| SubagentStart | Dispatched agent | The hook loads the [Worker contract](skills/subagent-context/SKILL.md) and its selected host reference. |

SessionStart covers startup, resume, clear, compact, and fork events supported by the host.
Each output identifies the execution host, actual source paths, and complete content already loaded.
All selected files load before context emission, so the injected role and host guidance need no additional reads.
Hooks do not inject contributor instructions, research, task skills, or playbooks.
Native tools govern execution timing and mechanics.
The [delivery design](docs/design.md#deliver-context) explains loading formats, message envelopes, and Claude's inline-context limit.

## Skill invocation

All skills remain user-invocable and block model invocation.
Roles and procedures link each bundled `SKILL.md`, so models read the linked file instead of invoking the skill.
Users keep the explicit forms, such as `/workgraph:development` in Claude Code or `$workgraph:development` in Codex.
Claude Code, Cursor, and Copilot read `disable-model-invocation: true`, and Codex reads each skill's `agents/openai.yaml` policy.
Conditional skills load only when their stated task scope matches and their complete content is not already present.

| Layer | Source | Audience and trigger |
| --- | --- | --- |
| Mode and Main role | [Main Agent Contract](skills/main-agent-contract/SKILL.md) | Main follows this contract for complete authorized outcomes. |
| Worker role | [Subagent Context](skills/subagent-context/SKILL.md) | Dispatched agents follow bounded assignments and return evidence. |
| Host reference | Each role's `references/claude-code.md` or `references/codex.md` | The hook selects the active role and host together. |
| Development router | [Development](skills/development/SKILL.md) | Source work selects the matching lifecycle playbook and language references. |
| Lifecycle playbook | Development's [playbooks](skills/development/playbooks/feature.md) | Features, bug fixes, refactoring, and performance work each load their matching procedure. |
| Scoped procedure | [Delivery](skills/delivery/SKILL.md) | Main loads repository delivery procedures before repository changes or delivery. |
| Scoped procedure | [Memory Maintenance](skills/memory-maintenance/SKILL.md) | Authorized durable memory changes load existing-record review and reconciliation guidance. |
| Scoped procedure | [Codex Scoped Cleanup](skills/codex-scoped-cleanup/SKILL.md) | Codex resource retirement loads its complete owner-mediated lifecycle procedure. |

Each skill body contains the procedures required whenever that skill is used.
References hold detail selected by a task, host, language, or operation.
[Development](skills/development/SKILL.md) names each playbook's read trigger and the supported language references.
Consumer links and required resources stay bundled, without another plugin dependency or required online research.

Manual role loading reads a matching bundled host reference when present and not already loaded.
Other hosts use their native tool descriptions with the shared role contract.
Manual invocation changes neither the session's role nor its dispatch authority.

### Application verification

The maintainer [verification map](docs/verification-map.md) connects Workgraph behavior to existing checks and their limits.
Passing source or hook checks does not establish installed activation, interactive invocation, or model adherence.

## Hook errors

Invalid hook arguments exit with code 2.
Missing, unreadable, or empty instruction files exit with code 1 and produce no context.
Missing or unclosed skill frontmatter and empty skill bodies also exit with code 1.
These failures do not prevent Claude Code from starting a session or subagent.
Inspect the hook error notice if instructions fail to load.
For missing Codex hooks or update-time trust errors, follow [Confirm hook activation](docs/harness/codex.md#confirm-hook-activation).

## Development

Use pnpm and the Node version range in `package.json` for development.
Install the pnpm version declared in `package.json` before installing the pinned development tools.
Use the Go version in the [repository module](go.mod), which declares golangci-lint, NilAway, actionlint, shfmt, and Task.
Use JDK 21 or later and the bundled Gradle wrapper to lint the Kotlin build logic and check a fresh sample with the custom ruleset.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm validate:claude
```

The Claude validation command checks both the package directory and the native manifest with the installed CLI when available.
Installation runs Husky through `prepare` and installs Git dispatchers in `.husky/_/`.
The pre-commit hook runs scoped checks and the pre-push hook runs the full repository check.
Follow [AGENTS.md](AGENTS.md) for the exact gates, repository layout, and conventions.
Follow [CONTRIBUTING.md](CONTRIBUTING.md) for issue, commit, and pull request formats.
The [tooling design](docs/design.md#validation-and-tooling) explains lint ownership and validation gates.
The [lint decisions](docs/lint-standards.md) record choices the tooling does not show.

The workspace scopes patched KaTeX to micromark-extension-math, whose declared range still permits only the affected series.
Remove that override when the parent supports a patched release directly, tracked in [Issue #79](https://github.com/ririnto/workgraph/issues/79).
The unpatched braces advisory remains in development dependencies, tracked in [Issue #78](https://github.com/ririnto/workgraph/issues/78).
These development dependencies are not required by the hook runtime.

For a change that needs native behavioral evidence, select the case that exercises the affected decision and enable the tools it uses.
Run it from a trusted checkout and inspect actual tool results before claiming completion.
Evaluation relocates `HOME` into its sandbox, which can break home-dependent Node version-manager shims.
Prepend the resolved Node binary directory to `PATH` for the evaluator and its isolated runs.

```sh
PATH="$(dirname "$(node -p process.execPath)"):$PATH" claude plugin eval ./ --case development-natural-trigger --runs 1 --ablation none --keep-temp --no-publish --output-dir ../workgraph-eval-results
```

One run checks invocation and the observed outcome.
Use `--runs 2` or more on the selected case when assessing repeatability or comparing instruction changes.
Report individual outcomes, including failures and incomplete runs.
Keep source-check results separate from measured behavioral evidence.
Use the [verification map](docs/verification-map.md) for case-specific commands and evidence limits.

Read [the design](docs/design.md) for instruction ownership and hook mechanics.
Read [the research notes](docs/research.md) for source evidence and qualifications.
[Third-party notices](THIRD_PARTY_NOTICES.md) retain attribution.

## Version updates

Maintain one release number across the four native host manifests and three marketplace entries.
Use `yyyy.MM.dd-seq`, with a four-digit year, two-digit month and day, and a hyphen before the daily sequence.
Write the sequence as a positive decimal integer without leading zeros.
Start the sequence at `1` on a new date and increment it for another release that day.
Claude Code reads the plugin manifest version before an optional marketplace entry version.
Set the catalog's version only on the Workgraph plugin entry and omit it from the private development package.
Root `plugin.json` is intentionally absent because the reviewed Codex loader prioritizes that portable manifest and skips its hooks.

1. Set the same new release number in all four host manifests and three marketplace entries.
2. Run `pnpm check:plugin-version`, the applicable checks, and strict Claude validation.
3. Inspect the complete diff and confirm metadata, versions, and marketplace paths match.
4. Commit the changes and versions together.
5. Push the authorized distribution branch and confirm the remote contains the commit.

A working-branch push reaches installed users only when their marketplace source tracks that branch.
Follow the authorized repository release process to update the distribution branch.
Use the matching [host adapter](#install) for installed-plugin updates and fresh-session checks.
