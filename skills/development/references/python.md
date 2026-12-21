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
Check recovery and the exceptions that reach callers.

Keep public-function type hints without forcing full annotations on private glue code.
Use `match` for dispatch on one value when the declared Python version supports it.
Use Python suite syntax and convert deep recursion to iteration when depth scales with input.

Remove docstrings that merely repeat declarations when their text has no observable use.
If present, a docstring goes first in its module, class, or function body.
Preserve observable docstring text, including text used by introspection, documentation tools, or doctests.

## Loop control

Ruff's `F702` checks `continue` outside a loop.
To reject it inside loops too, copy the [ast-grep rule](../assets/ast-grep/python.yaml) and run `ast-grep scan --rule python.yaml src` alongside Ruff.
Use the project's source paths and declare `ast-grep` in its development tools.

## Project tasks

For a Python project with repeatable tasks, use Poe the Poet in `pyproject.toml`.

1. Run `uv add --dev poethepoet` to record it in the development dependency group.
2. Move the existing command into `[tool.poe.tasks]`.
3. Call the task from the repository's Taskfile or CI.
4. For read-only checks, enforce the lockfile once at the `uv run` entry point.

For example, run `uv run --locked poe check:test:unit` to select a project's unit tests.

```toml
[tool.poe.tasks]
"check:test:unit" = "python -m unittest discover -s tests/unit"
```
