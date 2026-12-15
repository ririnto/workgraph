import assert from "node:assert/strict";
import {
  cpSync,
  mkdirSync,
  mkdtempDisposableSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { assertSource, consumerCommand } from "../fixtures/consumer.ts";

const assets = path.resolve("skills/development/assets");
using directory = mkdtempDisposableSync(
  path.join(tmpdir(), "workgraph-node-consumer-")
);
const consumer = directory.path;

const run = consumerCommand("pnpm", { cwd: consumer, timeout: 120_000 });

const checkLint = (): unknown => {
  const lint = run(["check:lint", "--format", "json"], 1);
  const start = lint.search(/\{\s*"diagnostics"\s*:/u);
  assert.notEqual(start, -1, lint);
  return JSON.parse(lint.slice(start, lint.lastIndexOf("}") + 1));
};

for (const entry of [
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "plugins",
  "src",
  "tsconfig.json"
]) {
  cpSync(path.join(assets, "nodejs", entry), path.join(consumer, entry), {
    recursive: true
  });
}
for (const tool of ["oxfmt", "oxlint"]) {
  cpSync(
    path.join(assets, "nodejs", `${tool}.config.sample.ts`),
    path.join(consumer, `${tool}.config.ts`)
  );
}
run(["install", "--frozen-lockfile"]);
const bodyComments = path.join(consumer, "src/body-comments.ts");
const validBody = `const addLabel = (labels: string[]): number => {
  /* SPDX-License-Identifier: MIT */
  /* c8 ignore next */
  labels.push("North");
  return labels.length;
};

addLabel([]);
`;
writeFileSync(bodyComments, validBody);
const caller = path.join(consumer, "src/use-task.ts");
const dependency = path.join(consumer, "src/task.ts");
const labels = path.join(consumer, "src/labels.js");
const call =
  'import { readCount } from "./task.js";\n\nexport const check = (): void => {\n  readCount();\n};\n';
const labelSource = `/**
 * @typedef {object} Label
 * @property {string} name
 */

/**
 * @param {Label} label
 */
export const trimLabel = (label) => label.name.trim();

trimLabel({
  name: "North"
});

export const defaultLabel = () => {
  /**
   * Region names accepted by the upstream feed.
   * @typedef {"North" | "South"} Region
   */
  /** @type {Region} */
  const region = "North";
  return region;
};
`;
writeFileSync(caller, call);
writeFileSync(dependency, "export const readCount = (): number => 1;\n");
writeFileSync(labels, labelSource);
run(["check"]);
assertSource(labels, labelSource);
const commentedBody = validBody.replace(
  '  labels.push("North");',
  '  // Add North.\n  labels.push("North");'
);
writeFileSync(bodyComments, commentedBody);
assert.partialDeepStrictEqual(checkLint(), {
  diagnostics: [
    {
      code: "comments(no-body-comments)",
      filename: "src/body-comments.ts",
      message:
        "Delete comments that restate code. Remove dead code and fix workarounds."
    }
  ]
});
assertSource(bodyComments, commentedBody);
writeFileSync(bodyComments, validBody);
writeFileSync(
  labels,
  labelSource
    .replace('name: "North"', "name: 1")
    .replace('region = "North"', 'region = "West"')
);
assert.equal(
  run(["check:typecheck", "--pretty", "false", "--listEmittedFiles"], 1).trim(),
  [
    "src/labels.js(12,3): error TS2322: Type 'number' is not assignable to type 'string'.",
    "src/labels.js(21,9): error TS2322: Type '\"West\"' is not assignable to type 'Region'."
  ].join("\n")
);
writeFileSync(labels, labelSource);
const asynchronous =
  "export const readCount = async (): Promise<number> => {\n  const count = await Promise.resolve(1);\n  return count + 1;\n};\n";
writeFileSync(dependency, asynchronous);
assert.partialDeepStrictEqual(checkLint(), {
  diagnostics: [
    {
      code: "typescript(no-floating-promises)",
      filename: "src/use-task.ts"
    }
  ]
});
assertSource(caller, call);
assertSource(dependency, asynchronous);
cpSync(
  path.join(assets, "typescript/tsconfig.json"),
  path.join(consumer, "tsconfig.json")
);
const hidden = path.join(consumer, ".hidden");
mkdirSync(hidden);
const outside = path.join(hidden, ".entry.ts");
const mistyped = "export const marker: string = 1;\n";
writeFileSync(outside, mistyped);
assert.equal(
  run(["check:typecheck", "--pretty", "false", "--listEmittedFiles"], 1).trim(),
  ".hidden/.entry.ts(1,14): error TS2322: Type 'number' is not assignable to type 'string'."
);
assertSource(outside, mistyped);
process.stdout.write(
  "The copied Node sample checked its project graph and JavaScript types, and the TypeScript preset included hidden source.\n"
);
