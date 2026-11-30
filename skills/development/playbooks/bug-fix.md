# Bug fix playbook

Reproduce the trigger on the matching execution surface before fixing it.
Use the reproduction to rule out competing causes and confirm what triggers the defect.
When a cheap local regression path exists, make it fail for the intended reason before changing production code.
Otherwise, use the closest executable reproduction and record its limits.
Rerun the original trigger after the fix and check affected consumers.
