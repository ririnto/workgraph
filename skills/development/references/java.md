# Java

## Declarations

Use lower camel case for values and upper camel case for types.
Preserve names required by overridden contracts and `_` for language-supported unnamed bindings.
Prefer final fields and local bindings when mutation is unnecessary.

Use the project's structured logger instead of `System.out` or `System.err` for application diagnostics.

Keep package names, module names, coordinates, source sets, and build tasks within the requested scope.
Introduce records, sealed types, pattern matching, or switch expressions only when the declared release supports them.
Prefer stable syntax over preview features.

## Tooling

Preserve existing Java tooling, including Spotless with Palantir Java Format and Checkstyle when selected.
Check compatibility separately from the compilation target:

- Formatter
- Checker
- Build tool
- Lint runtime

To reject both forms of `continue`, merge the [Checkstyle `IllegalToken` setting](../assets/gradle/config/checkstyle/checkstyle.xml) into `TreeWalker`.
Keep existing tokens when adding `LITERAL_CONTINUE`.
Run `./gradlew checkstyleMain checkstyleTest` in the Gradle sample or the consumer's equivalent tasks.

Check existing Javadoc for accuracy and multiline formatting.
Review method-body spacing beyond the selected tools' proven coverage.
Do not treat lexical logging patterns as semantic checks because text blocks and shadowed names can produce false positives.

When translating Kotlin rules, omit Kotlin-only syntax and unsupported trailing commas.
