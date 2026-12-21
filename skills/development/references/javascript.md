# JavaScript

## Code style

Use `const` for bindings that do not change and `let` only when reassignment is required.
Use braces for control-flow bodies, including multi-statement branches.
Keep JSX expressions small and move non-trivial decisions into named functions or values.
Use semantic elements before adding ARIA roles.

## JavaScript runtime behavior

Minimize `undefined` in new or changed code and prefer `null` when a value is needed.
Do not require bulk conversion of existing `undefined` uses.
Review behavior before changing constructs that depend on `undefined`, including default parameters and optional chaining.
For null cleanup, early-return inversion, and discarded-call replacement, meet functional requirements without preserving existing evaluation order for its own sake.

Let functions with no result finish naturally.
Use `return;` for early exits in those functions.
Keep `return undefined;` when another path returns a value and the caller expects an absent result, including optional cleanup callbacks.
Preserve inferred or declared return types.
Keep required exits, labels, `finally` behavior, loop effects and async contracts.

Do not use the unary `void` operator in statements or expressions.
Call synchronous functions directly and remove no-op statements such as `void 0;`.
Return a Promise when the caller owns completion or await it before dependent work.
Preserve required callback return contracts, async signatures, and concurrency.
Propagate rejections to the caller or handle them explicitly without ignoring them, including in background work.
Preserve parallel execution when needed, using an explicit error-handling path such as a non-ignoring `catch`.
Do not use an empty `catch` or catch and ignore errors.

Prefer `await` to promise chaining for sequential work.
Prefer `await` with `try` and `catch` to `Promise.catch` when that structure preserves the required error boundary.

Use iterative traversal or an explicit work list when input depth can exceed the stack.

## Declaration documentation

Preserve type information carried by JSDoc, including information consumed by TypeScript checkJs.
Remove empty JSDoc blocks and tags added solely to satisfy a lint requirement.

## Adopt the Oxlint groups

For a standalone project, copy the [Node sample](../assets/nodejs/) with its dotfiles and lockfile, excluding any local `node_modules/`.
Rename these files in the standalone copy:

| Sample | Standalone project |
| --- | --- |
| `oxlint.config.sample.ts` | `oxlint.config.ts` |
| `oxfmt.config.sample.ts` | `oxfmt.config.ts` |

Keep the sample names in Workgraph so [Oxfmt](https://oxc.rs/docs/guide/usage/formatter/config) and [Oxlint](https://oxc.rs/docs/guide/usage/linter/nested-config) use the repository settings there.
Keep the [comment plugin](../assets/nodejs/plugins/comments.ts) and example sources at their original relative paths.
The standalone sample targets Node.js 24.
For another runtime, align the following with the consumer's supported versions:

- `engines.node`
- TypeScript preset
- `@types/node`

Run these commands from the consumer root.

```sh
pnpm install --frozen-lockfile
pnpm check
```

The sample uses [tsrs for type-aware linting](https://oxc.rs/blog/2026-12-18-tsrs-7-1).
Oxlint 1.92 or later selects `tsrs-lint` automatically when `tsrs` is installed alongside `oxlint` and `typeAware` is enabled.
The separate `tsc` command checks the full project, including files outside the lint scope.
For an existing project, merge the selected `jsPlugins` entries and overrides into its root config.
Keep existing rules and formatter settings.
Adapt the source globs.
Merge the sample's JSDoc rule settings if the project adopts its JSDoc policy.
The comments check needs the local rule.
The indexed named capture check needs `eslint-plugin-regexp`.
Let CI select pnpm from `packageManager` and provision Node where the project needs it.

## Return paths

Keep `typescript/consistent-return` enabled for type-aware checks.
Test an inferred function that returns a number on one path and `undefined` on another.
If `unicorn/no-useless-undefined` rejects the explicit return and `typescript/consistent-return` rejects a bare return, disable only `unicorn/no-useless-undefined` where these checks overlap.
The sample applies type-aware checks to both JavaScript and TypeScript across `src`.
Verify that a missing return still fails for a declared `number` result.

## Discarded values and Promises

Use the [sample override](../assets/nodejs/oxlint.config.sample.ts) with type-aware linting.
Keep both checks active even for calls prefixed with `void`.
For the Promise cases, let `save` return a Promise.

| Input | Expected result |
| --- | --- |
| `void document.title;` | `eslint/no-void` |
| `const value = void document.title;` | `eslint/no-void` |
| TypeScript `void` return type | Pass |
| `save();` | `typescript/no-floating-promises` |
| `void save();` | `typescript/no-floating-promises` |
| `await save();` in an async function | Pass |

## Playwright tests

Scope `eslint-plugin-playwright` and `playwright/missing-playwright-await` to Playwright test files.
Verify that an unawaited `expect(locator).toBeVisible()` fails and the awaited assertion passes.
Leave `includePageLocatorMethods` off when tests call synchronous DOM methods such as `button.click()` inside `page.evaluate`.
Enable it only where the matched calls are asynchronous Playwright methods.
Keep type-aware checks on locator calls.

## JavaScript body comments

Apply the comment override from the shared Oxlint config to the project's `*.{js,jsx,mjs,cjs}` paths when the project adopts it.
The rule flags standalone and trailing line comments and block comments in block-bodied functions, methods, and callbacks.
It preserves declaration JSDoc, standalone [type declarations](https://www.typescriptlang.org/docs/handbook/jsdoc-supported-types.html#typedef-callback-and-param) such as `@typedef`, recognized tool directives and legal markers.
Comments outside block-bodied functions remain subject to the consumer's existing checks.
Verify the consumer before moving or deleting a directive.
The rule supplies diagnostics without editing source.

This JavaScript example has a loose block comment and a trailing workaround note.

```js
function render(label) {
  /* Restore the old rendering path if this fails. */
  return label.trim(); // Temporary fix.
}
```

This example keeps the parameter type consumed by `checkJs`.

```js
/**
 * @param {string} label
 */
function render(label) {
  return label.trim();
}
```
