# Check handoff evidence offline

Use this optional check for a PR whose merge commit should now be the tip of `main`.
A consistent report only means the supplied delivery evidence agrees.
Verify product acceptance separately by repeating the original task through the user-facing interface.
It cannot confirm live state, grant permission, or perform cleanup.

From the Delivery skill directory, run the [checker](../scripts/check-handoff.ts) with Node.js 24.23.0 and the [example](../assets/handoff.json).

```sh
node scripts/check-handoff.ts < assets/handoff.json
```

The example prints `{"scope":"delivery-evidence","status":"consistent","issues":[]}` and exits with code 0.
Copy the example outside the plugin and replace the placeholders with your observations.
Omit unknown fields so the report identifies missing evidence.

## Record the same delivery throughout

Use full lowercase Git object IDs of one length, either 40 or 64 characters.

| Fields | What to record |
| --- | --- |
| `checkedHead`, `mergedHead` | The reviewed PR head and the final PR head at merge. |
| `checkedTree`, `mergedTree` | The tested candidate's tree and the tree of the resulting commit on main. |
| `mergeCommit`, `remoteMain`, `localMain` | The resulting commit and the remote and local main tips after sync. |
| `checks` | Each required check by name and its result, one of `passed`, `pending`, `failed`, or `blocked`. |
| `branch`, `worktree` | Each task resource's owner and observed state. |
| `heldActions` | An array of actions waiting on external authority or dependencies, empty when none remain. |

The IDs within each row must agree.
A squash merge can have a different commit ID from the PR head.
If main has advanced, verify ancestry and later changes separately.
Never change evidence or remove resources to obtain a passing result.

For each resource, use `task` with `removed` after verified cleanup, `other` with `retained` for untouched unrelated work, or `none` with `unused`.
A retained task resource keeps the report incomplete.
Use `heldActions` to explain any external hold.

## Read the result

Exit code 1 reports every issue in the JSON array.
The first applicable status wins.

1. `contradictory` flags conflicting IDs or incompatible ownership and state.
2. `invalid` flags unknown fields or malformed values.
3. `blocked` flags blocked checks or held actions.
4. `incomplete` flags missing evidence, an empty check list, pending or failed checks, or retained task resources.

Exit code 2 means the command did not receive one JSON object on standard input or received extra arguments.
