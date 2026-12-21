# JVM conventions

Declare exactly one top-level type per file.
Use braces for all Java control-flow blocks and all Kotlin `if` and `else` branches, even on one line.

## Declaration order

Group declarations by kind in the order below.
Apply the Kotlin order recursively inside companion objects.

| Order | Java | Kotlin |
| --- | --- | --- |
| 1 | Static fields | Companion object declaration |
| 2 | Instance fields | Instance properties |
| 3 | Instance initializers | Init blocks |
| 4 | Constructors | Constructors |
| 5 | Static methods | Member functions |
| 6 | Instance methods | Non-companion object declarations |
| 7 | Nested interfaces | Nested interfaces |
| 8 | Records | Data classes |
| 9 | Nested classes | Nested classes, including value classes |
| 10 | Nested enums | Nested enums |

Within each kind, group members by visibility and put overrides first in each group.

| Order | Java | Kotlin |
| --- | --- | --- |
| 1 | `public` | `public` |
| 2 | `protected` | `protected` |
| 3 | package-private | `internal` |
| 4 | `private` | `private` |

## Import resolution

Prefer imports over fully qualified types when name resolution remains unchanged.
Keep wildcard imports and retain qualified names when collisions or uncertain resolution require them.
Restrict syntax-only import rules to type references and leave expression receiver chains unchanged.
Verify resolution beyond the current file before accepting import fixes from rules without compiler symbol information.
Review import conversion and control-flow changes for semantic equivalence.
