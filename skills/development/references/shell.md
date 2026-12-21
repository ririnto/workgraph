# Shell

## Use portable shell syntax

Prefer POSIX `sh` syntax in scripts and workflow `run` blocks.
Keep the required shell when a portable rewrite would change behavior, including which pipeline failures reach the caller.
Give every script that runs as an entry point a shebang for its interpreter.
Use Bash syntax only in Bash scripts, files sourced exclusively by Bash or workflow steps that run under Bash.
Keep Bash syntax compatible with the supported Bash versions.
Quote expansions unless the shell syntax or required splitting calls for another form.
Forward arguments with `"$@"`.
Use POSIX test syntax in conditionals, such as `if [ "$x" = "$y" ]; then` for string equality.
Preserve required exit status and meet functional requirements when changing conditional forms.

## Inline variables

Before inlining a command substitution in a script or workflow, check evaluation order, exit status and `errexit` behavior.
For example, `echo "version=$(read_version)"` can succeed and write an empty value when `read_version` fails.
Prefer the tool's own `key=value` output mode when available.
Verify the successful output and confirm that a failed command returns a nonzero status without publishing a value.

## Task commands

In `Taskfile.yaml` and Poe, name checks by action and scope, using the tool's spelling as in `check:golangci-lint` and `check:test:promtool`.
Keep names such as `fmt`, `build` and `generate` for other actions and preserve external command contracts.

Prefer a supported tool option over an embedded program.
Save the program in a native source file beside the owning tool and call it directly.
Preserve arguments, standard streams, exit status, resource lifetimes and paths when moving it.
Keep simple shell commands and literal data inline.

Preserve the YAML block form and use the project's configured formatter or indentation convention.

## Handle failures

Check failures that change the result and keep diagnostics visible.
Rely on the caller's existing failure propagation when it already preserves the required exit behavior.
Add shell error modes only where the command sequence needs them, rather than prepending them to every command.
Use an explicit `if ...; then` statement for shell validation and error-handling branches.
Do not use these short-circuit forms for those branches:

- `[ "$fail" -eq 0 ] || exit 1`
- `[ ... ] || { ...; }`
- `command && action`

Conditional expressions inside an `if` condition remain valid.
Do not hide failures with `|| true`.
Keep stdout and stderr visible or capture long output in a task log and show the relevant lines.
Do not redirect stdout or stderr to `/dev/null` with shell operators such as `>`, `2>` or `&>`.
Merging streams with `2>&1` preserves both when the destination retains the output.
Use a native status-only mode when the output is unnecessary and errors remain visible.

For HTTP status checks, choose a supported curl option to discard only the response body:

| Option | Equivalent form |
| --- | --- |
| `-o /dev/null` | `-o/dev/null` |
| `--output /dev/null` | `--output=/dev/null` |
| `--out-null` | No output path needed |

Keep diagnostics visible, preserve the exit status and keep sensitive response data out of logs.

Add output only when it supplies information the command's own diagnostics do not provide.
Use `if command; then` instead of testing `$?` after intervening work.

## Print messages

| Output | Command |
| --- | --- |
| A simple line | Prefer `echo` when it preserves the output and exit status. |
| Formatting or escape sequences | Use `printf` with a fixed format. |
| A NUL delimiter | Use `printf '%s\0' "$path"`. |
| No trailing newline | Use `printf '%s' "$text"`. |
| A literal value that `echo` could parse as an option or escape | Use `printf '%s\n' "$text"` to print values such as `-n` or `a\tb` unchanged. |

## Use eval safely

Use `eval` only for a stated requirement with trusted input and correct quoting.

## Manage files and temporary paths

Create temporary directories with `mktemp -d` and clean task-owned paths through a trap.
Use null-delimited file lists when filenames cross pipelines.
Use supported `--` terminators for path arguments that could start with `-`.
Do not parse `ls` output.

## Validate scripts

For shell assets, run `shfmt` with the project's settings and test scripts with the shells they support.
Report unavailable required checks instead of replacing them with weaker evidence.
Treat a sourced function as public API when the script supports calls to it from other scripts.
