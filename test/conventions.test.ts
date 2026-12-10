import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  assertCommand,
  fixtureDirectory,
  runNode,
  writeFixtureFiles
} from "./fixtures/cli.ts";
import { validateCatalogVersions } from "./validation/check-catalog-versions.ts";
import { validateYamlExtensions } from "./validation/check-yaml-extensions.ts";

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
  const source = "skills/development/assets/nodejs/package.json";
  assert.deepEqual(
    validateCatalogVersions({ devDependencies: { pnpm: "catalog:" } }, source),
    []
  );
  assert.deepEqual(
    validateCatalogVersions({ devDependencies: {} }, source),
    []
  );
  assert.deepEqual(validateCatalogVersions({}, source), []);
  assert.deepEqual(
    validateCatalogVersions({ devDependencies: { pnpm: "^12.0.0" } }, source),
    [
      `${source} devDependencies.pnpm must use "catalog:" so versions stay in pnpm-workspace.yaml.`
    ]
  );
  assert.deepEqual(validateCatalogVersions({ dependencies: [] }, source), [
    `${source} dependencies must contain an object.`
  ]);
  assert.deepEqual(validateCatalogVersions(null, source), [
    `${source} must contain an object.`
  ]);
});

await test("convention CLIs accept the checkout without changing it", () => {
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
    "test/validation/check-catalog-versions.ts",
    "test/validation/check-lint-rule-ownership.ts"
  ]) {
    const result = runNode([script], root);
    assert.equal(result.status, 0, result.stderr);
  }
  assert.equal(status(), before);
});

await test("local lint modules provide one rule per configured file", (t) => {
  const cwd = fixtureDirectory(t, "workgraph lint ownership ");
  const markdownConfig = `{
    // Package rules are not owned here.
    "customRules": ["rules/single.mjs", "rules/combined.mjs", "external-rules"],
  }`;
  const files = {
    ".markdownlint-cli2.jsonc": markdownConfig,
    "oxlint.config.ts": `export default { jsPlugins: [
      "./plugins/single.mjs",
      { name: "two", specifier: "./plugins/combined.mjs" },
      "./plugins/empty.mjs",
      "external-plugin"
    ] };`,
    "plugins/combined.mjs":
      "export default { rules: { first: {}, second: {} } };",
    "plugins/empty.mjs": "export default { rules: {} };",
    "plugins/single.mjs": "export default { rules: { one: {} } };",
    "rules/combined.mjs":
      "export default [{ names: ['one', 'alias'] }, { names: ['two'] }];",
    "rules/single.mjs": "export default { names: ['one', 'alias'] };"
  };
  writeFixtureFiles(cwd, files);
  const script = fileURLToPath(
    new URL("validation/check-lint-rule-ownership.ts", import.meta.url)
  );
  assertCommand(
    runNode([script], cwd),
    "",
    "rules/combined.mjs: customRules must provide one rule per local file (found 2).\n" +
      "plugins/combined.mjs: jsPlugins must provide one rule per local file (found 2).\n" +
      "plugins/empty.mjs: jsPlugins must provide one rule per local file (found 0).\n"
  );
  assert.equal(
    readFileSync(path.join(cwd, ".markdownlint-cli2.jsonc"), "utf-8"),
    markdownConfig
  );
  writeFixtureFiles(cwd, {
    "plugins/combined.mjs": files["plugins/single.mjs"],
    "plugins/empty.mjs": files["plugins/single.mjs"],
    "rules/combined.mjs": "export default [{ names: ['two'] }];"
  });
  assertCommand(runNode([script], cwd), "");
});

await test("lint ownership checks Markdownlint modules resolved by Node", (t) => {
  const cwd = fixtureDirectory(t, "workgraph lint resolution ");
  const rules = "rule search/combined/rules.cjs";
  writeFixtureFiles(cwd, {
    ".markdownlint-cli2.jsonc": `{
      "customRules": ["./combined"],
      "modulePaths": ["rule search"]
    }`,
    "oxlint.config.ts": "export default {};",
    "rule search/combined/package.json": '{"main":"rules.cjs"}',
    [rules]: "module.exports = [{ names: ['one'] }, { names: ['two'] }];"
  });
  const script = fileURLToPath(
    new URL("validation/check-lint-rule-ownership.ts", import.meta.url)
  );
  assertCommand(
    runNode([script], cwd),
    "",
    `${rules}: customRules must provide one rule per local file (found 2).\n`
  );
  writeFixtureFiles(cwd, { [rules]: "module.exports = [{ names: ['one'] }];" });
  assertCommand(runNode([script], cwd), "");
});

await test("lint ownership checks plugins registered only in Oxlint overrides", (t) => {
  const cwd = fixtureDirectory(t, "workgraph lint overrides ");
  const plugin = "plugins/combined.mjs";
  const first = "first: { create() { return {}; } }";
  writeFixtureFiles(cwd, {
    ".markdownlint-cli2.jsonc": "{}",
    [plugin]: `export default { rules: { ${first}, second: { create() { return {}; } } } };`
  });
  const script = fileURLToPath(
    new URL("validation/check-lint-rule-ownership.ts", import.meta.url)
  );
  for (const config of [
    { overrides: [{ files: ["*.ts"], jsPlugins: [`./${plugin}`] }] },
    {
      extends: [
        {
          extends: [
            {
              overrides: [
                { files: ["*.ts"], jsPlugins: [path.join(cwd, plugin)] }
              ]
            }
          ]
        }
      ]
    }
  ]) {
    writeFixtureFiles(cwd, {
      "oxlint.config.ts": `export default ${JSON.stringify(config)};`
    });
    assertCommand(
      runNode([script], cwd),
      "",
      `${plugin}: jsPlugins must provide one rule per local file (found 2).\n`
    );
  }
  writeFixtureFiles(cwd, {
    [plugin]: `export default { rules: { ${first} } };`
  });
  assertCommand(runNode([script], cwd), "");
});
