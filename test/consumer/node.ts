import assert from "node:assert/strict";
import {
  cpSync,
  mkdirSync,
  mkdtempDisposableSync,
  renameSync,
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
  "react.config.ts",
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
const typeErrors = checkLint();
for (const line of [12, 21]) {
  assert.partialDeepStrictEqual(typeErrors, {
    diagnostics: [
      {
        code: "typescript(TS2322)",
        filename: "src/labels.js",
        labels: [{ span: { line } }]
      }
    ]
  });
}
assert.equal(
  run(["check:typecheck", "--pretty", "false", "--listEmittedFiles"], 2).trim(),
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
writeFileSync(
  caller,
  `import { readCount } from "./task.js";

const document = { title: "North" };
void document.title;
export const discarded = void document.title;
void readCount();
for (const title of [document.title]) {
  if (title === "West") {
    continue;
  }
}
`
);
const discarded = checkLint();
for (const [code, line] of [
  ["eslint(no-void)", 4],
  ["eslint(no-void)", 5],
  ["eslint(no-void)", 6],
  ["typescript(no-floating-promises)", 6],
  ["eslint(no-continue)", 9]
] as const) {
  assert.partialDeepStrictEqual(discarded, {
    diagnostics: [
      { code, filename: "src/use-task.ts", labels: [{ span: { line } }] }
    ]
  });
}
writeFileSync(
  caller,
  call
    .replace("  readCount();", "  await readCount();")
    .replace("(): void", "async (): Promise<void>")
);
const config = path.join(consumer, "oxlint.config.ts");
const base = path.join(consumer, "base.ts");
renameSync(config, base);
writeFileSync(
  config,
  `import base from "./base.ts";
import profile from "./react.config.ts";

export default { extends: [base, profile] };
`
);
writeFileSync(
  path.join(consumer, "src/react.d.ts"),
  `declare module "react" {
  export const useEffect: (
    effect: () => undefined | (() => void),
    deps: string[]
  ) => void;
  export const useState: <T>(value: T) => [T, (next: T) => void];
}
`
);
mkdirSync(path.join(consumer, "src/integrations"));
const effects = path.join(consumer, "src/integrations/effects.ts");
writeFileSync(
  effects,
  `import { useEffect, useState } from "react";

export const useTitle = (title: string, extra: string) => {
  const [name, setName] = useState("");
  useEffect(() => {
    setName(title);
  }, [title]);
  useEffect(() => {
    process.title = title;
  }, []);
  useEffect(() => {
    process.title = title;
  }, [title, extra]);
  return name;
};
`
);
mkdirSync(path.join(consumer, "src/product"));
const counter = path.join(consumer, "src/product/counter.ts");
writeFileSync(
  counter,
  `import { useState } from "react";

export const useCounter = () => {
  const [state, setState] = useState({ count: 0 });
  state.count += 1;
  return { count: state.count + Math.random(), setState };
};
`
);
const hooks = checkLint();
for (const [code, filename, line] of [
  ["react(immutability)", "src/product/counter.ts", 5],
  ["react(purity)", "src/product/counter.ts", 6],
  ["react(set-state-in-effect)", "src/integrations/effects.ts", 6],
  ["react(exhaustive-effect-dependencies)", "src/integrations/effects.ts", 10],
  ["react(exhaustive-effect-dependencies)", "src/integrations/effects.ts", 13],
  ["react-hooks(exhaustive-deps)", "src/integrations/effects.ts", 10]
] as const) {
  assert.partialDeepStrictEqual(hooks, {
    diagnostics: [{ code, filename, labels: [{ span: { line } }] }]
  });
}
writeFileSync(
  counter,
  `import { useState } from "react";

export const useCounter = () => {
  const [state, setState] = useState({ count: 0 });
  return { count: state.count + 1, setState };
};
`
);
writeFileSync(
  effects,
  `import { useEffect } from "react";

export const useTitle = (title: string) => {
  useEffect(() => {
    if (!title) {
      return undefined;
    }
    const previous = process.title;
    process.title = title;
    return () => {
      process.title = previous;
    };
  }, [title]);
};
`
);
run(["check"]);
cpSync(effects, path.join(consumer, "src/product/title.ts"));
assert.partialDeepStrictEqual(checkLint(), {
  diagnostics: [
    { code: "eslint(no-restricted-imports)", filename: "src/product/title.ts" }
  ]
});
renameSync(base, config);
cpSync(
  path.join(assets, "typescript/tsconfig.json"),
  path.join(consumer, "tsconfig.json")
);
const tools = path.join(consumer, "tools");
mkdirSync(tools);
const entry = path.join(tools, "entry.ts");
const hidden = path.join(consumer, ".hidden");
mkdirSync(hidden);
const moduleFile = path.join(hidden, ".entry.ts");
const mistyped = "export const marker: string = 1;\n";
const source = `import "../.hidden/.entry.js";\n${mistyped}`;
writeFileSync(entry, source);
writeFileSync(moduleFile, mistyped);
assert.equal(
  run(["check:typecheck", "--pretty", "false", "--listEmittedFiles"], 2).trim(),
  [
    ".hidden/.entry.ts(1,14): error TS2322: Type 'number' is not assignable to type 'string'.",
    "tools/entry.ts(2,14): error TS2322: Type 'number' is not assignable to type 'string'."
  ].join("\n")
);
assertSource(entry, source);
assertSource(moduleFile, mistyped);
process.stdout.write(
  "The copied Node sample checked its project graph and JavaScript types, and the TypeScript preset checked a nested entry point and its hidden import.\n"
);
