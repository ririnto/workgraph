# Security Policy

## Report a vulnerability

> [!IMPORTANT]
>
> Report suspected vulnerabilities through [GitHub's private reporting form](https://github.com/ririnto/workgraph/security/advisories/new).
> Keep undisclosed vulnerabilities out of public issues.

Include these details in your report.

- Affected release
- Host
- Reproduction steps
- Expected behavior
- Potential impact

Remove credentials, personal paths, and private environment details from evidence.
The maintainer assesses reports and coordinates fixes and disclosure through the private advisory.

## Supported releases

Security fixes target the current release distributed from `main`.
After a fix ships, follow the [update instructions for your host](README.md#install).
Older releases receive no separate maintenance.

## Dependency security

Loading Workgraph skills requires no startup command or npm dependencies.
For development dependencies, check [which graphs the production audit covers](docs/lint-standards.md#dependency-audit).
Dependabot vulnerability alerts notify maintainers about known affected dependencies.
Dependabot security updates propose available fixes independently of scheduled version updates.
Maintainers validate dependency changes and integrate them through reviewed pull requests with public CI.
Unsupported or unavailable upstream fixes remain tracked with their evidence and acceptance criteria.
Historical development-tooling decisions for braces and KaTeX are recorded in [Issue #78](https://github.com/ririnto/workgraph/issues/78) and [Issue #79](https://github.com/ririnto/workgraph/issues/79).

## Host boundary

Workgraph delivers instructions and does not enforce host permissions or task execution.
Report Workgraph-specific loading, instruction, or dependency defects through this policy.
Report vulnerabilities in host software through that vendor's security channel.
