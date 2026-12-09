# Loop control flow

Review guards that use `continue` in the middle of a loop.
Prefer inverting the condition or expressing it in the loop condition when this meets functional requirements and improves readability.
Check that the change preserves the required loop behavior:

- Side effects
- Iteration progress and termination
- Cleanup and `finally` behavior
- Asynchronous flow

Change evaluation order when the result still meets functional requirements.
Keep `continue` when an alternative would fail those requirements or make the code less clear.

Avoid conditionless loops such as `while (true)` and `for (;;)` in JavaScript and TypeScript.
Prefer iterating over the input or expressing the stopping condition in the loop header when this meets functional requirements and improves readability.
Use a conditionless loop only when the exit depends on work in the loop body or the task requires continuous operation.

## Continue and return

Before using `continue` or `return`, try inverting the condition so the normal path stays unindented.
Use `continue` or `return` when the if block contains other required code that prevents a clean inversion.
Consider an else branch when the inverted form would separate related branches.
