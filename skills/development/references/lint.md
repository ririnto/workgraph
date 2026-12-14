# Select and adopt lint checks

When lint or tests fail, diagnose and fix the cause.
Do not disable a rule, relax a threshold or add a suppression to make a run pass.
If the user asks to change a rule, update its definition and verify both allowed and rejected cases.

Use compatible built-in rules before adding custom rules.
Keep formatters and linters within their own language.
Scope a custom rule to the recurring syntax or path it checks and name the violation and its fix in the diagnostic.

When adopting a bundled rule, copy its assets with the [MIT license notice](../../../LICENSE) and any additional license and attribution.
Register consumer-relative paths and merge settings into the project's existing checks and formatters.
Run the consumer's read-only command against a violation and an allowed case, including a case outside any scoped boundary.
Offer automatic fixes only when they preserve behavior, effects and directives.
Verify repeated formatting and fixes converge.
