# Workgraph

Workgraph is a plugin that injects engineering coordination and development instructions into Claude Code and Codex sessions.
The repository ships Markdown skills, Node hooks, and validation scripts, with no application build step.

## Setup

Install the Node.js and pnpm versions declared in `package.json`.
Run `pnpm install --frozen-lockfile`.
Use the Go toolchain declared in `go.mod` for actionlint, shfmt, and Task.
Use JDK 21 or later for the Kotlin checks.

## Build and checks

Run the narrowest `check:*` gate in `package.json` that covers the change, or `pnpm check` for the full gate.
Use `pnpm test:hooks` for hook execution and `pnpm check:claude` for plugin configuration changes.

See [the audit scope](docs/lint-standards.md#dependency-audit) before interpreting the audit result.
Toolchains may write external caches, and consumer checks write only to temporary sample copies.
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
Use `docs/reviews.md` for contributor pull-request reviews.
Use repository-relative paths and keep private environment details out of committed content.
