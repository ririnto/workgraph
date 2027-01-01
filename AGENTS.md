# Workgraph

Workgraph provides engineering skills that users select directly.
The repository ships Markdown skills, host manifests, and validation scripts, with no application build step.

## Setup

Install the Node.js and pnpm versions in [package.json](package.json).
Run `pnpm install --frozen-lockfile`.
Use the Go toolchain in [go.mod](go.mod) for actionlint, shfmt, and Task.
Use JDK 21 or later for the Kotlin checks.

## Build and checks

Choose the narrowest [check for the affected behavior](docs/check-map.md) or run `pnpm check` for the full suite.
Run `pnpm claude:check` separately for Claude plugin validation.
Keep `check:plugin-version` runnable without development dependencies on macOS.
For release sync changes, follow `formal-verification` in `.claude/skills/formal-verification`.

See [the audit scope](docs/lint-standards.md#dependency-audit) before interpreting the audit result.
Toolchains may write external caches, and consumer checks write only to temporary sample copies.

## Conventions

Keep one rule in one owner.
Keep each skill usable on its own and link conditional procedures where the caller needs them.
Do not restate behavior that the active host's instructions or tool descriptions already cover.
Name independent checks `check:*` and keep the checkout unchanged.
Keep separate commands outside that match.
Keep fixes in `fix:*` scripts outside the check path.
Keep allowlists beside the checks that use them and record the reason for each entry.
Keep each skill folder compliant with the Agent Skills specification, with `SKILL.md`, `references/`, `scripts/`, and `assets/` as needed.
Use a skill's `scripts/` only for that skill's procedure.
Do not add tests for document or prompt prose.
Test observable behavior through actual consumers, commands, or rendered interfaces.
Remove tests that merely compare fixed source or configuration strings or restate declared inputs.
Document workflows, reasons, and non-obvious contracts instead of duplicating values discoverable in code, configuration, or CLI help.
Keep code self-explanatory and omit redundant comments.
Preserve mandatory notices, non-obvious safety constraints, and actual security or output contracts.
Keep skills available for explicit and automatic selection without startup hooks.
Keep any bundled Node runtime code on built-ins and resolve files from their owning skill or executing module.
For a change to shipped skills, manifests, or catalogs, use the [release procedure](README.md#version-updates).
Use the portable root manifest for compatible clients.
Keep host-specific configuration only when required and synchronize its release version.
Follow the [review policy](docs/reviews.md) for contributor pull requests.
Use repository-relative paths and keep private environment details out of committed content.
