# Shell

## Use portable shell syntax

Keep syntax compatible with the script's declared shell and supported platforms.
Default new portable scripts to POSIX `sh` unless the contract requires another shell.
Give every script that runs as an entry point a shebang for its interpreter.
Use Bash-specific syntax only with a Bash shebang or in a file sourced exclusively by Bash.
Keep Bash syntax compatible with the supported Bash versions.
Quote expansions unless the shell syntax or required splitting calls for another form.
Forward arguments with `"$@"`.
Use POSIX test syntax in conditionals, such as `if [ "$x" = "$y" ]; then` for string equality.
Preserve required exit status and meet functional requirements when changing conditional forms.

## Inline variables

Apply the [shared rule on single-use variables](../SKILL.md#shared-code-style) to shell assignments.
Before inlining a command substitution, check evaluation order, exit status, and `errexit` behavior.
A receiving command can mask a failure that a standalone assignment would return.
Keep the assignment if inlining changes required behavior.

## Format embedded shell

Apply the shared inlining and block rules to shell commands in GitHub Actions `run: |-` blocks.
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
Do not use shell redirection to send stdout, stderr, or both to `/dev/null`, including `> /dev/null`, `2> /dev/null`, `&> /dev/null`, or `>/dev/null 2>&1`.
Preserve command errors and diagnostic output.
An explicit command option such as `curl -o /dev/null` is allowed when discarding the response body to retrieve only the HTTP status.
Add output only when it supplies information the command's own diagnostics do not provide.
Use `if command; then` instead of testing `$?` after intervening work.

## Print messages

Prefer `echo` for simple messages.
Use `printf` for formatted output or text that can start with a hyphen or contain backslashes.

## Use eval safely

Use `eval` only for a stated requirement with trusted input and correct quoting.

## Manage files and temporary paths

Create temporary directories with `mktemp -d` and clean task-owned paths through a trap.
Use null-delimited file lists when filenames cross pipelines.
Use supported `--` terminators for path arguments that could start with `-`.
Do not parse `ls` output.

## Validate and document scripts

For shell assets, run `shfmt` and ShellCheck with the project's settings and test scripts with the shells they support.
When checking a sourced-only file on its own, pass the caller's shell to ShellCheck, such as `shellcheck --shell=bash lib.sh`.
Report unavailable required checks instead of replacing them with weaker evidence.
Treat a sourced function as public API when the script supports calls to it from other scripts.
Document supported functions at their declarations when callers need details the code does not express, such as argument constraints, exit statuses, or side effects.
