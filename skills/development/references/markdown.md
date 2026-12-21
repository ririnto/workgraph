---
metadata:
  reference:
    Markdownlint CLI2 custom rules:
      url: https://github.com/DavidAnson/markdownlint-cli2#markdownlint-cli2jsonc
    Markdownlint relative-links plugin:
      url: https://github.com/theoludwig/markdownlint-rule-relative-links
---

# Markdown

## Structure Markdown

| Content | Format |
| --- | --- |
| Short explanation | A paragraph with one sentence per source line |
| Steps in order | A numbered list |
| Parallel items | A bulleted list with one item per entry |
| Items grouped by category | A parent item per category with a child item for each entry |
| Options with shared criteria | A table with one row per option |

Use at most one sentence per list item or table cell.
Put an additional sentence for a table cell in a continuation row with the preceding cells blank.
Use continuation rows in place of HTML breaks such as `<br>`.

> [!IMPORTANT]
>
> Put a line containing only `>` after the Alert marker.
> Leave a blank line between the Alert and the next block.

| Scenario | Contract | Evidence |
| --- | --- | --- |
| Cache limit | The application holds entries up to a configured limit. | A test records the cache size before the limit. |
| | | A second assertion checks eviction at the limit. |

## Markdown hidden notes

When the project adopts these checks, use the [Markdownlint CLI2 setup](#adopt-markdownlint-cli2-checks) for `**/*.md`.
The `comments/no-hidden-notes` rule flags parsed block and inline HTML comments in Markdown, including comments nested in Markdown lists and quotes.
It ignores fenced and inline code, recognized Markdownlint and Prettier directives, and legal markers.
For a template or generated marker with an actual consumer, set `allowed` to the exact comment body in that directory's lint config.
Keep markdownlint's existing ignores for generated or vendored paths.
HTML nested inside a raw HTML element, rendered descriptions, and scope decisions require review.

The built-in `link-image-reference-definitions` rule reports unused or duplicate link definitions.
An empty `ignored_definitions` list also checks the hidden reference form `[//]: # (note)`.
Retain other consumer settings where they serve a documented interface.

Matching content contains a hidden workaround.

```markdown
<!-- Keep this workaround until the next refactor. -->
```

Non-matching content uses a Markdownlint directive and displays a comment as a code example.

```markdown
<!-- markdownlint-disable-next-line line-length -->
Use `<!-- sample -->` as the marker in examples.
```

## Adopt Markdownlint CLI2 checks

Use a Node.js runtime that supports type stripping.

### Start a standalone project

The sample checks fenced code, heading scope, inline HTML, compact tables and relative links.
It also loads the custom rules below.

1. Copy the [Markdown sample](../assets/markdown/) without any local `node_modules/`.
   - Include the [hidden configuration](../assets/markdown/.markdownlint-cli2.jsonc).
   - Keep the [.gitignore](../assets/markdown/.gitignore) that excludes dependencies.
   - Keep the lockfile.
2. From the copy, run `pnpm install --frozen-lockfile` and `pnpm check`.

### Copy rules into an existing project

| Check | Rule |
| --- | --- |
| Separate sentences in prose | [docs/prose-format](../assets/markdown/rules/prose-format.ts) |
| Use ASCII tree markers | [docs/no-box-drawing](../assets/markdown/rules/no-box-drawing.ts) |
| Flag em dashes in authored prose | [docs/no-em-dash](../assets/markdown/rules/no-em-dash.ts) |
| Check table separators | [docs/table-separators](../assets/markdown/rules/table-separators.ts) with `no-em-dash.ts` for shared helpers |
| Report hidden notes | [comments/no-hidden-notes](../assets/markdown/rules/comments.ts) |
| Report unused or duplicate link definitions | Built-in `link-image-reference-definitions` |

1. Copy the selected custom rules into `rules/`.
2. Merge their `customRules` paths and the selected `config` entries from the [sample configuration](../assets/markdown/.markdownlint-cli2.jsonc).
3. Preserve existing globs, ignores, directives and unrelated rules.
4. Run the matching examples separately from the project root and compare the exit status and diagnostic.

### Prose formatting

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

### Box drawing

The rule checks U+2500 through U+257F even in code blocks.
The first command should pass.
The second writes U+2500 as UTF-8 and should report `docs/no-box-drawing` on line 3.

```sh
echo '# Example

+-- child' | pnpm exec markdownlint-cli2 --no-globs -
printf '# Example\n\n\342\224\200 child\n' | pnpm exec markdownlint-cli2 --no-globs -
```

Remove the old box-drawing entry from `search-replace` once the new check works.
Remove the registration and dependency only if no other rules use them.

## Check relative links

The sample loads [markdownlint-rule-relative-links](https://github.com/theoludwig/markdownlint-rule-relative-links) to check local paths and Markdown heading links.
To adopt it in an existing project:

1. Check compatibility with the project's Node runtime and Markdownlint CLI2.
2. Install the package with the project's package manager.
3. Add `markdownlint-rule-relative-links` to `customRules` and configure `relative-links` without changing other rules or file selection.
4. Set `root_path` relative to the lint working directory only if you want to check links that start with `/`.
5. Run the project's normal read-only check on a valid link and a link to a missing file.

The package checks Markdown links and images, not equivalent raw HTML.
An existing path is not proof that a skill link points inside the distributed plugin.

Keep checks for skill package boundaries specific to the project layout.
