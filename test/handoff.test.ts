import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { suite, test } from "node:test";
import type { TestContext } from "node:test";

import {
  copyRepositoryFiles,
  fixtureDirectory,
  runNode
} from "./fixtures/cli.ts";

const script = "scripts/check-handoff.ts";

const runHandoff = async (
  t: TestContext,
  input: string,
  args: string[] = []
) => {
  const cwd = fixtureDirectory(t, "workgraph-handoff-");
  copyRepositoryFiles(cwd, [script], "skills/delivery");
  return await runNode(
    ["--permission", `--allow-fs-read=${script}`, script, ...args],
    { cwd, input }
  );
};

const sample = readFileSync(
  new URL("../skills/delivery/assets/handoff.json", import.meta.url),
  "utf-8"
);
const complete: unknown = JSON.parse(sample);
assert.ok(complete !== null && typeof complete === "object");

const sha256Trees = {
  checkedTree: "b".repeat(64),
  mergedTree: "b".repeat(64)
};

const cases = [
  {
    name: "accepts a squash merge with SHA-256 object IDs",
    input: JSON.stringify({
      ...complete,
      ...sha256Trees,
      checkedHead: "a".repeat(64),
      mergedHead: "a".repeat(64),
      mergeCommit: "c".repeat(64),
      remoteMain: "c".repeat(64),
      localMain: "c".repeat(64)
    }),
    status: "consistent",
    issues: []
  },
  {
    name: "rejects mixed ID widths even when every group agrees internally",
    input: JSON.stringify({ ...complete, ...sha256Trees }),
    status: "contradictory",
    issues: [
      "checkedHead, mergedHead, checkedTree, mergedTree, mergeCommit, remoteMain, localMain must use the same ID length."
    ]
  },
  {
    name: "accepts the bundled squash merge outside a checkout",
    input: sample,
    status: "consistent",
    issues: []
  },
  {
    name: "reports unfinished checks and task cleanup while preserving another owner's worktree",
    input: JSON.stringify({
      ...complete,
      checks: { tests: "failed", review: "pending" },
      branch: { owner: "task", state: "retained" },
      worktree: { owner: "other", state: "retained" }
    }),
    status: "incomplete",
    issues: [
      "checks.tests failed.",
      "checks.review is pending.",
      "branch is retained."
    ]
  },
  {
    name: "does not infer missing evidence from other fields",
    input: JSON.stringify({
      ...complete,
      mergedTree: undefined,
      checks: {},
      worktree: { state: "removed" }
    }),
    status: "incomplete",
    issues: [
      "Missing mergedTree.",
      "checks must include at least one result.",
      "Missing worktree.owner."
    ]
  },
  {
    name: "compares available heads, trees and main refs even without the merge commit",
    input: JSON.stringify({
      ...complete,
      mergedHead: "d".repeat(40),
      mergedTree: "e".repeat(40),
      mergeCommit: undefined,
      localMain: "f".repeat(40)
    }),
    status: "contradictory",
    issues: [
      "checkedHead, mergedHead must match.",
      "checkedTree, mergedTree must match.",
      "remoteMain, localMain must match.",
      "Missing mergeCommit."
    ]
  },
  {
    name: "rejects removal of a branch owned by someone else",
    input: JSON.stringify({
      ...complete,
      branch: { owner: "other", state: "removed" }
    }),
    status: "contradictory",
    issues: ["branch.owner and branch.state contradict each other."]
  },
  {
    name: "identifies external blockers alongside missing readback",
    input: JSON.stringify({
      ...complete,
      localMain: undefined,
      checks: { review: "blocked" },
      heldActions: ["Await owner release"]
    }),
    status: "blocked",
    issues: [
      "checks.review is blocked.",
      "heldActions[0] Await owner release",
      "Missing localMain."
    ]
  },
  {
    name: "reports invalid fields without echoing their values",
    input: JSON.stringify({
      ...complete,
      mergedTree: "short",
      checks: { tests: true },
      heldActions: [" "],
      extra: "private"
    }),
    status: "invalid",
    issues: [
      "Unknown field extra.",
      "mergedTree must be a full lowercase hexadecimal object ID.",
      "checks.tests has an invalid result.",
      "heldActions[0] must be a nonblank string."
    ]
  }
];

await suite("delivery handoff", { concurrency: 2 }, async () => {
  await Promise.all(
    cases.map(async ({ name, input, status, issues }) => {
      await test(name, async (t) => {
        const result = await runHandoff(t, input);
        assert.equal(
          result.status,
          status === "consistent" ? 0 : 1,
          result.stderr || result.stdout
        );
        assert.equal(result.stderr, "");
        assert.deepEqual(JSON.parse(result.stdout), {
          scope: "delivery-evidence",
          status,
          issues
        });
      });
    })
  );
  await Promise.all(
    [
      ["empty", ""],
      ["malformed", "{"],
      ["array", "[]"],
      ["unexpected argument", sample, "--file"]
    ].map(async ([name, input, ...args]) => {
      await test(`rejects ${name} input`, async (t) => {
        const result = await runHandoff(t, input, args);
        assert.deepEqual(result, {
          status: 2,
          stdout: "",
          stderr: "Expected one handoff JSON object on stdin.\n"
        });
      });
    })
  );
});
