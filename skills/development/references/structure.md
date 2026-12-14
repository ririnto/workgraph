# Structure and abstractions

## Assign responsibility

Trace one request from the entry point to its observable result.
Keep each business rule with the data it protects and the code that enforces it.
Group code that changes for the same reason.
Separate code when the callers, failure handling, or resource lifetimes differ.
Keep transaction boundaries and external writes visible to the caller that coordinates them.

## Choose identifiers

For UUID identifiers, check the generators the project and framework already provide.
Reuse the project's chosen generator in production and fixtures.
Preserve the public representation, UUID version, ordering, randomness, timestamps and host metadata.
Leave persistence-generated IDs, protocol-specific values, opaque tokens and fixed test inputs to their existing owners.

## Decide what to share

Start with the existing interface and the simplest direct call.
Add an abstraction for an explicit requirement or when a second production caller needs the same behavior.
Check whether a change to the rule should affect both callers.
Keep similar steps local when they serve different rules.

Name the shared operation after the outcome its callers need.
Expose only the inputs, results, and failure modes they use.
Remove forwarding layers that own no policy, translation, or resource lifetime.
If callers need flags to undo each other's behavior, split the operation at the point where their responsibilities diverge.

## Structure tests

Keep the action and expected result in the test.
Share repeated setup through a fixture that creates fresh data for each case.
Pass values that distinguish the case explicitly and give incidental fields stable defaults.
Keep setup local when sharing would hide the transaction, thread, or state under test.

For example, a fixture can create a user with a unique key for both a session test and a preferences test.
The session test decides when to disable the user.
The preferences test chooses the density and checks which user sees it.
