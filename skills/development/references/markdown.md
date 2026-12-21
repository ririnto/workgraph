# Markdown

## Structure Markdown

| Content | Format |
| --- | --- |
| Short explanation | A paragraph with one sentence per source line |
| Steps in order | A numbered list |
| Parallel items | A bulleted list |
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

Non-matching content uses a legal marker and displays a comment as a code example.

```markdown
<!-- SPDX-License-Identifier: MIT -->

Use `<!-- sample -->` as the marker in examples.
```

## Adopt Markdownlint CLI2 checks

Copy the [Markdown sample](../assets/markdown/) with its [hidden configuration file](../assets/markdown/.markdownlint-cli2.jsonc) and lockfile, excluding any local `node_modules/`.
Use a Node runtime that supports type stripping.

```sh
pnpm install --frozen-lockfile
pnpm check
```

| Check | What to copy into an existing project |
| --- | --- |
| Prose and ASCII tree markers | Follow the [copy guide](copy-markdown-rules.md) for the selected rules and their licenses. |
| Hidden HTML notes | Copy [comments.ts](../assets/markdown/rules/comments.ts) and add its path to `customRules`. |
| Unused or duplicate link definitions | Merge the `link-image-reference-definitions` configuration. |

Preserve existing globs, ignores and directives.
Check conforming and violating Markdown with the consumer's normal read-only command.

## Reuse a Markdownlint rule

When the project adopts an external rule, use [Markdownlint CLI2 custom rules](https://github.com/DavidAnson/markdownlint-cli2#markdownlint-cli2jsonc) to load it from the project's development dependencies.
For example, [markdownlint-rule-relative-links](https://github.com/theoludwig/markdownlint-rule-relative-links) checks local paths and Markdown heading links.
Install it with the project's package manager.
Add `markdownlint-rule-relative-links` to `customRules` and configure `relative-links`.
Set `root_path` relative to the lint working directory only if you want to check links that start with `/`.

Run the project's normal read-only Markdownlint CLI2 command against Markdown that links to a present file and Markdown that links to a missing file.
Keep the rest of the project's enabled rules and file selection.
Check compatibility with the project's Node runtime and Markdownlint CLI2.
The package checks Markdown links and images, not equivalent raw HTML.
An existing path is not proof that a skill link points inside the distributed plugin.

Keep project checks for skill package boundaries and authored table separators.
