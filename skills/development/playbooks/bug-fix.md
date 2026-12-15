# Bug fix playbook

Reproduce the defect where the caller encountered it.
Vary the suspected trigger while holding the rest of the setup constant to rule out competing causes.
When a cheap local regression path exists, make it fail for the intended reason before changing production code.
Otherwise, use the closest executable reproduction and record its limits.
Rerun the original trigger after the fix and check affected consumers.
