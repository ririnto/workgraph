# Instruction design

## Write for the caller

Identify who loads the instructions, what they already know and which decision they need to make.
When root instructions, nested skills and memory overlap, consolidate duplicates only in sources you may edit.

| Instruction | Owner |
| --- | --- |
| Project rule | Project |
| Task-specific exception | Skill |
| Tool mechanics | Host |

Write user memory only for an authorized update to a preference that applies across projects.
Flag unresolved conflicts in read-only sources.

Describe the task in the skill description and distinguish it from neighboring tasks.
Keep the essential decisions in the entry point.
Link a procedure or example where its condition first becomes relevant.
Keep parent instructions out of child documents.
Give each shared rule one owner and link to it from independent entry points.

Specify order only when an action depends on prior evidence or authority.
Keep exceptions beside their conditions and distinguish source material from instructions.
Use portable examples and resolve bundled files relative to the installed skill.
Keep temporary assignments, local paths and model defaults out of reusable instructions.

## Maintain the route

When an interface, command, or behavior changes, locate the agent-facing instructions that depend on it and update the affected reference with the code.
Leave unrelated and generated instructions intact.
Measure always-loaded guidance by its distinct decisions, not the number of files or a target word count.
Use the supported host to verify that the revised entry point reaches the correct conditional procedure.

## Verify the route

Select the installed skill in a fresh session and follow the changed links and fragments.
Confirm that the request reaches the intended procedure.
For upgrades, check the active package for superseded files as well as new ones.

Run the same pair of requests before and after a rule change.
Use one fixture and vary only the condition that should trigger the rule.
Check what the caller sees in both cases, including what should stay unchanged.
For example, the [Markdown sample](markdown.md#markdown-hidden-notes) should flag a hidden note and accept the same text displayed as inline code.

| Compare | Hold constant | Verify |
| --- | --- | --- |
| Prompts | Permissions and reasoning effort | Check the required style and output format. |
| Models | Inputs and permissions | Calibrate graders against known outcomes. |
| | | Report failed or ungraded runs separately. |
