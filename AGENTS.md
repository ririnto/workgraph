# Workgraph Repository Instructions

Follow these conventions when you contribute to Workgraph.
Explicit user requirements take priority over project defaults within host and safety constraints.

## Instruction ownership

- Document contributor conventions, exceptions, and checks that repository files and tooling do not make clear on their own.
- Link longer procedures where the relevant work first needs them.
- Put consumer procedures in `skills/` and user-facing host setup, invocation, and updates in `docs/harness/`.
- Keep each role body self-contained and host-neutral.
- Put native mechanics and execution timing in the selected role's host reference.
- Main's references own orchestration and model guidance.
- Keep required procedures in each skill body and link conditional resources inside the plugin where their read conditions apply.
- When both sources load together, link to the source that owns the rule.
- Route lifecycle and language guidance through Development, with lifecycle procedures in `skills/development/playbooks/`.
- Main owns coordination, and Delivery owns repository integration.
- Load the role and its selected host reference completely and confirm both contain text before emitting hook context.
- Identify the actual source paths and content already present.
- Deliver the skill body without frontmatter for Claude and the complete file for Codex.
- Keep every skill user-invocable, disable implicit model invocation with each host's control, and route model reads through bundled `SKILL.md` links.
- Use `README.md` for installation and runtime behavior, `docs/design.md` for changes to loading boundaries, and `docs/research.md` for decisions based on external guidance.
- Record third-party attribution in `THIRD_PARTY_NOTICES.md`.

## Writing

Write maintained instructions and documentation in concise English.
Follow the active role's request-origin communication policy for conversations and handbacks.
Outside tables, write one sentence per Markdown source line.
Put one sentence in each list item.
Use lists for enumerated items.
Put at most one sentence in each table cell.
Two cells on the same row may each contain a sentence.
Follow [sentence-per-line Markdown](skills/development/references/markdown.md#sentence-per-line-markdown) for table continuation rows.
For agent-facing instruction changes, follow [Development instruction design](skills/development/references/instruction-design.md).

Run Markdown formatters and linters on Markdown files only.
Run code formatters and linters on their own languages only.
Exclude generated and vendored material from mechanical prose edits.

## Implementation

- Use Node built-ins compatible with the engine range in `package.json` for the plugin runtime.
- Resolve bundled files from the executing module's location.
- Keep hook commands portable through the selected host's plugin-root variable.
- Keep host permissions and task execution in the host.

- Use Node and pnpm for development.
- Keep dependency versions in the `pnpm-workspace.yaml` catalog and resolutions in `pnpm-lock.yaml` consistent with the manifest.

- Match the existing lint configuration.
- Use `const` for bindings that do not change.
- Follow [Development's code comment guidance](skills/development/references/code-comments.md) before adding or moving a comment.
- Leave no blank lines inside function bodies.
- Use no trailing commas in TypeScript.
- Use `.yaml` for maintained YAML files unless the consumer requires another exact filename.
- Use block sequences except for an explicit empty sequence.
- Keep repository shell scripts in POSIX `sh` with the `.editorconfig` two-space indentation, formatted with `shfmt` and checked with `shellcheck`.

## Tests

Follow Development's [verification guidance](skills/development/SKILL.md#verification) for test design, coverage, and evidence.
Assert strings only by exact equality, never by inclusion or non-inclusion.
Do not keep or add tests that validate document or prompt prose.

## Repository Reviews

For Workgraph contributor pull-request reviews, follow the scoped policy in [docs/reviews.md](docs/reviews.md).

## Validation

Keep development validation gates in `scripts/` and their Node tests in `test/`.
Select the narrowest applicable read-only gate.

- Use `pnpm check:markdownlint-cli2` for prose-only changes.
- Use `node --test "hooks/**/*.test.{mjs,ts}"` for changes confined to hook execution.
- Use `pnpm check:issue-forms` for issue form YAML changes.
- Use `pnpm check:plugin-version` for host manifest version checks.
- Use `pnpm check:skill-metadata` for skill frontmatter, invocation policy, and native prompt compatibility checks.
- Use `pnpm check:test` for the maintained test suites.
- Use `pnpm check` for mixed changes or repository-wide validation.

The production dependency audit in `pnpm check` contacts the package registry.

After plugin configuration changes, run `claude plugin validate --strict ./` and `claude plugin validate --strict .claude-plugin/plugin.json`.
For injected prose, use the existing hook tests for role selection, host isolation, and context size.
Inspect the affected rendered context when the changed property needs further evidence.

Follow the [evaluation reporting requirements](README.md#development) for repeated behavioral runs, individual outcomes, and limited smoke checks.

Report exact commands, results, and unverified behavior under the active role's evidence policy.
Claim model adherence only to the extent observed in behavioral evaluations.
Run formatting fixes only within the authorized change.

## Version And Publication

Follow [CONTRIBUTING.md](CONTRIBUTING.md) for commit bodies and issue and pull request templates.

Keep matching `yyyy.MM.dd-seq` versions in the Codex, Claude, Cursor, and OpenPlugin manifests and the three marketplace plugin entries.
Keep root `plugin.json` absent so the reviewed Codex loader reaches its native hook configuration.
Keep each host's hook configuration explicit and omit conventionally discovered hook files to preserve manual activation in skills-only clients.
Include the matching plugin version bump in every plugin-source pull request.
Follow the release procedure in `README.md` for version field placement and sequencing.
Publish only to a user-authorized destination after inspecting the diff and required evidence.
Assess observed changes for current correctness, safety, and suitability without tracing authorship, origin, or history.
Adopt, repair, or reject them within authority while preserving unrelated changes.
Pause only affected operations for unmet acceptance, true security or authority boundaries, or actual conflicting writes.
Keep credentials, private environment details, and external work-item identifiers out of committed content.
Use repository-relative paths and portable examples.
