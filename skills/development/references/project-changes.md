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

## Code comments

Explanatory comments are optional, including on packages, public declarations and overrides.
Leave clear code uncommented.
Prefer precise names, types, simple control flow and public contracts that callers can use directly.
Remove restatements, stale notes and commented-out code.

Trace safety assumptions and warnings such as `IMPORTANT` or `do not remove` to the caller, failing case or external specification.
Fix the cause of a workaround within scope and remove the obsolete explanation.
If the cause lies outside the change, report the remaining constraint, evidence and owner without widening the task.
Keep a case-specific fix local.
Keep a brief explanation only when a verified external constraint would otherwise be easy to violate.
For example, check the protocol specification before keeping a warning that a peer reserves zero.
Do not move a rejected body comment into declaration documentation just to pass lint.

Preserve required headers, type metadata, executable examples and directives that tools consume.
Check what each lint or type suppression hides and fix correctness or safety defects at their source.
When documentation is present, check its accuracy and put each sentence on a separate source line where syntax permits.

## Configure project tools

Start with the repository's Taskfile targets when available, or the ecosystem's native commands.
Prefer `check` over `verify` or `validate` when naming project-controlled commands, scripts, tasks and related identifiers.
Update all callers when renaming an entry point and use the same command locally and in CI.
Preserve tool-defined names and terms that describe domain validation.
For logic the tools cannot express, prefer the project's primary language, existing libraries, build system and test runner.
Put GitHub Actions helpers and GitHub-only checks in `.github/scripts/`.
Keep shared tools with their owners and verify that type checks, lint and tests still discover moved files under hidden directories.
Use `compose.yaml` for Docker Compose.
Put mechanical rules in the existing configuration and leave judgment to review.

## Select and adopt lint checks

When lint or tests fail, diagnose and fix the cause.
Do not disable a rule, relax a threshold or add a suppression to make a run pass.

1. Before changing a rule, trace its shipped definition, executable tests and samples to the installed or copied version each consumer uses.
2. Distinguish written guidance from checks the consumer enables and assets it still needs to install.
3. Fix the rule at its source.
4. Use a violation and a nearby allowed case for the consumer's read-only check.
5. If a consumer must change first, record the affected upstream rule, tests and sample paths with the reproducing cases for follow-up.

Use compatible built-in rules before adding custom rules.
Use the linter's supported extension API before adding a dependency.
Do not implement syntax checks with standalone scripts or text searches.
Scope a custom rule to the recurring syntax or path it checks and name the violation and its fix in the diagnostic.

Register consumer-relative paths and merge settings into the project's existing checks and formatters.
For a path-specific rule, include a file outside its scope in the allowed case.
Offer automatic fixes only when tests show they preserve behavior, effects and directives.
Verify repeated formatting and fixes converge.

## Maintain tests

Keep tests and stories in the framework's standard locations and use its runner and assertions.
Move misplaced files with the change and verify discovery.
Remove duplicate cases and tests that only repeat configuration or source text, preserving checks of real structural contracts and failure paths.

Give independent cases separate data and run them in parallel.
For a changed invariant, exercise a reachable failure that the test must detect.
Temporarily introduce a representative fault in isolated code, confirm its test fails for the intended reason, then restore the code and check that it passes.
Keep the project's test runner and checks as the evidence source rather than adding a permanent mutation harness without a demonstrated need.
Wait for the event or use the framework's test clock instead of blocking sleeps.
Use a container only when the behavior depends on a service or isolation the existing test environment cannot supply.
Measure slow checks under comparable conditions before optimizing.
