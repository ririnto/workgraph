# Workgraph

Workgraph is a plugin that injects engineering coordination and development instructions into Claude Code and Codex sessions.
The repository ships Markdown skills, Node hooks, and validation scripts, with no application build step.

## Setup

Install the Node.js and pnpm versions declared in `package.json`.
Run `pnpm install --frozen-lockfile`.
Use the Go toolchain declared in `go.mod` for actionlint, shfmt, and Task.
Use JDK 21 or later for the Kotlin checks.

## Layout

| Path | Contents |
| --- | --- |
| `skills/` | Bundled skills, host references, playbooks, and consumer assets. |
| `hooks/` | Context injector and per-host hook configuration. |
| `test/validation/` | Repository checks and their allowlists. |
| `release/` | Version synchronization and its shared release metadata. |
| `test/consumer/` | Isolated checks of the shipped Go, Kotlin, and Node samples. |
| `test/` | Node tests and their fixtures. |
| `test/toolchain/` | Tests that require the Go toolchain. |
| `rules/` | Markdownlint custom rules and fixtures, one rule per file. |
| `plugins/` | Oxlint plugins, one rule per file. |
| `docs/` | Design, verification map, host adapters, research, and review policy. |
| `evals/` | Native behavioral evaluation cases. |
| `.github/` | Issue forms, workflow, and action-input registry. |
| `skills/development/assets/` | Go, Kotlin, Node, and Markdown consumer samples. |

## Build and checks

The plugin ships source files directly.
Use `pnpm check:typescript` for type checking and `pnpm fix` for the repository formatters.
Run the narrowest gate that covers the change.

| Change | Command |
| --- | --- |
| Markdown only | `pnpm check:markdownlint-cli2` |
| Hook execution | `pnpm test:hooks` |
| Issue forms | `pnpm check:issue-forms` |
| Plugin versions and manifests | `pnpm check:plugin-version` |
| Skill metadata | `pnpm check:skill-metadata` |
| Maintained test suites | `pnpm check:test` |
| JavaScript and TypeScript | `pnpm check:ultracite` and `pnpm check:typescript` |
| Shell | `pnpm check:shell` |
| Go and Kotlin assets | `pnpm check:go` and `pnpm check:kotlin` |
| Workflows | `pnpm check:workflows` |
| YAML conventions | `pnpm check:yaml` |
| Dependency catalog | `pnpm check:catalog` |
| Full repository | `pnpm check` |

See [the audit scope](docs/lint-standards.md#dependency-audit) before interpreting the audit result.
Toolchains may write external caches, and consumer checks write only to temporary sample copies.
Run `pnpm check:claude` after plugin configuration changes.
The pre-commit hook checks staged whitespace.
CI runs the full gate and checks the PR diff for whitespace errors.
Pushes do not run local validation.
See [CI timing](docs/verification-map.md#ci-timing) for the prepared budget and measurement procedure.

## Conventions

Keep one rule in one owner.
Put common role rules in `skills/<role>/SKILL.md`, Claude-only rules in its `references/claude-code.md`, and Codex-only rules in its `references/codex.md`.
Do not restate behavior that the active host's instructions or tool descriptions already cover.
Name validation gates `check:*` and keep the checkout unchanged.
Keep fixes in `fix:*` scripts outside the check path.
Keep allowlists beside the checks that use them and record the reason for each entry.
Keep each skill folder compliant with the Agent Skills specification, with `SKILL.md`, `references/`, `scripts/`, and `assets/` as needed.
Use a skill's `scripts/` only for that skill's procedure.
Do not add tests for document or prompt prose.
Assert strings by exact equality.
Keep the plugin runtime on Node built-ins and resolve bundled files from the executing module.
Keep hook commands portable through the host's plugin-root variable.
For a change to shipped skills, hooks, manifests, or catalogs, use the [release procedure](README.md#version-updates).
Keep root `plugin.json` absent.
Keep one rule per markdownlint `customRules` file and oxlint `jsPlugins` file.
Use `docs/reviews.md` for contributor pull-request reviews.
Use repository-relative paths and keep private environment details out of committed content.
