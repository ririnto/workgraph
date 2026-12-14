# Node.js tooling and dependency security

## Check scripts

With npm-run-all2, use `"check": "run-p check:*"` for independent checks.
Give each check one matching entry.
Call the test runner directly unless separate suites need their own setup or selective runs.
For split suites, use `"check:test": "run-p check:test:*"` with a direct runner per suite.
Have `check:typecheck` call the project's compiler directly, for example `"check:typecheck": "tsc"`.
Use `check:typecheck:<scope>` only for independently runnable [type checks](typescript.md#project-configuration).
Keep prerequisites in order and optional, preparatory or CI-only commands outside the wildcard.
Compare the commands the installed runner starts before and after a change, including hook and CI callers.
Verify that a failing check fails the aggregate.

## Tooling

For authorized Node.js lint automation with Ultracite, prefer supported built-in Oxlint rules and Oxfmt formatting.
Run Oxlint and Oxfmt only through the project's pinned `ultracite check` or `ultracite fix`, including in tests, generated files and CI.
Preserve Ultracite defaults and existing ignore patterns when creating or explicitly changing configuration.
Preserve mandatory project extensions rather than replacing them with a minimal preset.
Check installed versions before adding custom rules or assuming a formatter can enforce a requirement.

Use `Context` and `ESTree` from `@oxlint/plugins` with Oxlint's native visitors and scopes.
Do not reparse the file inside a rule.
For standalone parsing of JavaScript and TypeScript, use `oxc-parser` and check `errors` before using the result.
Remove unused or redundant direct dependencies after checking callers, configuration imports, lint and formatting backends, and type-aware providers.

## Dependency security

Assess advisories against the actual dependency path, execution environment, attacker-controlled inputs, and vulnerable APIs or options.
Include development, build, and CI execution when assessing a development dependency.
Prefer a compatible patched version when available.
A development-only transitive advisory need not block delivery when source and configuration evidence establish that its exploit conditions are not reachable in the intended execution paths and required gates pass.
Record the advisory, dependency path, reachability evidence, and remaining uncertainty in the existing task or PR.
Resolve reachable vulnerabilities and material uncertainty before adding the affected dependency.
Keep audit findings visible.
Preserve supported dependency ranges, required checks, and security controls.
