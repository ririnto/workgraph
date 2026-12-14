---
name: development
description: Implement a change, reproduce a defect, refactor code, or verify behavior through the user's entry point.
disable-model-invocation: true
---

# Development

Start with the outcome the caller needs and the observation that would show it works.
Trace the affected interface to its consumers.
When several projects need the same change, implement and verify it in one project first.
Then port the behavior and checks using each project's own toolchain.

Before using or changing a feature, check the consumer's resolved version in its lockfile, dependency graph or tool output.
Compare the official documentation and any relevant installed guidance with the [upstream implementation and tests](references/dependencies.md#upstream-sources) for that version, including failure paths.
Check how the project's callers differ and confirm the behavior through the affected interface.

If the project has neither Maven nor npm publishing configured, assume no external projects depend on it.
Base migrations on production state.
Skip migrations for undeployed intermediate revisions.

Make reversible decisions within scope and start implementing once the evidence supports a choice.
Ask only when a decision changes the requested outcome, needs missing authority, or could lose user data.
For a named host, project thread, shared checkout or new worktree, [confirm who can write where](../delivery/references/project-ownership.md).
When new evidence challenges a conclusion, check it against the original observation and correct any mistake.
When blocked, record the failure, try another permitted route and finish independent work.
Use progress updates for findings or changes of direction the user can act on.

## Choose the relevant guidance

For a [bug fix](playbooks/bug-fix.md), [refactoring](playbooks/refactoring.md), or [performance change](playbooks/performance.md), follow the matching playbook.
For new behavior, model states and transitions when they exclude invalid states or simplify branching.

Use the references for the files or decisions you change.

| Change | Reference |
| --- | --- |
| JVM code or tests | [Java](references/java.md), [Kotlin and Kotest](references/kotlin.md), [persistence and JPA](references/persistence.md) |
| JavaScript applications or UI | [JavaScript](references/javascript.md), [TypeScript](references/typescript.md), [React and Electron](references/react-electron.md) |
| Plugin versions and date-based tags | [Calendar releases](references/dependencies.md#calendar-releases) |
| Python, shell or tooling | [Dependency versions](references/dependencies.md), [Node.js tooling and advisories](references/nodejs.md), [Python and Poe](references/python.md), [shell and task commands](references/shell.md) |
| Go or Rust | [Go](references/go.md), [Rust](references/rust.md) |
| Documentation or agent instructions | [Markdown](references/markdown.md), [instruction design](references/instruction-design.md) |
| Shared code, identifiers, fixtures or loops | [Structure and abstractions](references/structure.md), [control flow](references/control-flow.md) |

## Change the owning code

Replace superseded interfaces and their callers together, then remove obsolete paths.
Correct conflicting rules at their source.
Use the library or framework's supported API and let it reject invalid input when it already provides the required failure.
Limit style changes to project-owned source within scope.
Exclude upstream, vendored and generated files from style changes.
For wrapper changes, follow the [dependency and wrapper guidance](references/dependencies.md#hashes-and-wrappers).

Prefer immutable bindings.
Leave variables declared inside each test in place, even when used once.
Elsewhere, inline single-use bindings and logic when lint permits and observable effects, resource lifetimes and required interfaces hold.
Prefer a private member or module-level function over a nested helper for a distinct operation.
Preserve callbacks, DSL receivers and necessary captures.
Remove unnecessary blank lines inside function bodies.
Keep blank lines between distinct test registrations and preserve spacing required by the formatter.
Use named regex captures, backreferences and replacements where supported, including for full matches.
Prefer a parser or literal operation when it expresses the intent more clearly.

Check scheduling, cancellation and error propagation when changing async code.
Preserve required cleanup on every exit and check the cost and exposure of new logging.
Follow the [comment guidance](references/code-comments.md) when moving, adding or removing comments or directives.

## Use the project's tools

Start with the repository's Taskfile targets when available, or the ecosystem's native commands.
Prefer `check` over `verify` or `validate` when naming project-controlled commands, scripts, tasks and related identifiers.
Update all callers when renaming an entry point and use the same command locally and in CI.
Preserve tool-defined names and terms that describe domain validation.
For logic the tools cannot express, prefer the project's primary language, existing libraries, build system and test runner.
Put GitHub Actions helpers and GitHub-only checks in `.github/scripts/`.
Keep shared tools with their owners and verify that type checks, lint and tests still discover moved files under hidden directories.
Use `compose.yaml` for Docker Compose.
For [lint rules and failing checks](references/lint.md), put mechanical rules in the existing configuration and leave judgment to review.

## Check the result

Exercise the changed behavior through the narrowest public interface that can show it.
Keep tests and stories in the framework's standard locations and use its runner and assertions.
Move misplaced files with the change and verify discovery.
Extend existing coverage for a requirement, a requested test or a credible uncovered regression.
Remove duplicate cases and tests that only repeat configuration or source text, preserving checks of real structural contracts and failure paths.

Give independent cases separate data and run them in parallel.
Wait for the event or use the framework's test clock instead of blocking sleeps.
Use a container only when the behavior depends on a service or isolation the existing test environment cannot supply.
Measure slow checks under comparable conditions before optimizing.

For visual flows, interleavings, proofs or release checks, use [runtime and formal evidence](references/runtime-formal-evidence.md).
Fix in-scope failures and repeat the affected checks.
Keep passing evidence while its inputs, toolchain and behavior remain valid.
When the assignment includes repository delivery, follow the [pull request procedure](../delivery/references/pull-requests.md) through the authorized endpoint.
Finish when you verify the original outcome or exhaust the permitted routes.
Explain what remains unverified and why.
Give the intended reader the result, evidence and material assumptions they need, omitting internal notes.
