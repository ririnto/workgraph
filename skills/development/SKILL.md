---
name: development
description: Implement, debug, refactor, or validate software changes through the project's normal entry points.
---

# Development

Make reversible decisions within scope.
Ask when a choice changes the requested outcome, needs missing authority, or risks user data.
For a named host, project thread, shared checkout, or new worktree, [confirm who can write where](../delivery/references/project-ownership.md).
For changes shared across projects, prove the behavior in one consumer before porting it.

Use the [bug fix](playbooks/bug-fix.md), [refactoring](playbooks/refactoring.md), or [performance](playbooks/performance.md) playbook when it matches the task.
For new behavior, model states and transitions when they exclude invalid states or simplify branching.

## Implement and verify

Change the owning code through supported APIs and keep unrelated source out of scope.
Use the project's existing commands and verify the result through an affected consumer's normal entry point.
Extend existing coverage for a changed requirement, requested test, or credible uncovered regression.
Keep passing evidence while its inputs, toolchain, and behavior remain valid.

Read only the guidance that applies to the change.

- For dependency behavior, code structure, tooling, or test maintenance, open the relevant section of [Project changes](references/project-changes.md).
- For [lint rules](references/lint.md), [wrappers](references/dependencies.md#hashes-and-wrappers), or [calendar releases](references/dependencies.md#calendar-releases), follow the procedure for the changed tool.
- For source changes, use [Java](references/java.md), [Kotlin](references/kotlin.md), [persistence](references/persistence.md), [JavaScript](references/javascript.md), [TypeScript](references/typescript.md), [React and Electron](references/react-electron.md), [Python](references/python.md), [Node.js tooling](references/nodejs.md), [shell](references/shell.md), [Go](references/go.md), or [Rust](references/rust.md) as relevant.
- For [Markdown](references/markdown.md) or [agent instructions](references/instruction-design.md), check the changed document through its normal reader or host.
- For new abstractions or a change to branching, see [structure](references/structure.md) or [control flow](references/control-flow.md).
- For visual flows, interleavings, proofs, or release-triggered checks, use [runtime and formal evidence](references/runtime-formal-evidence.md).

When the assignment includes publishing or integrating the result, use the [pull request procedure](../delivery/references/pull-requests.md).
