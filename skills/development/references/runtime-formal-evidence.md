# Runtime and formal evidence

## Clean replay

For setup, packaging, and integration changes, replay the existing install, build, and affected checks from a clean checkout or disposable environment without production credentials.
Use separate ports and temporary state for concurrent tasks.
For service changes, start the real service against local fixtures or emulated dependencies, exercise a meaningful path beyond readiness, and shut down task-owned resources.
Distinguish evidence from clean replay, host-only evidence, and blocked or unrun checks.
Do not assign a readiness score from static inspection.

See [Cursor Cookbook agent readiness](https://github.com/cursor/cookbook/tree/main/software-factory/agent-readiness) for optional audit procedures when explicitly requested.

## Runtime verification

Reproduce the user's action on the intended build with the project's driver or CLI.
When several cases share a feature, record these details once:

- Access path
- Required state
- Observable result

For visual changes, compare the rendered result at its intended size with the reference and exercise the affected interactions.
For animations, inspect intermediate frames for jumps, drift or lost contact that the endpoints can hide.
Keep screenshots or recordings for visible results and traces for event order, timing or diagnostics.

## Invariants and generated actions

Choose a method that can expose the remaining risk.

| Question | Method | Evidence |
| --- | --- | --- |
| Can concurrent operations violate an invariant? | Model the actors and transitions in TLA+ and run TLC. | Bounds, checked properties and any counterexample. |
| Does an algorithm satisfy a precise statement? | Check a Lean proof. | Theorem, assumptions and proof result. |
| Which states can a user reach? | Compare a statechart with the model and the running flow. | States, guards, transitions and observed failures. |
| Can generated actions violate a UI property? | Run a property-based driver against an isolated instance. | Initial state, actions, property and a replayable failure trace. |

Tie each result to the behavior exercised at the running interface.
For Bombadil browser failures, use `browser test --reproduce` with the original settings and record any divergence.
Keep a deterministic regression for a confirmed failure when it adds coverage.

## Release-triggered verification

For authorized release testing, pass the immutable build identifier from the existing release event to the runtime checks.
Keep the results with that build and reproduce failures before opening a fix.
Treat unattended changes, publication and deployment as separate actions within the release's actual permissions.
