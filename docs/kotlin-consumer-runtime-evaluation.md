# Kotlin consumer runtime evaluation

This evaluation covers the first Kotlin consumer slice of [issue #523](https://github.com/ririnto/workgraph/issues/523).
[PR #525](https://github.com/ririnto/workgraph/pull/525) shipped daemon reuse in the isolated Gradle sample.
[PR #530](https://github.com/ririnto/workgraph/pull/530) consolidated the consumer helpers.
The owner-host measurements below verify case preservation and leave the standalone timing goal unverified.

## Method

Current checkouts use `pnpm check:kotlin` after a frozen dependency install.
The current [consumer runner](../scripts/check-ktlint-consumer.ts) checks the build logic and clean sample together, then checks all failing source fixtures in a second build.
The measurements below describe the former three-build `pnpm check:kotlin:consumer` procedure.
The [ktlint Gradle plugin documentation](https://github.com/JLLeitschuh/ktlint-gradle/tree/v14.2.0#tasks) identifies `ktlintCheck` as the task that checks every source set and the Kotlin build scripts.
The [Gradle 9.9.1 daemon guide](https://docs.gradle.org/9.9.1/userguide/gradle_daemon.html) explains daemon compatibility, single-use daemons, and the stop command.

I used the former runner for both modes and temporarily changed its `--daemon` flag to `--no-daemon` for the baseline.
Both modes ran the same assertions in a fresh sample and included cleanup in the timing.
The baseline isolates the daemon flag and retains the same cleanup call.
I ran both commands on December 7, 2026, on the same arm64 macOS host using Node 24.22.3, pnpm 12.21.0, JDK 25, and the bundled Gradle 9.9.1 wrapper.
I alternated baseline and candidate five times per command and measured wall-clock seconds.
The runs reused dependency caches and the stand-alone series followed a successful warm-up run.
The full-check series used the system Clang and macOS SDK on both sides after the default linker failed to resolve `libresolv`.
Concurrent workload changed during the series and the host load exceeded its ten logical CPUs.

## Case outcomes

Each timed invocation completed the following assertions and exited 0 in both modes.

| Input | Gradle exit | Observed result |
| --- | ---: | --- |
| Sample with its bundled EditorConfig and conforming fixtures | 0 | The main-source JSON report was an empty array. |
| Same sample with its EditorConfig removed | 1 | ktlint reported the declaration-site and call-site trailing-comma violations in `TrailingComma.kt`. |
| Restored EditorConfig with `Matching.kt` and a source file missing its final newline | 1 | ktlint reported two body-comment diagnostics at the asserted locations and a final-newline violation. |

The runner confirmed that lint left the checked source bytes intact in each completed invocation.
The current check preserves the same diagnostics and source checks, with both invalid source cases in one failing build.

## Owner-host results

All listed invocations exited 0.
Values are wall-clock seconds in execution order for each mode.

| Command | Mode | Pair 1 | Pair 2 | Pair 3 | Pair 4 | Pair 5 | Median |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `pnpm check:kotlin:consumer` | Baseline | 279.03 | 159.64 | 75.18 | 111.54 | 70.34 | 111.54 |
| `pnpm check:kotlin:consumer` | Candidate | 250.72 | 130.48 | 61.93 | 123.74 | 49.64 | 123.74 |
| `pnpm check` | Baseline | 100.19 | 55.72 | 63.46 | 76.89 | 61.62 | 63.46 |
| `pnpm check` | Candidate | 47.15 | 50.17 | 56.96 | 71.70 | 55.99 | 55.99 |

The first standalone invocation before alternation passed in 547.63 seconds and is outside the table.
The candidate took less time in four standalone pairs and all five full-check pairs.
The standalone candidate median exceeded the baseline median.
The full-check candidate median fell below the issue's Cloud target of 57.53 seconds, while the standalone median exceeded 31.47 seconds.
Both series had overlapping ranges and the host differed from the issue's Cloud measurement host.
These runs establish case preservation under both modes and leave the size and repeatability of the speedup unresolved.
