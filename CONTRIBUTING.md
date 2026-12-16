# Contributing

Follow [sentence-per-line Markdown](skills/development/references/markdown.md#sentence-per-line-markdown) for maintained prose.
Use [AGENTS.md](AGENTS.md) for setup, gate selection, and repository conventions.

## Documents

When you move or rename a maintained file, check its references and the tool that reads it.
Update every owned consumer of a renamed file in the same change.

## Issues

Issues are optional unless the user explicitly requests one.
Record scope and acceptance in the task or PR when no issue is used.

Follow [the security policy](SECURITY.md) when reporting suspected vulnerabilities.
Use the [bug report form](.github/ISSUE_TEMPLATE/bug_report.yml) for reproducible defects.
Use the [improvement request form](.github/ISSUE_TEMPLATE/improvement.yml) for documentation changes, new requirements, and follow-up work.
When using an API or CLI, include every required field from the matching form and link related work.
Keep credentials and private environment details out of reports and attachments.

After editing a form, run `pnpm check:issue-forms` and check any new field types against [GitHub’s schema](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-githubs-form-schema).

## Commits

Write a descriptive commit title and separate it from the body with a blank line.
Explain the reason, main changes, verification results, and material limitations in the body.
Put each body sentence on its own source line and in its own list item when using a list.
Separate paragraphs with blank lines.
For each failed or unrun check, record the cause and what still needs verification.

```text
docs: clarify contribution requirements

Contributors need consistent review evidence for documentation changes.

Run the Markdown check and record its result.
Record any unavailable host validation without claiming model adherence.
```

## Pull Requests

Use [continuation rows](skills/development/references/markdown.md#sentence-per-line-markdown) for additional sentences in table cells.
Explain the problem, resulting changes, verification, and remaining limitations.
Link an issue when one exists and use a closing reference only when the change satisfies its acceptance criteria.
Track new requirements separately in the task, PR, or an issue when useful.
Follow the [contributor review policy](docs/reviews.md) and the [pull request procedure](skills/delivery/references/pull-requests.md) through cleanup.
