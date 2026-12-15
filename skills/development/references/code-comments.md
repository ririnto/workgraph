# Code comments

Explanatory comments and declaration documentation are optional, including on packages, exports and overrides.
Check the format of existing comments without requiring new ones.
Preserve licenses, tool directives, type information and observable behavior when editing comments.
Verify safety invariants against the implementation, tests and existing contracts.
Remove commented-out code, obsolete instructions, and comments that justify a workaround in changed files.
Fix the cause or record an unresolved external constraint with its owner and evidence.
When a correction applies only to the current case, keep its scope local.

Put each documentation-comment sentence on a separate source line where the language syntax permits it.

```typescript
/**
 * Returns null when callers should inherit the limit from their parent scope.
 */
```
