---
metadata:
  reference:
    Markdownlint CLI2 custom rules:
      url: https://github.com/DavidAnson/markdownlint-cli2#markdownlint-cli2jsonc
    Markdownlint relative-links plugin:
      url: https://github.com/theoludwig/markdownlint-rule-relative-links
---

# Copy Markdownlint rules

Use Markdownlint CLI2 with a Node.js runtime that can load TypeScript.
Run the examples from the root of the project adopting the rule.

## Select rules

| Check | Rule | License |
| --- | --- | --- |
| Separate sentences in Markdown prose | [docs/prose-format](../assets/markdown/rules/prose-format.ts) | [MIT](../assets/markdown/rules/prose-format.LICENSE) |
| Use ASCII tree markers | [docs/no-box-drawing](../assets/markdown/rules/no-box-drawing.ts) | [MIT](../assets/markdown/rules/no-box-drawing.LICENSE) |

1. Copy each selected rule and its license into `rules/`.
2. Merge its `customRules` path and `config` entry from the [sample configuration](../assets/markdown/.markdownlint-cli2.jsonc).
3. Keep the project's file selection, ignores and unrelated rules.
4. Run the matching examples below separately and check the exit status and diagnostic.

## Prose formatting

- Use one sentence per source line in headings, paragraphs and list items.
- A sentence can span lines.
- The rule checks each table cell separately, skips code and inline links, and reports common semicolon joins.
- An abbreviation followed by a capitalized word can look like a sentence boundary in English.
- Review the reported text before editing because the rule leaves the file unchanged even with `--fix`.

The first command should pass and the second should exit with code 1 and report `docs/prose-format` on line 3.

```sh
echo '# Example

Start the service.
Check its status.' | pnpm exec markdownlint-cli2 --no-globs -
echo '# Example

Start the service. Check its status.' | pnpm exec markdownlint-cli2 --no-globs -
```

## Box drawing

The rule checks U+2500 through U+257F even in code blocks.
The first command should pass and the second writes U+2500 as UTF-8 and should report `docs/no-box-drawing` on line 3.

```sh
echo '# Example

+-- child' | pnpm exec markdownlint-cli2 --no-globs -
printf '# Example\n\n\342\224\200 child\n' | pnpm exec markdownlint-cli2 --no-globs -
```

Remove the old box-drawing entry from `search-replace` once the new check works.
Remove the registration and dependency only if no other rules use them.

## Other Markdown checks

- Keep `markdownlint-rule-relative-links` for local path and heading checks.
- Keep skill-link checks tied to your repository's package layout.
