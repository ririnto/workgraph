import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const assets = path.resolve("skills/development/assets");
const consumer = mkdtempSync(path.join(tmpdir(), "workgraph-node-consumer-"));

/**
 * @param args pnpm subcommand and arguments.
 * @param status Expected process exit.
 * @returns Captured stdout.
 */
const run = (args: string[], status = 0): string => {
  const result = spawnSync("pnpm", args, {
    cwd: consumer,
    encoding: "utf-8",
    timeout: 120_000
  });
  assert.ifError(result.error);
  assert.equal(result.status, status, result.stdout + result.stderr);
  return result.stdout;
};

const checkLint = (): unknown => {
  const lint = run(["check", "--format", "json"], 1);
  const start = lint.search(/\{\s*"diagnostics"\s*:/u);
  assert.notEqual(start, -1, lint);
  return JSON.parse(lint.slice(start, lint.lastIndexOf("}") + 1));
};

try {
  for (const entry of [
    "oxfmt.config.ts",
    "oxlint.config.ts",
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
  run(["check"]);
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
          "Delete comments that restate code. Remove dead code and fix workarounds. Use declaration docs for contracts the code cannot express."
      }
    ]
  });
  assert.equal(readFileSync(bodyComments, "utf-8"), commentedBody);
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

trimLabel({ name: "North" });
`;
  writeFileSync(caller, call);
  writeFileSync(dependency, "export const readCount = (): number => 1;\n");
  writeFileSync(labels, labelSource);
  run(["check"]);
  run(["check:typescript"]);
  writeFileSync(labels, labelSource.replace('name: "North"', "name: 1"));
  assert.equal(
    run(["check:typescript", "--pretty", "false"], 1).trim(),
    "src/labels.js(11,13): error TS2322: Type 'number' is not assignable to type 'string'."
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
  assert.equal(readFileSync(caller, "utf-8"), call);
  assert.equal(readFileSync(dependency, "utf-8"), asynchronous);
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
    run(["check:typescript", "--pretty", "false"], 1).trim(),
    ".hidden/.entry.ts(1,14): error TS2322: Type 'number' is not assignable to type 'string'."
  );
  assert.equal(readFileSync(outside, "utf-8"), mistyped);
  process.stdout.write(
    "The copied Node sample checked its project graph and JavaScript types, and the TypeScript preset included hidden source.\n"
  );
} finally {
  rmSync(consumer, { recursive: true });
}
