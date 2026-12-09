# Validation gates

Each `check-*.ts` file is a read-only repository gate.
Check scripts read files and Git metadata without writing.
Keep fixes in the repository's `fix:*` scripts.
Use `check:*` names for package scripts, and keep allowlists beside their check with a reason for each entry.
Run `pnpm check:test` for the gate tests and `pnpm check` for the full suite.
