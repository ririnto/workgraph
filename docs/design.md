# Instruction and skill design

## Start from the requested outcome

A user fixing a parser can start in [Development](../skills/development/SKILL.md) and go straight to the [bug fix playbook](../skills/development/playbooks/bug-fix.md) and the parser's language.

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
Workgraph installs no hooks.
Skill descriptions tell the host when to load each procedure.
Authority for operations such as publishing or deleting resources is checked in the procedure.
The [host adapters](../README.md#install) explain direct selection and updates.

Repository conventions and [contributor reviews](reviews.md) apply to Workgraph development.
[Research](research.md) records evidence and its limitations outside the user's skill path.

## Package for each host

Use the [release paths](../release/plugin-release.ts) to locate each host manifest and catalog.
Copilot uses the Claude Code catalog for discovery and its own OpenPlugin manifest for loading.
Codex and ChatGPT share the OpenAI marketplace entry.

Each catalog selects the repository root, and portable and native loaders use the same `skills/` tree.
The portable manifest uses Agent Plugins 1.0.0.
Native descriptors retain compatibility with their hosts.
No hook or MCP configuration requires a native-only loading path.
The [release procedure](../README.md#version-updates) keeps versions aligned.
The [check map](check-map.md) distinguishes package contents, installed discovery, explicit invocation and observed behavior.
