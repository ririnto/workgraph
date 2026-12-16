---
metadata:
  reference:
    Markdownlint CLI2 custom rules:
      url: https://github.com/DavidAnson/markdownlint-cli2#markdownlint-cli2jsonc
    Markdownlint relative-links plugin:
      url: https://github.com/theoludwig/markdownlint-rule-relative-links
---

# Copy Markdownlint rules

Run these examples from the root of the project adopting the rule.
Use Markdownlint CLI2 with a Node.js runtime that can load TypeScript.
Merge the selected entries from the [Workgraph configuration](../.markdownlint-cli2.jsonc) into your existing configuration.
Keep your file selection, ignores and unrelated rules.

## Prose formatting

Copy [the rule](../rules/prose-format.ts) and its [MIT license](../rules/prose-format.LICENSE) into `rules/`.
Register `rules/prose-format.ts` under `customRules`.
If you disable rules by default, enable `docs/prose-format` in `config`.
The rule has no runtime imports.

Use one sentence per source line in headings, paragraphs and list items.
A sentence can span lines.
The rule checks each table cell separately, skips code and inline links, and reports common semicolon joins.
An abbreviation followed by a capitalized word can look like a sentence boundary in English.
Review the reported text before editing it.
Even with `--fix`, the rule leaves the file unchanged.

Run the examples separately.
The first should pass and the second should exit with code 1 and report `docs/prose-format` on line 3.

```sh
printf '# Example\n\nStart the service.\nCheck its status.\n' | pnpm exec markdownlint-cli2 --no-globs -
printf '# Example\n\nStart the service. Check its status.\n' | pnpm exec markdownlint-cli2 --no-globs -
```

For broader coverage, copy the [prose fixtures](../rules/fixtures/prose-format/) and follow the `copied CLI rules preserve exact diagnostics and bytes` test in [the Markdown tooling suite](../test/markdown-tooling.test.ts).
That test copies the `.md.txt` inputs to `.md` files before linting.

## Box drawing

Copy [the rule](../rules/no-box-drawing.ts) and its [MIT license](../rules/no-box-drawing.LICENSE) into `rules/`.
Register `rules/no-box-drawing.ts` under `customRules` and enable `docs/no-box-drawing` in `config`.
Remove the old box-drawing entry from `search-replace` once the new check works.
Remove the registration and dependency only if no other rules use them.

The rule checks U+2500 through U+257F even in code blocks.
The first example uses ASCII tree markers and should pass.
The second writes U+2500 as UTF-8 and should report `docs/no-box-drawing` on line 3.

```sh
printf '# Example\n\n+-- child\n' | pnpm exec markdownlint-cli2 --no-globs -
printf '# Example\n\n\342\224\200 child\n' | pnpm exec markdownlint-cli2 --no-globs -
```

## Run the repository tests

In a Workgraph checkout, run the [Markdown tooling suite](../test/markdown-tooling.test.ts) from the repository root.

```sh
node --test --test-name-pattern='box drawing|copied CLI rules' test/markdown-tooling.test.ts
```

The box drawing case checks the first UTF-16 position on each line and verifies that the rule offers no fix.
To keep that coverage in another project, copy the case with its imports, box drawing fixtures and the `lintRules`, `position` and `diagnostics` helpers.
Adjust the rule import to match the destination in your project.
Run the consumer's test command against the file you created.

Before replacing a rule with the same ID in Workgraph, run `pnpm check:markdownlint-cli2` and `pnpm check:test`.

## Other Markdown checks

Keep `markdownlint-rule-relative-links` for local path and heading checks.
Keep skill-link checks tied to your repository's package layout.
See [Workgraph lint decisions](lint-standards.md) for the choices those files do not show.
