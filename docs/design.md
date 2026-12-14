# Instruction and skill design

## Start from the requested outcome

A user fixing a parser can start in [Development](../skills/development/SKILL.md) and go straight to the [bug fix playbook](../skills/development/playbooks/bug-fix.md) and the parser's language.
A user checking an existing merge can start in [Delivery](../skills/delivery/SKILL.md) and run the [offline checker](../skills/delivery/references/handoff.md) without loading implementation advice.

These requests need different inputs and end with different evidence.
Development and Delivery share one [pull request procedure](../skills/delivery/references/pull-requests.md) for changes that include repository delivery.
A caller can finish either task from the selected skill without invoking another one.

[Memory Maintenance](../skills/memory-maintenance/SKILL.md) handles durable records and their index.
[Codex Scoped Cleanup](../skills/codex-scoped-cleanup/SKILL.md) handles native resources whose recovery and ownership can outlive a checkout.
Neither procedure belongs in routine implementation or Git cleanup.

## Keep each decision in one place

Put the decisions most callers need in the skill body.
Use a playbook when the order of work matters, a reference for conditional detail, and a bundled script or sample for a runnable operation.
Link each from the point where the caller needs it.
The [instruction design reference](../skills/development/references/instruction-design.md) describes how to verify that route after changes.

The host owns delegation, permissions, model selection and lifecycle events.
A common startup procedure would make every task load host and coordination rules before reaching its own work.
Workgraph installs no hooks and each skill disables implicit model invocation.
The [host adapters](../README.md#install) explain explicit selection and updates.

Repository conventions and [contributor reviews](reviews.md) apply to Workgraph development.
[Research](research.md) records evidence and its limitations outside the user's skill path.

## Package for each host

| Host | Manifest | Marketplace |
| --- | --- | --- |
| Codex and ChatGPT | `.codex-plugin/plugin.json` | `.agents/plugins/marketplace.json` |
| Claude Code | `.claude-plugin/plugin.json` | `.claude-plugin/marketplace.json` |
| Cursor | `.cursor-plugin/plugin.json` | `.cursor-plugin/marketplace.json` |
| GitHub Copilot | `.plugin/plugin.json` | `.claude-plugin/marketplace.json` |

Each catalog selects the repository root and each native loader uses the same `skills/` tree.
A root `plugin.json` could [shadow native descriptors](research.md#codex-native-hook-discovery-and-trust).
The [release procedure](../README.md#version-updates) keeps versions aligned.
The [verification map](verification-map.md) distinguishes package contents, installed discovery, explicit invocation and observed behavior.
