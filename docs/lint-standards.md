# Workgraph lint decisions

The effective rules live in `.markdownlint-cli2.jsonc`, `oxlint.config.ts`, `oxfmt.config.ts`, and the `package.json` scripts.
This page records decisions those files do not explain.

## Non-default choices

| Area | Decision and reason |
| --- | --- |
| TSDoc | `tsdoc/format-export-tsdoc` checks multiline formatting only when an export or member has TSDoc. |
| TypeScript directives | TypeScript rejects unused `@ts-expect-error` directives and lint rejects `@ts-ignore` and `@ts-nocheck` without requiring explanatory prose. |
| Comments | `comments/no-body-comments` runs with its module-scope option to check loose comments across source files, while comment usefulness remains a review decision. |
| Test spacing | `test-style/no-blank-lines-in-functions` and `test-style-spacing/sibling-test-spacing` recognize `node:test` imports and registrations. |
| Trailing commas | Oxfmt sets `trailingComma` to `none` for this repository. |
| Type checks | `pnpm check:typecheck` runs `tsc` without emitting files. |
| | Oxlint uses type information for lint rules without repeating compiler diagnostics. |

## Dependency audit

The root `check:production-audit` contacts the pnpm registry and checks only production dependencies.
The root manifest currently declares none, so the check guards future additions rather than auditing the development toolchain.
The configured Dependabot npm update target is the root package.
The Node and Markdown sample lockfiles are separate and the frozen consumer checks verify consistency, not the absence of advisories.

## Differences from upstream Sinon

Workgraph adapts the Sinon Harness checks.
The upstream Apache-2.0 license is retained in `LICENSES/sinon-harness.txt`.

| Area | Confirmed difference and reason |
| --- | --- |
| Em dash | Workgraph checks authored headings and table cells that Sinon excludes so its broader Markdown rule remains intact. |
| Table separators | Workgraph preserves exact diagnostics and fixes for authored tables while matching Sinon's generated-document and license exemptions. |
| Relative skill links | Workgraph skips ordinary blockquotes, preserves bundled links and alerts for distributed instructions, and exempts only source-linked quotations, while Sinon masks quotations by syntax and rejects all relative destinations. |
| TSDoc | Workgraph retains wider export and member checks, including class expressions that directly initialize exported identifier bindings and parenthesized default-export class expressions. |
| Spacing | Workgraph checks direct and awaited registrations from named, default and namespace `node:test` imports, while Sinon supports Vitest, Jest and Bun with their own modifiers. |
| Effective scope | Workgraph applies the common Markdown profile across its tracked Markdown and keeps the bundled skill and link checks. |
| | Sinon limits two rules in its root and uses both without that path limit in its materialized pnpm profile. |

## Action input registry

The [action input registry](../.github/action-inputs.json) records declared inputs, the UTC snapshot date, and the resolved commit for each approved `uses` reference.
When approving a reference, read its action metadata through the GitHub API at that exact ref and verify it against the resolved commit.
Record literal defaults as runner-coerced strings, including the empty string for an explicit YAML null default.
Record a default as context-dependent only when the action metadata ties it to another input, the repository, or the runner.
Use an object with `contextDependent: true` and the documented condition for those defaults.
Use `null` for other inputs without a declared default.
The offline check requires a snapshot for every remote action step, so refresh a moving tag's metadata when reviewing changes to its defaults.
