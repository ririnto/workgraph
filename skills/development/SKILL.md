---
name: development
description: Implement, debug, refactor, or validate software changes through the project's normal entry points.
---

# Development

Make reversible decisions within scope.
Ask when a choice changes the requested outcome, needs missing authority, or risks user data.
For changes shared across projects, prove the behavior in one consumer before porting it.

For new behavior, model states and transitions when they exclude invalid states or simplify branching.

## Choose a playbook

- [Bug fix](playbooks/bug-fix.md)
- [Refactoring](playbooks/refactoring.md)
- [Performance](playbooks/performance.md)

## Implement and verify

Change the owning code through supported APIs and keep unrelated source out of scope.
Use the project's existing commands and verify the result through an affected consumer's normal entry point.
Extend existing coverage for a changed requirement, requested test, or credible uncovered regression.
Keep passing evidence while its inputs, toolchain, and behavior remain valid.
For parallel work, order tasks by required artifacts, give each writable resource one owner, and schedule only genuinely independent work together.

## Choose a reference

Open only the sections that apply to the change.

| Task | Guidance |
| --- | --- |
| Change code, comments, tests or lint tooling | [Project changes](references/project-changes.md) |
| Update dependencies, wrappers or release versions | [Dependencies](references/dependencies.md) |
| Change an abstraction or control flow | [Structure](references/structure.md) |
| Verify documentation through its normal reader | [Markdown](references/markdown.md) |
| Verify a skill through its host | [Agent instructions](references/instruction-design.md) |
| Verify clean replay, visual flows, interleavings, proofs or releases | [Runtime and formal evidence](references/runtime-formal-evidence.md) |

### Source changes

- [JVM conventions](references/jvm.md)
  - [Java](references/java.md)
  - [Kotlin](references/kotlin.md)
  - [Persistence](references/persistence.md)
- JavaScript ecosystem
  - [JavaScript](references/javascript.md)
  - [TypeScript](references/typescript.md)
  - [React and Electron](references/react-electron.md)
  - [Node.js tooling](references/nodejs.md)
- Scripts and systems
  - [Python](references/python.md)
  - [Shell](references/shell.md)
  - [Go](references/go.md)
  - [Rust](references/rust.md)
