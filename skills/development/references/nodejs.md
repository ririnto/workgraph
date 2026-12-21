# Node.js tooling and dependency security

## Check scripts

| Scope | npm-run-all2 entry |
| --- | --- |
| Independent checks | `"check": "run-p check:*"` with one matching entry per check |
| One test suite | Call the test runner directly. |
| Suites with separate setup or selective runs | `"check:test": "run-p check:test:*"` with a direct runner per suite |
| Type checking | Call the compiler directly, for example `"check:typecheck": "tsc"`. |
| Independently runnable [type checks](typescript.md#project-configuration) only | `check:typecheck:<scope>` |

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
Before removing an unused or redundant direct dependency, check:

- Callers and configuration imports
- Lint and formatting backends
- Type-aware providers

## Dependency security

Assess advisories against the actual dependency path, execution environment, attacker-controlled inputs, and vulnerable APIs or options.
Include development, build, and CI execution when assessing a development dependency.
Prefer a compatible patched version when available.
A development-only transitive advisory need not block delivery when source and configuration evidence establish that its exploit conditions are not reachable in the intended execution paths and required gates pass.
Record the following in the existing task or PR:

- Advisory and dependency path
- Reachability evidence
- Remaining uncertainty

Resolve reachable vulnerabilities and material uncertainty before adding the affected dependency.
Keep audit findings visible.
Preserve supported dependency ranges, required checks, and security controls.
