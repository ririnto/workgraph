# Code comments

Follow the project's comment conventions.
Document contracts or reasons the code cannot express.
Preserve required API and tool documentation, declaration attachment, directives, licenses, and safety invariants.
Remove commented-out code, obsolete instructions, and comments that justify a workaround in changed files.
Fix the cause or record an unresolved external constraint with its owner and evidence.
When a correction applies only to the current case, keep its scope local.

Put each documentation-comment sentence on a separate source line where the language syntax permits it.
Enforce code comment rules with the corresponding language's linter.

```typescript
/**
 * Reads a configured limit before the operation starts.
 * Returns null when the operation has no limit.
 */
```
