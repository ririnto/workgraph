# Python

Treat parameters, loop targets, and module-level constants as immutable unless mutation is required.
Use `Final` for fixed module-level values and immutable collections for fixed values exposed across modules.
Add defensive copies only when callers can mutate a shared value.

Meet functional requirements, including required effects and exceptions, when selecting generators or eager comprehensions.
Use f-strings for interpolation and `pathlib.Path` for filesystem paths.
Use standard parsers for structured data instead of string matching.

Handle specific exception types at the smallest scope that can recover.
Catch `Exception` only at a boundary that must handle unexpected failures.
Preserve intentional recovery and required failure reporting at that boundary.
Document recovery and any failure conditions callers need to handle.

Keep public-function type hints without forcing full annotations on private glue code.
Use `match` for dispatch on one value when the declared Python version supports it.
Use Python suite syntax and convert deep recursion to iteration when depth scales with input.

Remove docstrings that merely repeat declarations when their text has no observable use.
Put a docstring first in its module, class, or function body.
Put opening and closing triple quotes on separate lines, including for one-sentence docstrings.
Preserve observable docstring text, including text used by introspection, documentation tools, or doctests.
Use docstrings to describe caller contracts and semantic constraints beyond the type hints.

## Project tasks

For a Python project with repeatable tasks, use Poe the Poet in `pyproject.toml`.
Run `uv add --dev poethepoet` to record it in the development dependency group.
Move the existing command into `[tool.poe.tasks]` and call `uv run poe <task>` from the repository's Taskfile or CI.
Remove superseded wrappers and verify that arguments and failures reach callers.

For example, a project that already uses unittest discovery can run `uv run poe test` with this entry.

```toml
[tool.poe.tasks]
test = "python -m unittest discover"
```
