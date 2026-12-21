---
name: development
description: Implement, debug, refactor, or validate software changes through the project's normal entry points.
---

# Development

Make reversible decisions within scope.
Ask when a choice changes the requested outcome, needs missing authority, or risks user data.
For changes shared across projects, prove the behavior in one consumer before porting it.

Use the [bug fix](playbooks/bug-fix.md), [refactoring](playbooks/refactoring.md), or [performance](playbooks/performance.md) playbook when it matches the task.
For new behavior, model states and transitions when they exclude invalid states or simplify branching.

## Implement and verify

Change the owning code through supported APIs and keep unrelated source out of scope.
Use the project's existing commands and verify the result through an affected consumer's normal entry point.
Extend existing coverage for a changed requirement, requested test, or credible uncovered regression.
Keep passing evidence while its inputs, toolchain, and behavior remain valid.

## Choose a reference

Open only the sections that apply to the change.

| Task | Guidance |
| --- | --- |
| Change code or tests | [Project changes](references/project-changes.md), [comments](references/project-changes.md#code-comments), [tests](references/project-changes.md#maintain-tests) |
| Configure tools | [Project tools](references/project-changes.md#configure-project-tools), [lint checks](references/project-changes.md#select-and-adopt-lint-checks) |
| Update dependencies or releases | [Versions](references/dependencies.md), [wrappers](references/dependencies.md#hashes-and-wrappers), [calendar releases](references/dependencies.md#calendar-releases) |
| Change an abstraction or branch | [Structure](references/structure.md), [loop control flow](references/structure.md#loop-control-flow) |
| Edit documentation or skills | Check [Markdown](references/markdown.md) or [agent instructions](references/instruction-design.md) through the normal reader or host. |
| Verify visual flows, interleavings, proofs or releases | [Runtime and formal evidence](references/runtime-formal-evidence.md) |

### Source changes

- JVM: [Java](references/java.md), [Kotlin](references/kotlin.md), [persistence](references/persistence.md)
- JavaScript ecosystem: [JavaScript](references/javascript.md), [TypeScript](references/typescript.md), [React and Electron](references/react-electron.md), [Node.js tooling](references/nodejs.md)
- Scripts and systems: [Python](references/python.md), [shell](references/shell.md), [Go](references/go.md), [Rust](references/rust.md)
