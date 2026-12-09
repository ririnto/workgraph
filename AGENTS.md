# Workgraph

Workgraph is a plugin that injects engineering coordination and development instructions into Claude Code and Codex sessions.
The repository ships Markdown skills, Node hooks, and validation scripts, with no application build step.

## Setup

Install Node.js `^24.23.0` and pnpm `12.28.0`.
Run `pnpm install --frozen-lockfile`.
Use the Go toolchain declared in `go.mod` for actionlint, shfmt, and Task.
Use JDK 21 or later for the Kotlin checks.

## Layout

| Path | Contents |
| --- | --- |
| `skills/` | Bundled skills, host references, playbooks, and consumer assets. |
| `hooks/` | Context injector and per-host hook configuration. |
| `test/validation/` | Validation gates and their allowlists. |
| `test/` | Node tests for hooks, tooling, metadata, and validation. |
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
| Hook execution | `node --test "hooks/**/*.test.{mjs,ts}"` |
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

`pnpm check` includes `pnpm audit --prod`, which contacts the package registry.
`pnpm check:yaml` and `pnpm check:catalog` only read repository files.
`pnpm check` also runs Go and Kotlin gates that write build caches.
Run `pnpm check:claude` after plugin configuration changes.
The pre-commit hook runs scoped checks and the pre-push hook runs `pnpm check`.

## Conventions

Keep one rule in one owner.
Put common role rules in `skills/<role>/SKILL.md`, Claude-only rules in its `references/claude-code.md`, and Codex-only rules in its `references/codex.md`.
Do not restate behavior that the active host's instructions or tool descriptions already cover.
Keep validation gates in `test/validation/` and their tests in `test/`.
Name validation gates `check:*` and keep them read-only.
Keep fixes in `fix:*` scripts outside the check path.
Keep each skill folder compliant with the Agent Skills specification, with `SKILL.md`, `references/`, `scripts/`, and `assets/` as needed.
Put repository validation in `test/validation/`, and use a skill's `scripts/` only for that skill's procedure.
Do not add tests for document or prompt prose.
Assert strings by exact equality.
Keep the plugin runtime on Node built-ins and resolve bundled files from the executing module.
Keep hook commands portable through the host's plugin-root variable.
Bump the plugin version in the four manifests and three marketplace entries in every plugin-source pull request.
Keep root `plugin.json` absent.
Keep one rule per markdownlint `customRules` file and oxlint `jsPlugins` file.
Use `docs/reviews.md` for contributor pull-request reviews.
Use repository-relative paths and keep private environment details out of committed content.
