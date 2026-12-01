# Claude Code execution guidance

Use supported callback and wait controls for pending host operations.
Native worktree tools are `EnterWorktree` and `isolation: "worktree"`.

The `Skill` tool cannot invoke Workgraph skills because they disable model invocation.
Use Read to open each linked `SKILL.md`.
