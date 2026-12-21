# React and Electron boundaries

## React effects

Keep `useEffect` out of product modules when the project adopts an integration boundary for external synchronization.
Derive data during render.
Handle user actions in their event handlers.
Use `useSyncExternalStore` with a working unsubscribe function for external stores.
Put remaining synchronization behind the integration API that owns setup, cleanup, and retries.
Verify resubscription, stale results, unmount cleanup, and duplicate execution as applicable.

## React Compiler and product boundaries

Extend the core Oxlint config with the [React profile](../assets/nodejs/react.config.ts) for ESM projects using the automatic JSX runtime.
Match the product override to your source paths and keep integration modules under the preset.
Check that wrappers and re-exports cannot bypass the boundary.

[React Compiler linting](https://oxc.rs/blog/2026-08-18-react-compiler-support) does not enable build-time memoization.
If you enable the transform, verify the production build separately.

## Scheduled work

Move work out of timers used to coordinate state across React renders.
Use the event or completion signal that owns the transition, or expose a scheduler through the integration that owns the deadline or frame.
Keep real delays, polling, frame work, or idle work behind that API.
For server state already managed by TanStack Query, use `refetchInterval` when periodic refetching is required.
Use `AbortSignal.timeout` for supported request deadlines and combine it with the owning cancellation signal when the request must stop on teardown.
Record the trigger and verify ordering, cancellation, teardown, and behavior under repeated starts.

Check indirect scheduling through aliases, destructuring or computed names in review.
Verify that product modules cannot schedule work directly and that each approved adapter cancels work on teardown.

## Electron process imports

Place main and renderer code in separate directories and put shared contracts in a neutral directory.
Expose process capabilities via a narrow preload bridge and IPC.
Validate messages where they cross the boundary.
Keep blocking main-process work out of the renderer and verify the affected user interaction through its normal entry point.

1. Copy the [Dependency Cruiser config](../assets/nodejs/.dependency-cruiser.json) into the consumer root and merge its entries with existing rules.
2. Set the actual main and renderer roots and include both roots and shared modules in the scan.
3. Configure the TypeScript or bundler resolver used by the project.
4. Install a TypeScript release supported by the project's Dependency Cruiser version and check its reported module count.

Exercise a forbidden import through a shared barrel and an allowed shared contract.
Check aliases and type-only imports as well.

Validate unresolved or computed loads and runtime IPC separately for the consumer's actual build.
