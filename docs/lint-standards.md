# Workgraph lint standards

This map covers standards selected from the [repository instructions](../AGENTS.md) and [Development guidance](../skills/development/SKILL.md).
The pillars describe the purpose of each standard.
The checks below describe their enforceable scope.

## JavaScript and TypeScript

[`check:ultracite`](../package.json) runs lint and formatter checks through Ultracite with type-aware lint enabled.
The repository and example checks use their chosen root config and load portable groups only through explicit imports.
The [lint configuration](../oxlint.config.ts) extends Ultracite core and adds local rules.
It loads the TSDoc and test-spacing plugins and the bundled declaration-comment plugin.
The [formatter configuration](../oxfmt.config.ts) extends its own Ultracite preset, excludes Markdown, and sets `trailingComma` to `none`.
Both retain the preset ignore patterns.

| Standard | Pillars | Effective check and scope |
| --- | --- | --- |
| Use blocks for control-flow bodies and `const` for stable bindings | Stability, consistency | Core `curly` and `prefer-const` report supported source forms. |
| Name regex captures and access them by name | Stability, maintainability | Core `prefer-named-capture-group` checks capture declarations. |
| | | Named access, including access to the full match, remains a review requirement. |
| Avoid repeated copying when growing an accumulator | Performance, maintainability | `oxc/no-accumulating-spread` reports growing an accumulator by spreading it in supported forms such as `reduce`. |
| Observe promise rejections and use explicit type imports | Stability, consistency | `typescript/no-floating-promises` checks discarded promises even with `void`. |
| | | `typescript/consistent-type-imports` requires separate type imports. |
| Document public API contracts | Stability, maintainability | Workgraph uses `tsdoc/require-export-tsdoc` in `format-only` mode to check existing TSDoc on supported TypeScript exports and class members. |
| | | Apply `required` mode only to paths whose public API has a documentation requirement. |
| | | Review covers the quality and completeness of public API documentation. |
| Keep JSDoc that callers and tools use | Stability, maintainability | The root and Node sample use the TypeScript compiler to check JSDoc type contracts in JavaScript. |
| | | Core `jsdoc/no-blank-blocks` rejects empty JSDoc blocks. |
| Justify TypeScript suppressions | Stability, maintainability | Core `typescript/ban-ts-comment` requires an explanation for `@ts-expect-error`. |
| Keep comments attached to declarations and preserve recognized directives | Stability, maintainability | `comments/no-body-comments` checks loose comments in source files and function bodies. |
| | | Core `no-inline-comments` also covers trailing comments. |
| Keep function bodies compact and separate sibling tests | Consistency, maintainability | `test-style/no-blank-lines-in-functions` skips blank lines in tokens, comments, recognized directive prologues, and recognized sibling test gaps. |
| | | `test-style/sibling-test-spacing` checks adjacent named `node:test` registrations resolved from their imports. |
| Keep formatting consistent and omit trailing commas | Consistency | `check:ultracite` checks the files selected by the formatter's preset and repository override. |
| Keep source compatible with the project compiler | Stability | `check:typescript` runs `tsc --noEmit` with [repository includes and exclusions](../tsconfig.json), including the configured JavaScript files and JSDoc. |

The TSDoc rule covers class declarations and class expressions resolved through local export lists.
The rule also checks public and protected members of class expressions that directly initialize an exported identifier binding or appear as a parenthesized default export.
The regex rule can accept an indexed access to a named capture.
Review changes to directives, literals, and evaluation order even when the formatter accepts them.
The preset sorts value imports, so applying its fixes can change initialization order when an imported module has top-level effects.

| Area | Confirmed difference and reason |
| --- | --- |
| Em dash | Workgraph checks authored headings and table cells that Sinon excludes so its broader Markdown rule remains intact. |
| Table separators | Workgraph preserves exact diagnostics and fixes for authored tables while matching Sinon's generated-document and license exemptions. |
| Relative skill links | Workgraph skips ordinary blockquotes, preserves bundled links and alerts for distributed instructions, and exempts only source-linked quotations, while Sinon masks quotations by syntax and rejects all relative destinations. |
| TSDoc | Workgraph retains wider export and member checks, including class expressions that directly initialize exported identifier bindings and parenthesized default-export class expressions. |
| Spacing | Workgraph recognizes named `node:test` imports and `suite` registrations, while Sinon recognizes Vitest, Jest, and Bun imports with different modifiers because each rule serves its repository's test framework. |
| Effective scope | Workgraph applies the common Markdown profile across its tracked Markdown and keeps the bundled skill and link checks. |
| | Sinon limits two rules in its root and uses both without that path limit in its materialized pnpm profile. |

## Markdown, native tooling, and validation

| Standard | Pillars | Effective check and scope |
| --- | --- | --- |
| Put each prose sentence on its own source line | Consistency, maintainability | [`check:markdownlint-cli2`](../.markdownlint-cli2.jsonc) loads the maintained [`docs/prose-format` rule](../rules/prose-format.ts) under its [MIT license](../rules/prose-format.LICENSE). |
| | | The rule checks sentences and semicolon joins in prose and in individual table cells. |
| Use TypeScript for repository scripts | Consistency, maintainability | `check:typescript-scripts` reports tracked and unignored untracked `.mjs` and `.cjs` files throughout the repository and `.js` files under `scripts/`. |
| | | The [allowlist](../scripts/typescript-script-allowlist.json) requires a nonempty reason for each listed path. |
| Keep Markdown source readable and use ASCII tree markers | Consistency, maintainability | [`check:markdownlint-cli2`](../.markdownlint-cli2.jsonc) honors Git ignores for `**/*.md` and applies `docs/no-em-dash`, `docs/table-separators`, and `docs/no-box-drawing`. |
| Report box-drawing characters in all Markdown content | Consistency, maintainability | `docs/no-box-drawing` includes code blocks and reports the first box-drawing character per line. |
| Keep links resolvable and skill metadata loadable | Stability, maintainability | `relative-links` checks relative link targets and headings. |
| | | `docs/no-relative-skill-links` checks that relative skill links target bundled skills. |
| | | `docs/skill-frontmatter` checks bundled frontmatter structure. |
| | | `check:skill-metadata` validates invocation policy and host prompt limits. |
| Keep shell hooks portable and formatted | Stability, consistency | `check:shell` runs ShellCheck and compares shfmt output for the tracked Husky hooks and shell scripts. |
| | | The shell policy checks those files for output redirection to `/dev/null`, portable unary tests, and simple exit guards outside test fixtures. |
| Validate the bundled Go and Kotlin source | Performance, stability, consistency | `check:go` validates workspace membership, runs the [.golangci.yaml profile](../.golangci.yaml) and NilAway, and checks a fresh Go consumer. |
| | | `check:kotlin` runs the wrapper's `ktlintCheck` on the build logic and a fresh sample that loads the custom ruleset and accepts both trailing-comma styles. |
| Validate workflows, issue forms, and plugin metadata | Stability, maintainability | `check:workflows` runs actionlint and reports literal inputs that equal approved defaults. |
| | | `check:issue-forms` validates the supported issue-form subset. |
| | | `check:plugin-version` checks release parity, package paths, and host metadata. |
| Check production dependencies for known advisories | Stability | `check:production-audit` runs `pnpm audit --prod`. |
| | | The package currently declares no production dependencies. |

The [tooling tests](../test/tooling.test.ts) exercise JavaScript and TypeScript lint inputs and cover Git hook arguments and status propagation.
The [Markdown tooling tests](../test/markdown-tooling.test.ts) exercise accepted and rejected inputs through Markdownlint and its CLI.
The distributed Markdown hidden-note rule has a test for its standalone consumer setup.
The root Markdown configuration does not load that rule.
The shell policy and Go workspace check use Workgraph's tracked files and repository tooling.
The workspace check compares `go.work` with tracked project modules and excludes modules under `test/fixtures/`.
The fresh Go consumer runs the copied asset as a standalone module with `GOWORK=off`.
The [action input registry](../.github/action-inputs.json) records declared inputs, the UTC snapshot date, and the resolved commit for each approved `uses` reference.
When approving a reference, read its action metadata through the GitHub API at that exact ref and verify it against the resolved commit.
Record literal defaults as runner-coerced strings, including the empty string for an explicit YAML null default.
Record a default as context-dependent only when the action metadata ties it to another input, the repository, or the runner.
Use an object with `contextDependent: true` and the documented condition for those defaults.
Use `null` for other inputs without a declared default.
The offline check uses the recorded snapshots, so refresh a moving tag's metadata when reviewing changes to its defaults.

## Local and hosted gates

| Entry point | Pillars | Effective check and scope |
| --- | --- | --- |
| [.husky/pre-commit](../.husky/pre-commit) | Stability, consistency, maintainability | Husky dispatches to `pnpm run pre-commit`. |
| | | The script checks staged whitespace, runs the common validators, and selects additional tests and native lint gates from staged paths. |
| [.husky/pre-push](../.husky/pre-push) | Stability, consistency, maintainability | Husky dispatches to `pnpm run pre-push`, which runs the full `check` gate. |
| [GitHub Actions](../.github/workflows/check.yml) | Stability, consistency | Linux installs from the frozen lockfile, runs the full `check` gate, and validates both Claude package entry points with strict mode. |
| | | macOS runs the Node hook tests without a development dependency install. |

Ultracite is the repository entry point for Oxlint and Oxfmt in local checks, fixes, tests, and CI.
Security and authority boundaries, semantic-preserving edits, and the relevance of a test or comment remain review responsibilities.
