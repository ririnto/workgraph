# Go

Wrap errors with `%w` when callers must inspect the chain.
Return errors and log them at the boundary where handling ends.
Name error variables `err`.
Check errors when failure can realistically affect the result.
Explicitly discard an error only when it cannot affect the result.
Keep sentinel errors at package scope with `ErrXxx` names and error types with `XxxError` names.

Pass `context.Context` first in request-scoped functions instead of storing it in structs.
Let finite goroutines finish by returning from their functions.
Stop long-running or coordinated goroutines with a cancellation or channel-closure signal.
Use a `sync.WaitGroup` only to wait for them after that signal lets them exit.
Synchronize shared memory between goroutines.

Define interfaces where callers use them.
Accept interfaces and return concrete types.
Use pointer receivers for mutation or shared identity and value receivers for small independent structs.
Use `any`, `slices`, and `maps` only when the declared Go version supports them.
When the declared Go version is 1.23 or later, use these functions to express what the loop iterates:

- Use `maps.Keys` when only map keys are needed.
- Use `maps.Values` when the map key is unused.
- Use `slices.Values` when the slice index is unused.

Preserve needed keys or indices and existing behavior when changing iteration.

Use `strings.Builder` for repeated concatenation in loops.
Pre-size maps and slices when required hot-path performance justifies it.
Sort map keys when iteration order is observable.

If present, declaration comments start with the identifier's name and package comments with `Package` and the package name.

Use table-driven subtests for pure logic when they fit the behavior under test.
Use `t.Parallel()` for independent cases whose setup and shared resources permit it.

## Tooling

### Workspaces and tool dependencies

Use `go.work` when repository modules need workspace coordination and the declared Go version supports it.
Declare adopted tools and their versions in the Go project that uses them.
A workspace can make the declared tools available when a check runs from another module in that workspace.

For Go 1.24 or later:

1. Record a [tool dependency](https://go.dev/doc/modules/managing-dependencies#tools) with `go get -tool <tool-package>@<version>`.
2. Run it with `go tool <tool-package>`.

See the [workspace reference](https://go.dev/ref/mod#workspaces) for multi-module projects.

### Linting

When the repository already uses golangci-lint or the user authorizes adopting it, use golangci-lint for Go linting.

For custom extensions, use its module plugin system because golangci-lint recommends it over Go plugins.

Separately from tool dependency management, check whether golangci-lint's build Go version supports the project's Go version.
Check custom-linter API compatibility with the selected golangci-lint version.
Cover intended reports and non-reports with meaningful custom-linter tests.
Preserve independently required security and semantic checks.

#### Go dead paths and comments

When the project adopts the bundled lint checks, use the [Go lint examples](#adopt-go-checks).
Go's package loader uses build tags and module roots to select source.
Run required configurations when build tags change the files being checked.

The `comments` analyzer reports loose line and block comments inside Go functions and closures.
It preserves these comments:

- Parser-attached declaration documentation
- SPDX and copyright markers
- Recognized directives
  - Go: `//go:generate`, `//line`, `/*line ...*/`
  - Lint: `//nolint`
  - Staticcheck: `//lint:ignore`, `//lint:file-ignore`

Preserve the directives' existing consumers and let the consumer's other lint rules check suppression policy.
The checks supply diagnostics without editing source.

Keep standard generated-file and `Deprecated:` markers where they communicate actual status to tools.
The analyzer preserves the final [example output](https://pkg.go.dev/testing#hdr-Examples) group in test files, including empty and unordered output.
Place blank imports where the executable or test owns the side effect and verify that required registrations still run.

The `gocritic` checks `commentedOutCode` and `commentedOutImport` look for disabled Go statements and imports.
They use recognition heuristics and can miss snippets.
The `unused` check finds unused symbols within its package analysis and treats exports as potentially used.
Confirm calls through reflection or external packages before removing declarations.

Matching code in `status.go` has an unused function and a commented-out statement.

```go
package status

func oldStatus() int {
    return 0
}

func Read() int {
    // return oldStatus()
    return 1
}
```

Removing the dead function and commented-out statement lets the file pass these checks.

```go
package status

func Read() int {
    return 1
}
```

#### Adopt Go checks

Copy the [Go sample](../assets/golang/) with these files:

- [Lint configuration](../assets/golang/.golangci.yaml)
- [Ruleguard rule](../assets/golang/rules/no-continue.go)
- [Go module](../assets/golang/go.mod)
- [Checksums](../assets/golang/go.sum)

The module declares the local golangci-lint command and shfmt.
The [command's plugin import](../assets/golang/cmd/golangci-lint/plugins.go) registers the bundled analyzers and NilAway through golangci-lint's [manual module plugin procedure](https://golangci-lint.run/docs/plugins/module-plugins/#the-manual-way).
Run the commands from the copied module root to check the [example package](../assets/golang/example/status.go).

```sh
CGO_ENABLED=0 GOWORK=off go tool golangci-lint run --config .golangci.yaml ./example/...
GOWORK=off go tool shfmt -i 2 -d example/
```

In an existing project, merge the selected `linters.enable` entries and settings with the existing config.
Set NilAway's `include-pkgs` to the consumer's Go module prefixes.
For `continue` and `continue label`, keep the `gocritic` ruleguard settings and copy `rules/no-continue.go` relative to the configured base path.
For dead paths alone, use `commentedOutCode`, `commentedOutImport` and `unused` without the ruleguard configuration.

The [rangevalues analyzer](../assets/golang/rangevalues.go) checks files targeting Go 1.23 or later.
It reports a discarded index or key in `for _, value := range items` and `for _, value = range items` without rewriting the loop.

To add either module analyzer:

1. Copy [comments.go](../assets/golang/comments.go), [rangevalues.go](../assets/golang/rangevalues.go) or both into one package in the consumer's module.
2. Copy both files into `cmd/golangci-lint/`:
   - [Command](../assets/golang/cmd/golangci-lint/main.go)
   - [Plugin import](../assets/golang/cmd/golangci-lint/plugins.go)
3. Update the blank import to the analyzer's new package path.
4. Keep the versions in the [asset module](../assets/golang/go.mod) if the consumer's graph permits them.
5. Run these commands from the consumer's module root:

   ```sh
   go get -tool ./cmd/golangci-lint
   go mod tidy
   ```

Keep the consumer's file selection and other checks.
Use the same lint and read-only shfmt commands locally and in CI.
Run and verify the registered tool when changing the Go toolchain or lint version.
