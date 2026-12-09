import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { validateCatalogVersions } from "../test/validation/check-catalog-versions.ts";
import { validateYamlExtensions } from "../test/validation/check-yaml-extensions.ts";
import { runNode } from "./fixtures/cli.ts";

await test("maintained YAML uses .yaml except allowlisted .yml consumers", () => {
  assert.deepEqual(validateYamlExtensions(["config.yaml"], {}), []);
  assert.deepEqual(
    validateYamlExtensions([".github/ISSUE_TEMPLATE/bug_report.yml"], {
      ".github/ISSUE_TEMPLATE/bug_report.yml":
        "GitHub issue forms require the .yml filename."
    }),
    []
  );
  assert.deepEqual(validateYamlExtensions(["config.yml"], {}), [
    "config.yml: use .yaml for maintained YAML, or record the consumer's required filename in test/validation/yaml-extension-allowlist.json."
  ]);
});

await test("dependency entries stay in the pnpm catalog", () => {
  assert.deepEqual(
    validateCatalogVersions({ devDependencies: { pnpm: "catalog:" } }),
    []
  );
  assert.deepEqual(validateCatalogVersions({ devDependencies: {} }), []);
  assert.deepEqual(validateCatalogVersions({}), []);
  assert.deepEqual(
    validateCatalogVersions({ devDependencies: { pnpm: "^12.0.0" } }),
    [
      'package.json devDependencies.pnpm must use "catalog:" so versions stay in pnpm-workspace.yaml.'
    ]
  );
  assert.deepEqual(validateCatalogVersions({ dependencies: [] }), [
    "package.json dependencies must contain an object."
  ]);
  assert.deepEqual(validateCatalogVersions(null), [
    "package.json must contain an object."
  ]);
});

await test("convention CLIs accept the repository", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  for (const script of [
    "test/validation/check-yaml-extensions.ts",
    "test/validation/check-catalog-versions.ts"
  ]) {
    const result = runNode([script], root);
    assert.equal(result.status, 0, result.stderr);
  }
});

await test("convention CLIs leave the repository unchanged", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const status = () =>
    runNode(
      [
        "--input-type=module",
        "-e",
        "import { execFileSync } from 'node:child_process'; process.stdout.write(execFileSync('git', ['--no-optional-locks', 'status', '--porcelain=v1', '-z'], { encoding: 'utf-8' }));"
      ],
      root
    )
      .stdout.split("\0")
      .filter((entry) => entry !== "" && !entry.endsWith(" go.work.sum"))
      .join("\0");
  const before = status();
  for (const script of [
    "test/validation/check-yaml-extensions.ts",
    "test/validation/check-catalog-versions.ts"
  ]) {
    const result = runNode([script], root);
    assert.equal(result.status, 0, result.stderr);
  }
  assert.equal(status(), before);
});
