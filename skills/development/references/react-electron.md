# React and Electron boundaries

## React effects

Keep `useEffect` out of product modules when the project adopts an integration boundary for external synchronization.
Derive data during render.
Handle user actions in their event handlers.
Use `useSyncExternalStore` with a working unsubscribe function for external stores.
Put remaining synchronization behind the integration API that owns setup, cleanup, and retries.
Verify resubscription, stale results, unmount cleanup, and duplicate execution as applicable.

## React Compiler checks

Extend the core Oxlint config with the [React profile](../assets/nodejs/react.config.ts) for ESM projects using the automatic JSX runtime.
It includes `ultracite/oxlint/react`, which enables [React Compiler checks](https://oxc.rs/blog/2026-08-18-react-compiler-support) without a build transform.

| Case | Expected diagnostic | Passing alternative |
| --- | --- | --- |
| Mutating an object returned by `useState` | `react/immutability` | Derive a value without mutating state. |
| Calling `Math.random()` during render | `react/purity` | Pass a stable value into the component. |
| Synchronous state update in an effect | `react/set-state-in-effect` | Derive the value during render. |
| Missing or extra effect dependency | `react/exhaustive-effect-dependencies` | List the effect's dependencies. |
| Missing Hook dependency | `react-hooks(exhaustive-deps)` in JSON output | Include the referenced value. |

For build-time memoization in a Vite 8 project, install `oxc-transform-react` alongside `@vitejs/plugin-react` 6.1 or later and enable `react({ compiler: true })` in the Vite config.
Verify the production build separately from linting.

## Product imports

The profile also checks autofocus, forwarded refs, array index keys, and unknown DOM properties across React modules.
Match the override to the product source paths and keep integration modules under the preset.
The override uses `eslint/no-restricted-imports` to reject named `useEffect` imports and default and namespace React imports that expose it.
Use named imports for other React APIs and types.
Use resolver checks or the project's import policy for wrappers, CommonJS loading, computed loads, and other indirect access.
Verify that product imports cannot reach a raw effect through the integration API.

| File | Import | Result |
| --- | --- | --- |
| `src/product/panel.tsx` | `import { useEffect as sync } from "react"` | Fail |
| | `import * as React from "react"` | Fail |
| | `import { useState } from "react"` | Pass |
| Approved `src/integrations/store.ts` | Direct effect import | Pass |

## Scheduled work

Move work out of timers used to coordinate state across React renders.
Use the event or completion signal that owns the transition, or expose a scheduler through the integration that owns the deadline or frame.
Keep real delays, polling, frame work, or idle work behind that API.
For server state already managed by TanStack Query, use `refetchInterval` when periodic refetching is required.
Use `AbortSignal.timeout` for supported request deadlines and combine it with the owning cancellation signal when the request must stop on teardown.
Record the trigger and verify ordering, cancellation, teardown, and behavior under repeated starts.

The same Oxlint override uses `eslint/no-restricted-globals` for these calls, including static access through `window`, `globalThis` and `self`:

- `setTimeout`
- `setInterval`
- `requestAnimationFrame`
- `requestIdleCallback`

Apply it to the owned product source paths, including eligible JS and TS extensions.
Check destructuring, object aliases, computed names, and alternative schedulers in review or through project-specific checks.
Keep an exact list of permitted integration and scheduler entry files in the consumer's config or architecture record.
Cover all other product files with the check and verify one blocked product use and one allowed integration use.
Give each exception a named owner, a required external effect, and a teardown check.

| File | Scheduling example | Result |
| --- | --- | --- |
| `src/product/panel.tsx` | `window.requestAnimationFrame(draw)` | Fail |
| | `setTimeout(refresh, 250)` | Fail |
| | `onClick={refresh}` | Pass |
| Approved `src/integrations/scheduler.ts` | Direct browser timer | Pass |

## Electron process imports

Place main and renderer code in separate directories and put shared contracts in a neutral directory.
Expose process capabilities via a narrow preload bridge and IPC.
Validate messages where they cross the boundary.
Keep blocking main-process work out of the renderer and verify the affected user interaction through its normal entry point.

1. Copy the [Dependency Cruiser config](../assets/nodejs/.dependency-cruiser.json) into the consumer root and merge its entries with existing rules.
2. Set the actual main and renderer roots and include both roots and shared modules in the scan.
3. Configure the TypeScript or bundler resolver used by the project.
4. Install a TypeScript release supported by the project's Dependency Cruiser version and check its reported module count.

The rules reject resolved direct and transitive imports between `electron-renderer/` and `electron-main/`, including via shared barrels and type-only edges.
Use separate bridge and shared modules for permitted edges.
If preload must access a process-specific helper, record the exact allowed bridge entry and edge in the consumer's graph rules and test both that edge and a forbidden renderer edge.
Exercise a resolved alias and an allowed shared contract before relying on the graph.
Validate unresolved or computed loads and runtime IPC separately for the consumer's actual build.

From `electron-renderer/view.ts`, importing `../electron-main/store` fails, including when a shared barrel re-exports it.
Importing a process-neutral contract from `../shared/messages` passes.
