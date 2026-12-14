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
