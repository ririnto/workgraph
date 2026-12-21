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

1. Copy the [Node sample](../assets/nodejs/) with its dotfiles and lockfile, excluding `node_modules/`.
2. Rename `oxlint.config.sample.ts` and `oxfmt.config.sample.ts` by removing `.sample`.
3. Run `pnpm install --frozen-lockfile` and `pnpm check` in the copy.

For an existing project, merge the selected overrides and their plugins into the root config.
Keep the [comment plugin](../assets/nodejs/plugins/comments.ts) at the relative path used by the config.
[Oxlint with tsrs](https://oxc.rs/blog/2026-12-18-tsrs-7-1) checks linted source, while `tsc` covers the full project.

## Return paths and Promises

Check that an inferred function can return `undefined` explicitly but a declared `number` result cannot fall through.
A `void` prefix does not handle a rejected Promise.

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
