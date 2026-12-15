# Select and adopt lint checks

When lint or tests fail, diagnose and fix the cause.
Do not disable a rule, relax a threshold or add a suppression to make a run pass.

Before changing a rule, trace its shipped definition, executable tests and samples to the installed or copied version each consumer uses.
Distinguish written guidance from checks the consumer enables and assets it still needs to install.
Fix the rule at its source.
Run one representative consumer's read-only check on a violation and a nearby allowed case before porting the change.
If a consumer must change first, record the affected upstream rule, tests and sample paths with the reproducing cases for follow-up.

Use compatible built-in rules before adding custom rules.
Keep formatters and linters within their own language.
Scope a custom rule to the recurring syntax or path it checks and name the violation and its fix in the diagnostic.

When adopting a bundled rule, copy its assets with the [MIT license notice](../../../LICENSE) and any additional license and attribution.
Register consumer-relative paths and merge settings into the project's existing checks and formatters.
For a path-specific rule, include a file outside its scope in the allowed case.
Offer automatic fixes only when they preserve behavior, effects and directives.
Verify repeated formatting and fixes converge.
