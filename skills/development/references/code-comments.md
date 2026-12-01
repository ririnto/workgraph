# Code comments

Follow the project's comment conventions.
Use declaration documentation for contracts and context the code cannot express.
Leave self-explanatory declarations uncommented, including exports used only within the project.
Preserve required API and tool documentation, declaration attachment, directives, licenses, and safety invariants.
Remove commented-out code, obsolete instructions, and comments that justify a workaround in changed files.
Fix the cause or record an unresolved external constraint with its owner and evidence.
When a correction applies only to the current case, keep its scope local.

Put each documentation-comment sentence on a separate source line where the language syntax permits it.
Enforce code comment rules with the corresponding language's linter.

```typescript
/**
 * Returns null when callers should inherit the limit from their parent scope.
 */
```
