# Verification map

Choose the check for the behavior you changed.
Follow [contributor setup](../AGENTS.md#setup) before running the [package scripts](../package.json).

## Package and repository checks

| Change | Run | What to inspect |
| --- | --- | --- |
| Host manifests, catalogs or shipped skills | `pnpm check:plugin-version origin/main` | The [package check](../test/validation/plugin-version.ts) compares versions, rejects startup hooks and root manifest shadowing, and checks that bundled files stay inside the plugin. |
| Skill metadata and invocation | `pnpm check:skill-metadata` | The [metadata tests](../test/skill-metadata.test.ts) exercise YAML, Unicode and byte limits, path containment and invocation policy. |
| Markdown links or prose | `pnpm check:markdownlint-cli2` | Check local files and headings, then verify the [copied rules](../skills/development/references/markdown.md#copy-rules-into-an-existing-project) if the loader changes. |
| GitHub issue forms | `pnpm check:issue-forms` | Compare required fields and identifiers with the [supported form schema](../.github/scripts/issue-forms.ts). |
| YAML filenames | `pnpm check:yaml` | Keep exceptions for consumers that require `.yml` in the [allowlist](../test/validation/yaml-extension-allowlist.json). |
| Dependency declarations | `pnpm check:catalog` | The [catalog check](../test/validation/check-catalog-versions.ts) covers the root and bundled manifests. |

Use `pnpm check:test:core` for the repository fixtures, including [conventions](../test/conventions.test.ts), [package validation](../test/validation.test.ts), [TSDoc and lint diagnostics](../test/tooling.test.ts) and [Markdown parsing and fixes](../test/markdown-tooling.test.ts).
Run `pnpm check:test` to include the toolchain tests, Node consumer and ast-grep cases.

The conventions suite checks [Oxlint plugin discovery](../test/validation/lint-config.ts) on all 65,536 directed graphs of four configurations.
Every reachable configuration has a path of at most three edges, so the suite uses those paths to predict which direct and override plugins must appear exactly once.
The CLI fixtures check module resolution separately.

## Consumer checks

| Sample | Run | Evidence |
| --- | --- | --- |
| [Node](../skills/development/assets/nodejs/package.json) | `pnpm check:test:node-consumer` | The [copied project](../test/consumer/node.ts) checks JavaScript types, Promise diagnostics, React Compiler diagnostics, effect boundaries and nested TypeScript entry points with hidden imports. |
| [Markdown](../skills/development/assets/markdown/.markdownlint-cli2.jsonc) | `node --test test/markdown-tooling.test.ts` | The [sample test](../test/markdown-tooling.test.ts) installs from the lockfile and checks passing and failing files without changing their contents. |
| [Go](../skills/development/assets/golang/go.mod) | `pnpm check:go:consumer` | The [Go consumer](../test/consumer/go.ts) checks comment handling, `continue`, version-aware value iteration and shell formatting in a temporary module. |
| [Python and Rust](../skills/development/assets/ast-grep/) | `pnpm check:test:ast-grep` | The native runner checks both rules against [passing and failing inputs](../test/fixtures/ast-grep/cases/). |
| [Kotlin and Java](../skills/development/assets/gradle/build.gradle.kts) | `pnpm check:kotlin` | The [Kotlin consumer](../test/consumer/kotlin.ts) checks the failing task, both source reports, exact diagnostics and fixture bytes. |

The Gradle consumer expects `ktlintTestSourceSetCheck` and `checkstyleTest` to reject the test sources.
[Gradle continues](https://docs.gradle.org/9.9.4/userguide/command_line_interface.html#sec:continue_build_on_failure) so the same run checks clean main sources and build logic.
Only [build logic compilation](../test/consumer/gradle-compile-cache.gradle) can reuse cached task output.
All lint reports must come from the current run.

Package checks establish what ships.
Use a fresh host session to verify discovery, interactive selection and behavior.

## Verify the bundled Markdown rules

Run `node --test test/markdown-tooling.test.ts` from the repository root.

| Case | Evidence |
| --- | --- |
| Prose | The [prose fixtures](../rules/fixtures/prose-format/) check sentence boundaries and semicolon joins without rewriting the files. |
| Box drawing | The diagnostic identifies the first UTF-16 position on each affected line without offering a fix. |
| Copied project | The installed sample checks prose, tree markers, hidden notes and unused definitions without the repository configuration. |

## CI timing

Use the [Check workflow](../.github/workflows/check.yaml) to find the Linux suite responsible for a failed command.
For the combined validation window, compare the earliest validation-step start with the latest validation-step finish in the same run.
Exclude setup, dependency installation and the separate `pnpm claude:check` step.
Report end-to-end job times separately.
The first-run goal is 30 seconds per parallel gate.

Use the workflow's `measure` input to assess the prepared budget on one Linux runner.
Compare the median and slowest full run with the limits in the workflow after the initial warmup.
Record the runner image, cache state, sample range and failures before claiming an improvement.
The [Kotlin runner](../test/consumer/kotlin.ts) can reuse a Gradle daemon even though each run uses a fresh sample.

## Native evaluation cases

Run the following case in a trusted checkout.

| Case | What to observe |
| --- | --- |
| [Development](../evals/development-direct/case.yaml) | The returned Python function isolates default lists and updates a supplied list in place, including an empty one. |

This case selects a skill explicitly, so use `--ablation none`.
To verify automatic selection, repeat with a natural request that leaves out the skill name.
Try a nearby request outside that skill’s scope and inspect the host’s recorded skill selection.

```sh
claude plugin eval ./ --case development-direct --ablation none --no-publish
```

Inspect individual outcomes and tool results, including incomplete runs.
To compare releases, repeat the same case with matching inputs, tool grants and model settings.
The [native evaluation guide](https://code.claude.com/docs/en/plugin-evals) covers sandboxing and grader configuration.

For an upgrade, install the earlier release in an isolated host profile, update it through the [host adapter](../README.md#install) and check the active version and enabled state.
Compare the installed skill directories with the release and verify that retired entries disappeared from discovery.
Run the case from the updated package before attributing behavior to that release.
