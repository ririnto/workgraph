# Code comments

Review comments in the code you change.
Explanatory comments are optional, including on packages, public declarations and overrides.
Leave clear code uncommented.
Prefer precise names, types, simple control flow and public contracts that callers can use directly.
Test observable behavior instead of narrating the implementation.
Remove restatements, stale notes and commented-out code.

Trace safety assumptions and warnings such as `IMPORTANT` or `do not remove` to the caller, failing case or external specification.
Fix the cause of a workaround within scope and remove the obsolete explanation.
If the cause lies outside the change, report the remaining constraint, evidence and owner without widening the task.
Keep a case-specific fix local.
Keep a brief explanation only when a verified external constraint would otherwise be easy to violate.
For example, check the protocol specification before keeping a warning that a peer reserves zero.
Do not move a rejected body comment into declaration documentation just to pass lint.

Preserve licenses, type metadata, executable examples and directives that tools consume.
Check what each lint or type suppression hides and fix correctness or safety defects at their source.
When documentation is present, check its accuracy and put each sentence on a separate source line where syntax permits.
