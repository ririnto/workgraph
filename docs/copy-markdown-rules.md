---
metadata:
  reference:
    Markdownlint CLI2 custom rules:
      url: https://github.com/DavidAnson/markdownlint-cli2#markdownlint-cli2jsonc
    Markdownlint relative-links plugin:
      url: https://github.com/theoludwig/markdownlint-rule-relative-links
---

# Copy Markdownlint rules

## Prose formatting

Copy [the maintained rule](../rules/prose-format.ts) and its [MIT license](../rules/prose-format.LICENSE) into your repository's `rules/` directory.
Copy the [valid and invalid fixtures](../rules/fixtures/prose-format/) and use the CLI2 probe in [the Markdown tooling tests](../test/markdown-tooling.test.ts) as a reference.
Add `"rules/prose-format.ts"` to `customRules` in `.markdownlint-cli2.jsonc`.
If the configuration disables rules by default, set `"docs/prose-format": true` in `config`.
Use Markdownlint CLI2 with a Node.js runtime that can load TypeScript.
The rule has no runtime imports.

`docs/prose-format` checks headings and paragraphs, including list items, for multiple sentences on one source line and for common semicolon joins.
The rule uses English punctuation patterns and allows sentences to span multiple lines.
Some abbreviations followed by a capitalized word can match the sentence pattern.
The rule checks each table cell on its own and skips code and inline links.
Even with `--fix`, the rule reports diagnostics without editing files.

From your repository root, run the configured loader against one sentence per line and then two sentences on one line.

```sh
printf '# Example\n\nStart the service.\nCheck its status.\n' | pnpm exec markdownlint-cli2 --no-globs -
printf '# Example\n\nStart the service. Check its status.\n' | pnpm exec markdownlint-cli2 --no-globs -
```

The first command exits with code 0.
The second command exits with code 1 and reports `docs/prose-format` on line 3.
In Workgraph, run `pnpm check:markdownlint-cli2` and `pnpm check:test` before replacing a rule with the same ID.

## Box drawing

Copy [the maintained rule](../rules/no-box-drawing.ts) and its [MIT license](../rules/no-box-drawing.LICENSE) into your repository's `rules/` directory.
Copy the `box drawing reports the first UTF-16 match per line and has no fix` case from [the Markdown tooling tests](../test/markdown-tooling.test.ts) into `test/no-box-drawing.test.ts`.
Include the `lintRules`, `position`, and `diagnostics` functions and the `boxRule`, `characters`, `boxInput`, `boxDetail`, and `boxPoints` constants before the case.
Copy the imports for `assert`, `test`, `applyFixes`, `LintError`, `Rule`, `lint`, and `noBoxDrawing`.
Add `"rules/no-box-drawing.ts"` to `customRules` and set `"docs/no-box-drawing": true` in `config` in `.markdownlint-cli2.jsonc`.
Remove the old box-drawing entry from `search-replace`.
If no other rules use `search-replace`, remove the plugin registration and dependency.

`docs/no-box-drawing` checks U+2500 through U+257F in Markdown source, including code.
Use `+--` and `|` for ASCII trees.

Run `pnpm exec markdownlint-cli2` and `node --test test/no-box-drawing.test.ts` from the repository root.

## Other Markdown checks

Keep `markdownlint-rule-relative-links` for local path and heading checks.
Keep skill-link and frontmatter checks tied to your repository's package layout.
See [Workgraph lint standards](lint-standards.md#markdown-native-tooling-and-validation) for this repository's other rules and their effective scopes.
