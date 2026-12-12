# Workgraph in Claude Code

## Install and load

Add the marketplace and install the plugin.

```sh
claude plugin marketplace add ririnto/workgraph
claude plugin install workgraph@workgraph
```

For development, load the checkout in a new session.

```sh
claude --plugin-dir ./
```

Use `/hooks` to confirm that Workgraph registers no session or subagent handlers.
Marketplace installations and development checkouts can contain different versions.
Check the loaded plugin version and actual source paths before evaluating changed instructions.

Workgraph changes no model or effort settings through installation.

## Inspect the loaded plugin

Inspect an installed copy from the shell.

```sh
claude plugin details workgraph
```

Inspect a development checkout from its root.

```sh
claude --plugin-dir ./ plugin details workgraph
```

Check the discovered components and reported source before comparing instruction changes.
The report estimates description tokens loaded each turn and skill-body tokens loaded on invocation.
Expect six skills and no Workgraph hooks.
Use `/context` in a fresh session to inspect actual context usage.
Check actual triggering after shortening descriptions.
The [cost and usage guide](https://code.claude.com/docs/en/plugins/measure) explains these estimates and their limits.

## Manual invocation

Use slash-prefixed, plugin-qualified skill names.
The public mode entry remains `/workgraph:main-agent-contract`.

```text
/workgraph:main-agent-contract Fix the parser's escaped-quote bug and verify the original trigger within the authorized scope.
```

| Invocation | Purpose |
| --- | --- |
| `/workgraph:main-agent-contract` | Load Main Agent mode in the main session. |
| `/workgraph:subagent-context` | Load the Worker role for an existing bounded dispatch. |
| `/workgraph:delivery` | Load Main's repository delivery procedure. |
| `/workgraph:development` | Select the matching development playbook and language references. |
| `/workgraph:memory-maintenance` | Load authorized durable memory maintenance guidance. |

Every Workgraph skill blocks model invocation, so these slash forms stay the user entries and models read the linked `SKILL.md` files directly.
Resolve linked files relative to the selected skill in the loaded plugin.

[Main](../../skills/main-agent-contract/SKILL.md) reads its [Claude reference](../../skills/main-agent-contract/references/claude-code.md) at the start of the task.
A dispatch includes the [Worker contract](../../skills/subagent-context/SKILL.md) or its path so the Worker can follow its own [Claude reference](../../skills/subagent-context/references/claude-code.md).
Starting a subagent alone does not load that role.
Invoking a skill does not create a dispatch, change the session's role, or grant permissions.
The [skill map](../../README.md#skill-invocation) identifies each procedure's owner and trigger.
Use the active host's tool descriptions for tool selection and supported options.
Codex Scoped Cleanup does not authorize Codex resource operations when invoked in Claude Code.

## Evaluate discovery and outcomes

Use Claude Code 2.1.269 or later for native plugin evaluations.
Choose the [case](../verification-map.md#native-evaluation-cases) for the affected host behavior and run it once from a trusted checkout.
For example, this case checks whether Main handles a bounded source request directly.

```sh
claude plugin eval ./ --case development-natural-trigger --runs 1 --ablation none --no-publish --output-dir ../workgraph-eval-results
```

Keep `--ablation none` for cases that require a Workgraph slash command.
Pin `--model` and `--judge-model` to supported identifiers when comparing versions.
Use matching prompts, tool grants, inputs, and run counts.
Inspect individual outcomes, failed requests, timing, and usage before claiming an improvement.
The [native evaluation guide](https://code.claude.com/docs/en/plugin-evals) describes baseline comparisons, graders, and result files.

## Updates

After an authorized release reaches the installation's distribution branch, update the marketplace copy.

```sh
claude plugin update workgraph@workgraph
```

Run `/reload-plugins` to make downloaded files available to new plugin loads, or start a new session.
Reloading does not remove earlier instructions from the current context.
Use a fresh session and confirm its plugin version and source paths when evaluating changed instructions.
Development directories load current files on reload or session startup without requiring a version change.
The [Claude loading reference](https://code.claude.com/docs/en/plugins/loading#versions-and-updates) describes cache and update behavior.

## Evidence limits

The [verification map](../verification-map.md) distinguishes source delivery, installed activation, interactive invocation, and model behavior.
Passing plugin validation does not establish all four.
Forked Workers can inherit Main context without acquiring Main authority.
Installation does not configure models, change permissions, or activate an external review product.

Return to the [Workgraph guide](../../README.md) for task routing, development setup, and release instructions.
