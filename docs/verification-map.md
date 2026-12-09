# Verification map

Use this map to find the implementation and verification evidence for a Workgraph behavior.
See [contributor checks](../AGENTS.md#build-and-checks) for setup and gate selection.

| User-visible behavior | Owning path | Check | Evidence and limits |
| --- | --- | --- | --- |
| `SessionStart` delivers Main instructions and the selected host reference. | `hooks/inject-context.ts`, `hooks/claude-hooks.json`, `hooks/codex-hooks.json`, and `skills/main-agent-contract/`. | `pnpm test:hooks` | The hook tests compare complete output with the selected source files, role source paths, and selected host references. |
| `SubagentStart` delivers Worker instructions and the selected host reference. | `hooks/inject-context.ts`, `hooks/claude-hooks.json`, `hooks/codex-hooks.json`, and `skills/subagent-context/`. | `pnpm test:hooks` | The hook tests compare complete output with the selected source files, role source paths, and selected host references. |
| Relocated plugin copies load skills and references from their installed paths. | `hooks/claude-hooks.json`, `hooks/codex-hooks.json`, the native host manifests, and `hooks/inject-context.ts`. | `pnpm test:hooks` | Tests run configured commands from relocated copies, paths with spaces, and unrelated working directories. |
| Claude context remains inline across long paths and LF or CRLF files. | `hooks/inject-context.ts` and selected role skills and references. | `pnpm test:hooks` | Tests cap output at 9,750 characters, leaving at least 250 characters below the 10,000-character limit. |
| Hook failures emit no partial context. | `hooks/inject-context.ts`. | `pnpm test:hooks` | Tests compare exact diagnostics for invalid arguments, missing or empty files, and invalid frontmatter, with empty output on file errors. |
| Bundled task skills remain available without entering automatic role context. | `skills/` and `hooks/inject-context.test.ts`. | `pnpm test:hooks` | Tests remove every unselected skill and host reference before checking source-derived output. |
| Common role bodies stay host-neutral and host references stay host-pure. | `skills/main-agent-contract/`, `skills/subagent-context/`, and `rules/instruction-boundaries.ts`. | `pnpm check:markdownlint-cli2` and `pnpm check:test` | Tests cover host commands in common bodies, model tier guidance, cross-host mentions, and out-of-scope files. |
| Agents rely on auto-injected repository guidance without named retrieval instructions. | `skills/`, contributor entry documents, and `docs/reviews.md`. | Loading-context review and `pnpm check:markdownlint-cli2` | The Markdown gate checks link targets, while instruction placement remains a source-review claim rather than a prose test. |
| Markdown references resolve to files and headings. | `README.md`, `skills/`, and `docs/`. | `pnpm check:markdownlint-cli2` | The Markdown gate checks repository file and heading links through the adopted rule. |
| Issue templates follow Workgraph's supported schema. | `.github/ISSUE_TEMPLATE/*.yml` and `test/validation/issue-forms.ts`. | `pnpm check:issue-forms` | `pnpm check:test` covers required fields, unique names, field IDs, and invalid forms. |
| Native host packages share names and versions and have valid catalog destinations. | The four native manifests, host catalogs, and `test/validation/plugin-version.ts`. | `pnpm check:plugin-version` | `pnpm check:test` covers calendar releases, parity, contained paths, invalid catalog values, root-manifest shadowing, and cross-host default hook discovery. |
| Skills retain portable metadata, user invocation, blocked model invocation, and complete native prompt content. | `skills/`, each skill's `agents/openai.yaml`, `test/validation/skill-metadata.ts`, and `test/skill-metadata.test.ts`. | `pnpm check:skill-metadata` and `pnpm check:test` | Fixtures cover malformed YAML, field types, Unicode lengths, Codex's complete-file byte boundary, linked-directory identity, path containment, invocation controls, and relocated execution. |
| Maintained YAML uses `.yaml` except consumers that require `.yml`. | `test/validation/check-yaml-extensions.ts`, `test/validation/yaml-extension-allowlist.json`, and `test/conventions.test.ts`. | `pnpm check:yaml` and `pnpm check:test` | Tests cover allowlisted issue forms and unlisted `.yml` files. |
| Dependency versions stay in the pnpm catalog. | The root and bundled asset manifests and `test/validation/check-catalog-versions.ts`. | `pnpm check:catalog` and `pnpm check:test` | Tests cover inline versions and invalid dependency sections. |
| Adopted lint rules preserve table separator diagnostics, deep traversal, class reuse, and filename selection. | `rules/table-separators.ts`, `plugins/tsdoc-plugin.ts`, `test/tooling.test.ts`, and `test/markdown-tooling.test.ts`. | `pnpm check:test` | Tests check Markdownlint parser diagnostics, structured token depth, and TSDoc visitor effects, including lazy reads. |
| The [shared Oxlint configuration](../skills/development/assets/nodejs/oxlint.config.sample.ts) checks JavaScript and TypeScript placement and recognized exceptions. | `test/tooling.test.ts` | `pnpm check:test` | CLI fixtures exercise loose and attached comments and directives. |
| The Kotlin sample finds its bundled ruleset and EditorConfig. | `test/consumer/kotlin.ts` | `pnpm check:kotlin` | [Gradle continues](https://docs.gradle.org/9.9.1/userguide/command_line_interface.html#sec:continue_build_on_failure) after the expected test-source failure so the same run checks clean main sources and build logic. |
| | | | The check reads both source reports, verifies the failing task and exact diagnostics, and compares fixture bytes. |
| The [Markdown configuration](../skills/development/assets/markdown/.markdownlint-cli2.jsonc) checks hidden notes and unused link definitions. | `test/markdown-tooling.test.ts` | `pnpm check:test` | The frozen sample install runs its own `pnpm check` on passing and failing input without changing source. |

These checks exercise repository source and registered commands, not native host activation.
Installed-host activation, interactive invocation menus, and model adherence require direct host-session evidence.
Do not report those outcomes as verified from passing repository checks.

## CI timing

The Check workflow runs Core, Go toolchain, and Kotlin gates on separate Linux runners.
The Go toolchain gate also runs the shell and workflow checks that use Go commands.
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

| Host path | Case | Evidence |
| --- | --- | --- |
| Direct | [Source correction](../evals/development-natural-trigger/case.yaml) | Main loads Development and fixes the supplied bug without delegation. |
| Agent | [Worker completion](../evals/agent-completion-callback/case.yaml) | Main waits for the background worker and uses its completed result. |
