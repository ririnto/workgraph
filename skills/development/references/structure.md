# Structure and abstractions

## Assign responsibility

Keep each business rule with the data it protects and the code that enforces it.
Group code that changes for the same reason.
Separate code when the callers, failure handling, or resource lifetimes differ.
Keep transaction boundaries and external writes visible to the caller that coordinates them.

## Choose identifiers

For UUID identifiers, check the generators the project and framework already provide.
Reuse the project's chosen generator in production and fixtures.

| Identifier property | What to preserve |
| --- | --- |
| Format | Public representation and UUID version |
| Generation | Ordering and randomness |
| Embedded data | Timestamps and host metadata |

Leave these values to their existing owners:

- Persistence-generated IDs
- Protocol-specific values
- Opaque tokens
- Fixed test inputs

## Decide what to share

Add an abstraction for an explicit requirement or when a second production caller needs the same behavior.
Check whether a change to the rule should affect both callers.
Keep similar steps local when they serve different rules.

Name the shared operation after the outcome its callers need.
Expose only the inputs, results, and failure modes they use.
Remove forwarding layers that own no policy, translation, or resource lifetime.
If callers need flags to undo each other's behavior, split the operation at the point where their responsibilities diverge.

## Loop control flow

Prefer iterating over the input or expressing the stopping condition in the loop header.
Use a conditionless loop when termination depends on work in the body or the task requires continuous operation.

For a mid-loop `continue` or an early `return`, try inverting the condition when it makes the normal path clearer.
Keep the guard if inversion adds nesting, separates related actions or changes required behavior.
Check progress, termination, cleanup and async effects on every path.

## Structure tests

Keep the action and expected result in the test.
Share repeated setup through a fixture that creates fresh data for each case.
Pass values that distinguish the case explicitly and give incidental fields stable defaults.
Keep setup local when sharing would hide the transaction, thread, or state under test.

For example, a fixture can create a user with a unique key for both a session test and a preferences test.
The session test decides when to disable the user.
The preferences test chooses the density and checks which user sees it.
