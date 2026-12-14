# Loop control flow

Prefer iterating over the input or expressing the stopping condition in the loop header.
Use a conditionless loop when termination depends on work in the body or the task requires continuous operation.

For a mid-loop `continue` or an early `return`, try inverting the condition when it makes the normal path clearer.
Keep the guard if inversion adds nesting, separates related actions or changes required behavior.
Check progress, termination, cleanup and async effects on every path.
