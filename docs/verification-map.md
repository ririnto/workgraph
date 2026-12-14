# Verification map

Use this map to find the implementation and verification evidence for a Workgraph behavior.
See [contributor checks](../AGENTS.md#build-and-checks) for setup and gate selection.

| User-visible behavior | Owning path | Check | Evidence and limits |
| --- | --- | --- | --- |
| Sessions and subagents start without Workgraph handlers. | Native manifests, catalogs, and `test/validation/plugin-version.ts`. | `pnpm check:plugin-version` | The package gate rejects registered hooks, default hook locations, and a shadowing root manifest. |
| All four direct skills and the offline handoff checker ship together. | `skills/` and `test/validation/plugin-version.ts` | `pnpm check:plugin-version` and `pnpm check:test` | The package gate checks required entry points and rejects paths that escape the plugin. |
| Markdown references resolve to files and headings. | `README.md`, `skills/`, and `docs/`. | `pnpm check:markdownlint-cli2` | The Markdown gate checks repository file and heading links through the adopted rule. |
| Issue templates follow Workgraph's supported schema. | `.github/ISSUE_TEMPLATE/*.yml` and `.github/scripts/issue-forms.ts`. | `pnpm check:issue-forms` | `pnpm check:test` covers required fields, unique names, field IDs, and invalid forms. |
| Native host packages share names and versions and have valid catalog destinations. | The four native manifests, host catalogs, and `test/validation/plugin-version.ts`. | `pnpm check:plugin-version` | `pnpm check:test` covers calendar releases, parity, contained paths, invalid catalog values, root-manifest shadowing, and prohibited hook declarations. |
| Skills retain portable metadata, user invocation, blocked model invocation, and complete native prompt content. | `skills/`, each skill's `agents/openai.yaml`, `test/validation/skill-metadata.ts`, and `test/skill-metadata.test.ts`. | `pnpm check:skill-metadata` and `pnpm check:test` | Fixtures cover malformed YAML, field types, Unicode lengths, Codex's complete-file byte boundary, linked-directory identity, path containment, invocation controls, and relocated execution. |
| Maintained YAML uses `.yaml` except consumers that require `.yml`. | `test/validation/check-yaml-extensions.ts`, `test/validation/yaml-extension-allowlist.json`, and `test/conventions.test.ts`. | `pnpm check:yaml` and `pnpm check:test` | Tests cover allowlisted issue forms and unlisted `.yml` files. |
| Dependency versions stay in the pnpm catalog. | The root and bundled asset manifests and `test/validation/check-catalog-versions.ts`. | `pnpm check:catalog` and `pnpm check:test` | Tests cover inline versions and invalid dependency sections. |
| Adopted lint rules preserve table separator diagnostics, deep traversal, class reuse, and filename selection. | `rules/table-separators.ts`, `plugins/tsdoc-plugin.ts`, `test/tooling.test.ts`, and `test/markdown-tooling.test.ts`. | `pnpm check:test` | Tests check Markdownlint parser diagnostics, structured token depth, and TSDoc visitor effects, including lazy reads. |
| The [shared Oxlint configuration](../skills/development/assets/nodejs/oxlint.config.sample.ts) checks JavaScript and TypeScript placement and recognized exceptions. | `test/tooling.test.ts` | `pnpm check:test` | CLI fixtures exercise loose and attached comments and directives. |
| The Kotlin sample finds its bundled ruleset and EditorConfig. | `test/consumer/kotlin.ts` | `pnpm check:kotlin` | [Gradle continues](https://docs.gradle.org/9.9.4/userguide/command_line_interface.html#sec:continue_build_on_failure) after the expected test-source failure so the same run checks clean main sources and build logic. |
| | | | The check reads both source reports, verifies the failing task and exact diagnostics, and compares fixture bytes. |
| The [Markdown configuration](../skills/development/assets/markdown/.markdownlint-cli2.jsonc) checks hidden notes and unused link definitions. | `test/markdown-tooling.test.ts` | `pnpm check:test` | The frozen sample install runs its own `pnpm check` on passing and failing input without changing source. |

The package and metadata checks inspect repository source, not native host activation.
Installed-host activation, interactive invocation menus, and model adherence require direct host-session evidence.
Do not report those outcomes as verified from passing repository checks.

## CI timing

The Check workflow splits `pnpm check` across three Linux runners.
Core runs `pnpm check:test:core`, `pnpm check:test:node-consumer` and the Node.js validation checks.
Toolchain runs `pnpm check:test:toolchain` and the Go, shell, shfmt and workflow checks.
Kotlin runs `pnpm check:kotlin`.
For all three test scopes together, run `pnpm check:test`.
Core also runs `pnpm claude:check` separately.
Each validation step reports its duration without runner setup, dependency installation, or the separate Claude package check.
For the combined Linux validation window, compare the earliest validation-step start with the latest validation-step finish on the same run.
Use the job timestamps for the end-to-end runner time and keep that metric separate from the 30-second validation goal.
Use the workflow's `measure` input to run the combined `pnpm check` gate five times after an initial run on one Linux runner.
Each sample runs the complete gate and reports its wall time.
The Kotlin check uses the normal Gradle daemon registry and sets a one-minute idle timeout for a new daemon.
The Kotlin compiler runs in the same JVM.
Each run uses a fresh sample copy and allows the build cache only for Kotlin compilation in `buildSrc`.
Both lint reports are generated again.
The prepared budget is a median of at most 30 seconds and no sample above 60 seconds.
Compare runner image, cache state, sample range, and pass results before claiming an improvement.
The first-run goal for each parallel gate is 30 seconds.
The prepared budget is evaluated separately.

## Native evaluation cases

Choose the case that exercises the changed behavior in a trusted checkout.

| Case | What to observe |
| --- | --- |
| [Development](../evals/development-direct/case.yaml) | The returned Python function isolates default lists and updates a supplied list in place, including an empty one. |
| [Delivery](../evals/delivery-handoff/case.yaml) | The installed checker accepts the sample and rejects a different merged tree. |

Both cases select a skill explicitly, so use `--ablation none`.
Only the offline checker case needs a shell grant.
The evaluator uses an isolated home, so put the resolved Node binary directory on `PATH` if a version-manager shim depends on the usual home directory.

```sh
claude plugin eval ./ --case development-direct --ablation none --no-publish
PATH="$(dirname "$(node -p process.execPath)"):$PATH" claude plugin eval ./ --case delivery-handoff --ablation none --no-publish --allow-tools Bash
```

Inspect individual outcomes and tool results, including incomplete runs.
To compare releases, repeat the same cases with matching inputs, tool grants and model settings.
The [native evaluation guide](https://code.claude.com/docs/en/plugin-evals) covers sandboxing and grader configuration.

For an upgrade, install the earlier release in an isolated host profile, update it through the [host adapter](../README.md#install) and check the active version and enabled state.
Compare the installed skill directories with the release and verify that retired entries disappeared from discovery.
Run the chosen cases from the updated package before attributing behavior to that release.
