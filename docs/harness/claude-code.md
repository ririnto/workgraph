# Workgraph in Claude Code

## Install and load

```sh
claude plugin marketplace add ririnto/workgraph
claude plugin install workgraph@workgraph
claude plugin details workgraph
```

For a checkout, inspect it from its root with `claude --plugin-dir ./ plugin details workgraph`.
Expect four skills and no Workgraph hooks.
Check the reported version and source before comparing installations.
The [usage guide](https://code.claude.com/docs/en/plugins/measure) describes what the token estimates measure.

## Manual invocation

Select a [skill](../../README.md#skill-invocation) with its plugin-qualified slash command in a fresh session.

```text
/workgraph:development Fix the parser's escaped-quote bug and verify the original trigger.
```

For an existing handoff, start directly with Delivery.

```text
/workgraph:delivery Check the bundled handoff example offline and explain what it establishes.
```

## Evaluate discovery and outcomes

Choose the [native evaluation case](../verification-map.md#native-evaluation-cases) that exercises the changed decision.
The [evaluation guide](https://code.claude.com/docs/en/plugin-evals) describes grader settings and report files.

## Updates

After the release reaches your marketplace source, run the update command.

```sh
claude plugin update workgraph@workgraph
claude plugin details workgraph
```

Use `/reload-plugins` for new loads or start a fresh session to exclude earlier instructions from context.
Check the active source, version and available skills.
The [loading reference](https://code.claude.com/docs/en/plugins/loading#versions-and-updates) describes cache and update behavior.
