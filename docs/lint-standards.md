# Workgraph lint decisions

Start with the [Markdown rules](../.markdownlint-cli2.jsonc), [Oxlint rules](../oxlint.config.ts), [formatter](../oxfmt.config.ts) and [check commands](../package.json).
To adopt individual Markdown rules, use the [copy guide](../skills/development/references/markdown.md#copy-rules-into-an-existing-project).

## Non-default choices

- Format existing TSDoc without requiring comments on every export or member.
- Use `@ts-expect-error` for a verified type error so the compiler catches a directive that outlives the error.
- Review comment usefulness separately from the [placement check](../skills/development/assets/nodejs/plugins/comments.ts).
- Check unhandled Promises independently of unary `void`, which can also discard synchronous values.

An inferred function can return a value on one path and `undefined` on another.
The preset's `unicorn/no-useless-undefined` rejects the explicit absent result while `typescript/consistent-return` rejects a bare return.
Workgraph keeps the missing-return diagnostic and permits explicit `undefined`.
Compare `optional-result.ts` and `missing-result.ts` in the [root lint cases](../test/tooling.test.ts).
The [Node consumer](../test/consumer/node.ts) also checks a React effect that returns either a cleanup function or `undefined`.

## Dependency audit

The root `check:production-audit` contacts the pnpm registry and checks only production dependencies.
The root manifest currently declares none, so the check guards future additions rather than auditing the development toolchain.
Check the [Dependabot targets](../.github/dependabot.yaml) before assuming an update covers a sample.
Audit the [Node](../skills/development/assets/nodejs/pnpm-lock.yaml) and [Markdown](../skills/development/assets/markdown/pnpm-lock.yaml) dependency graphs separately.
A frozen install verifies lockfile consistency but cannot rule out advisories.

## Differences from upstream Sinon

Workgraph adapts the Sinon Harness checks.
The upstream Apache-2.0 license is retained in `LICENSE`.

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
