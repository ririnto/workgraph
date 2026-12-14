# TypeScript

## Project configuration

Use TypeScript for first-party JavaScript configuration, scripts, tests and application source.
Migrate existing `.js`, `.mjs`, `.cjs` and `.jsx` files with their callers, keeping fixtures that test a specific file format.
If a runtime requires JavaScript, generate it from TypeScript at build or package time and preserve the module format and minimum runtime version.
Test the native loader and the packaged entry point on the minimum supported runtime.

For Node.js 24 checks, start with `@tsconfig/node-lts` 24.x.
For a Vite + React browser project, start with `@tsconfig/vite-react`.
First compare the current config with one that contains only `extends` for the selected preset.
Keep only the overrides needed to preserve source coverage, emitted output and the strength of existing checks.

For a new Node.js 24 project with TypeScript, copy the [TypeScript config example](../assets/typescript/tsconfig.json) over the `tsconfig.json` in the [shared Node lint project](javascript.md#adopt-the-oxlint-groups).
It adds `noEmit` and includes TypeScript files anywhere in the project, including dotfiles and files in dot directories.
Run `pnpm check` for both checks or select `pnpm check:typecheck` for type checking and `pnpm check:lint` for type-aware linting of `src`.

For each source extension already eligible in the project, use these four `include` patterns, replacing `E` with that extension.

- `**/*.E`
- `**/.*/**/*.E`
- `**/.*.E`
- `**/.*/**/.*.E`

The recursive dotfile pattern covers root dotfiles.
Keep the existing project roots and compiler boundaries.
Exclude only paths verified to contain non-source material for that project.
Check TypeScript's wildcard behavior with the project's compiler version.
The hidden-directory patterns explicitly match one hidden directory segment.
Check paths with multiple hidden directory segments separately when they are in scope.
Imports and references can bring files into the program even when the include patterns do not select them as roots.

Capture the compiler's root selection and actual program membership before and after each configuration change.
Use `tsc --showConfig` and `tsc --listFilesOnly` with the project's config and compiler version.
You can use equivalent compiler evidence for that compiler version.
Probe ordinary files and dotfiles at the root, under ordinary directories, and under hidden directories.
Include ordinary subdirectories of hidden directories and hidden directories below ordinary directories.
Check for newly selected generated files and metadata.
Account for every membership difference and preserve prior membership apart from intended new eligible inputs.

Set or inherit `"noEmit": true` once in the check config where possible.
Omit redundant `--noEmit` and `-p tsconfig.json` from the check command.
Preserve framework flags, project reference order and builds that emit JavaScript or declarations.
Share settings with `extends` and document the requirement for each separate config.
Verify a passing case and a deliberate type error, then compare emitted files and paths for each entry point.

## Code style

Follow the [JavaScript code style](javascript.md#code-style) for bindings, JSX, and semantic HTML.
Use `readonly` for TypeScript properties and arrays that must not change.
Preserve the binding's TypeScript type when inlining values.

For values, exits, promises, and error boundaries, follow [JavaScript runtime behavior](javascript.md#javascript-runtime-behavior) and preserve TypeScript types.
Use recursion only when the call bound is stack-safe and the recursive form is clearer.

## Declaration documentation

Follow documented project API and tooling requirements for TSDoc, including required tags and formatting.

## Body comments

When the project adopts body-comment checks, apply the comment override from the [shared Oxlint config](../assets/nodejs/oxlint.config.sample.ts) to its `ts`, `tsx`, `mts`, and `cts` paths.
Use the [frozen Ultracite example](javascript.md#adopt-the-oxlint-groups) to check both languages with one local installation.
The [JavaScript placement and exceptions](javascript.md#javascript-body-comments) also apply to TypeScript.
The rule recognizes TSDoc attached to local TypeScript declarations and existing TypeScript directives.
Keep the project's independent rules for TSDoc quality and suppressions.
Fix correctness and safety problems in the source.
For a justified `@ts-expect-error`, explain the specific exception.

Matching code in `session.ts` has an unattached block comment before a return statement.

```ts
function read(): string {
  /** Keep this until the session layout changes. */
  return "active";
}
```

The same file passes this rule with a contract on a declaration.

```ts
function read(): string {
  /** Persisted status accepted by version one of the protocol. */
  const status = "active";
  return status;
}
```

## Adopt a regexp result rule for JavaScript and TypeScript

Use named fields in parser APIs.
When the project opts into checking remaining indexed access, install a compatible version of `eslint-plugin-regexp` as a development dependency.
Oxlint [tests this package for compatibility](https://oxc.rs/docs/guide/usage/linter/js-plugins.html#known-supported-eslint-plugins).
Verify the selected plugin version with the project's Node and Oxlint versions.
Merge the regexp plugin and its override from the [shared Oxlint config](../assets/nodejs/oxlint.config.sample.ts) and adapt the override to the intended paths and exceptions.

Use the consumer's configured read-only lint command on a matching and a passing case in each language.
The [rule](https://ota-meshi.github.io/eslint-plugin-regexp/rules/prefer-result-array-groups.html) reports `[1]` in this example because it resolves the index to the named capture `id`.

```js
export const id = /item=(?<id>\d+)/u.exec("item=42")?.[1];
```

Use `.groups` for named captures.
Index `[0]` holds the full regexp match and passes this rule, as does an ordinary array lookup.
For a pattern you own, an outer named capture can expose the entire match as a named field.

```js
export const id = /item=(?<id>\d+)/u.exec("item=42")?.groups?.id;
export const item = /(?<item>item=\d+)/u.exec("item=42")?.groups?.item;
```

Before adding a capture to an existing pattern, check numeric backreferences, positional consumers, and any API that exposes the match array.
