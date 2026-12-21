# Dependency versions

Use the project's native version owner for each maintained dependency.
Prefer supported LTS releases or stable releases where LTS is unavailable.
Check runtime and API compatibility before moving a pin.
Before adding a runtime pin, check whether the setup action can read the version from the project manifest.
Keep a second source only when a consumer requires it.

| Project | Where to declare versions |
| --- | --- |
| pnpm | Use caret ranges such as `^1.2.3` in the `pnpm-workspace.yaml` catalog and `"catalog:"` in `package.json`. |
| Gradle | Share `gradle/libs.versions.toml` across the build and import the same catalog into separate build logic that needs it. |
| Maven | Use parent properties and `dependencyManagement` or the existing BOM for shared versions. |
| Cargo workspace | Declare shared crates in `[workspace.dependencies]` and inherit them with `workspace = true` in members. |
| Go | Keep requirements and tools in the owning `go.mod` and use [workspace guidance](go.md#workspaces-and-tool-dependencies) for local modules. |
| Python | Keep runtime dependencies and development groups in `pyproject.toml` alongside [Poe tasks](python.md#project-tasks). |

Keep public peer ranges, `packageManager`, `engines` and necessary resolver overrides in their native fields.
Preserve independent package boundaries, including standalone samples.
Keep locked resolutions when changing only the declared ranges.
Regenerate affected lockfiles with the package manager and inspect versions and integrity changes.
For a published package, inspect the packed manifest and install the artifact in a clean consumer outside the workspace.

## Calendar releases

Use `yyyy.M.d-seq` for plugin versions and date-based release tags.
Use a valid calendar date in the project's release time zone.
Write a four-digit year and omit leading zeros from the month, day and sequence.
Start each day's sequence at `1` and increment it for each release.
Compare dates and sequences numerically so `2026.9.9-10` follows `2026.9.9-9`.

## Hashes and wrappers

Select dependencies, tools, images and archives by supported version or tag from an official source.
Do not pin checksums or Git hashes by hand because they can drift from the selected release.
Keep generated lockfiles and integrity data, revision records, fixture checksums and runtime verification.
Preserve signatures, authentication and required trust checks.

For Gradle and Maven wrappers:

1. Omit `distributionSha256Sum` from the wrapper properties before regeneration.
2. Regenerate the wrapper at the selected version with the project's native tool.
3. Review all outputs and confirm that a second run produces identical files.
4. Write the literal `https://` prefix in `distributionUrl` last because Gradle escapes the colon.

## Upstream sources

Prefer an existing upstream checkout and use `git show <tag-or-commit>:<path>` to read the release without switching branches.
If the checkout or revision is missing locally, open the same tag or commit in the upstream repository.

Use WebSearch and DDGS text search when available to find documentation and implementations.
Limit searches to generic public queries and extraction to public URLs.
If DDGS only supports extraction, use it to read public pages found through web search.
Open the original sources and follow relevant links in the documentation indexes.

Use each project's documentation to locate the relevant option and its upstream repository.

- [Kotest](https://kotest.io/docs/) and any available Kotest guidance
- [Task](https://taskfile.dev/llms.txt) for `Taskfile.yaml`
- [Ultracite](https://www.ultracite.ai/llms.txt)
- [Oxc](https://oxc.rs/llms.txt)
- [Poe the Poet](https://poethepoet.natn.io/)
