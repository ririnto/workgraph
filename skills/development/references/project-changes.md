# Project changes

## Resolve dependency and tool behavior

Check the version the consumer resolves in its lockfile, dependency graph or tool output.
Compare the official documentation and relevant installed guidance with the [upstream implementation and tests](dependencies.md#upstream-sources) for that version, including failure paths.
For an unfamiliar capability, confirm the entry point and supported options in the installed command's help, the exposed tool or the host manifest.
Try the smallest supported operation that produces a usable result on the target host.

Base migrations on deployed state and consumers that existed before the change.
If the project has neither Maven nor npm publishing configured, assume no external consumers unless you find concrete evidence of one.
Skip migrations for intermediate revisions that never reached a consumer, including unmerged drafts.

## Change code

Keep style changes in project-owned source and exclude upstream, vendored, and generated files.
Use the supported library or framework API to reject invalid input when it already provides the required failure.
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
Review [comments and directives](code-comments.md) in changed code.

## Configure project tools

Start with the repository's Taskfile targets when available, or the ecosystem's native commands.
Prefer `check` over `verify` or `validate` when naming project-controlled commands, scripts, tasks and related identifiers.
Update all callers when renaming an entry point and use the same command locally and in CI.
Preserve tool-defined names and terms that describe domain validation.
For logic the tools cannot express, prefer the project's primary language, existing libraries, build system and test runner.
Put GitHub Actions helpers and GitHub-only checks in `.github/scripts/`.
Keep shared tools with their owners and verify that type checks, lint and tests still discover moved files under hidden directories.
Use `compose.yaml` for Docker Compose.
For [lint rules and failing checks](lint.md), put mechanical rules in the existing configuration and leave judgment to review.

## Maintain tests

Keep tests and stories in the framework's standard locations and use its runner and assertions.
Move misplaced files with the change and verify discovery.
Remove duplicate cases and tests that only repeat configuration or source text, preserving checks of real structural contracts and failure paths.

Give independent cases separate data and run them in parallel.
Wait for the event or use the framework's test clock instead of blocking sleeps.
Use a container only when the behavior depends on a service or isolation the existing test environment cannot supply.
Measure slow checks under comparable conditions before optimizing.
