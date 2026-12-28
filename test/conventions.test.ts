import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, renameSync, symlinkSync } from "node:fs";
import path from "node:path";
import { suite, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import { checkCatalogVersions } from "./checks/check-catalog-versions.ts";
import { oxlintPlugins } from "./checks/lint-config.ts";
import {
  assertCommand,
  createGitFixture,
  fixtureDirectory,
  runNode,
  writeFixtureFiles
} from "./fixtures/cli.ts";

await test("YAML extension check follows working-tree renames and ignores only allowed paths", async (t) => {
  const fixture = createGitFixture(t, "workgraph-yaml-");
  const script = fileURLToPath(
    new URL("checks/check-yaml-extensions.ts", import.meta.url)
  );
  writeFixtureFiles(fixture.cwd, {
    ".gitignore": "ignored.yml\n",
    ".github/ISSUE_TEMPLATE/bug_report.yml": "name: Bug report\n",
    "config.yml": "enabled: true\n",
    "ignored.yml": "enabled: true\n"
  });
  execFileSync("git", ["add", "."], fixture);
  const rejected = await runNode([script], fixture);
  assert.equal(rejected.status, 1, rejected.stderr);
  renameSync(
    path.join(fixture.cwd, "config.yml"),
    path.join(fixture.cwd, "config.yaml")
  );
  const renamed = await runNode([script], fixture);
  assert.equal(renamed.status, 0, renamed.stderr);
  writeFixtureFiles(fixture.cwd, { "new.yml": "enabled: true\n" });
  const untracked = await runNode([script], fixture);
  assert.equal(untracked.status, 1, untracked.stderr);
});

await test("dependency entries stay in the pnpm catalog", () => {
  const source = "skills/development/assets/nodejs/package.json";
  assert.deepEqual(
    checkCatalogVersions({ devDependencies: { pnpm: "catalog:" } }, source),
    []
  );
  assert.deepEqual(checkCatalogVersions({ devDependencies: {} }, source), []);
  assert.deepEqual(checkCatalogVersions({}, source), []);
  assert.deepEqual(
    checkCatalogVersions({ devDependencies: { pnpm: "^12.0.0" } }, source),
    [
      `${source} devDependencies.pnpm must use "catalog:" so versions stay in pnpm-workspace.yaml.`
    ]
  );
  assert.deepEqual(checkCatalogVersions({ dependencies: [] }, source), [
    `${source} dependencies must contain an object.`
  ]);
  assert.deepEqual(checkCatalogVersions(null, source), [
    `${source} must contain an object.`
  ]);
});

await test("convention CLIs accept the checkout without changing it", async () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const status = () =>
    execFileSync(
      "git",
      [
        "--no-optional-locks",
        "status",
        "--porcelain=v1",
        "-z",
        "--",
        ".",
        ":(exclude)go.work.sum"
      ],
      { cwd: root, encoding: "utf-8" }
    );
  const before = status();
  await Promise.all(
    [
      "test/checks/check-yaml-extensions.ts",
      "test/checks/check-catalog-versions.ts",
      "test/checks/check-lint-rule-ownership.ts"
    ].map(async (script) => {
      const result = await runNode([script], { cwd: root });
      assert.equal(result.status, 0, result.stderr);
    })
  );
  assert.equal(status(), before);
});

await suite("lint rule ownership", { concurrency: 2 }, async () => {
  const script = fileURLToPath(
    new URL("checks/check-lint-rule-ownership.ts", import.meta.url)
  );
  await test("every four-config graph exposes direct and override plugins once per reachable config", () => {
    const vertices = [0, 1, 2, 3];
    const edgeCount = vertices.length ** 2;
    const plugins = vertices.map((id) => ({
      direct: `./direct-${id}.ts`,
      override: { specifier: `./override-${id}.ts` }
    }));
    for (let graph = 0; graph < 2 ** edgeCount; graph += 1) {
      const bits = graph.toString(2).padStart(edgeCount, "0");
      const edges = vertices.map((from) =>
        vertices.filter((to) => bits[from * vertices.length + to] === "1")
      );
      const configs = plugins.map(({ direct, override }) => ({
        extends: [] as unknown[],
        jsPlugins: [direct],
        overrides: [{ jsPlugins: [override] }]
      }));
      for (const [id, targets] of edges.entries()) {
        configs[id].extends = targets.map((target) => configs[target]);
      }
      const [oneHop] = edges;
      const twoHops = oneHop.flatMap((id) => edges[id]);
      const threeHops = twoHops.flatMap((id) => edges[id]);
      const reachable = new Set([0, ...oneHop, ...twoHops, ...threeHops]);
      const expected = [...reachable].flatMap((id) => [
        plugins[id].direct,
        plugins[id].override
      ]);
      const actual = oxlintPlugins(configs[0]);
      const trace = JSON.stringify(edges);
      assert.equal(actual.length, expected.length, trace);
      assert.deepEqual(new Set(actual), new Set(expected), trace);
    }
  });

  await test("local lint modules provide one rule per configured file", async (t) => {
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
      "node_modules/external-plugin/package.json": '{"main":"index.cjs"}',
      "node_modules/external-plugin/index.cjs":
        "throw new Error('The gate must not load an installed plugin.');",
      "plugins/combined.mjs":
        "export default { rules: { first: {}, second: {} } };",
      "plugins/empty.mjs": "export default { rules: {} };",
      "plugins/single.mjs": "export default { rules: { one: {} } };",
      "rules/combined.mjs":
        "export default [{ names: ['one', 'alias'] }, { names: ['two'] }];",
      "rules/single.mjs": "export default { names: ['one', 'alias'] };"
    };
    writeFixtureFiles(cwd, files);
    assertCommand(
      await runNode([script], { cwd }),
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
    assertCommand(await runNode([script], { cwd }), "");
  });

  await test("lint ownership checks Markdownlint modules resolved by Node", async (t) => {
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
    assertCommand(
      await runNode([script], { cwd }),
      "",
      `${rules}: customRules must provide one rule per local file (found 2).\n`
    );
    writeFixtureFiles(cwd, {
      [rules]: "module.exports = [{ names: ['one'] }];"
    });
    assertCommand(await runNode([script], { cwd }), "");
  });

  await test("lint ownership checks plugins registered only in Oxlint overrides", async (t) => {
    const cwd = fixtureDirectory(t, "workgraph lint overrides ");
    const plugin = "plugins/combined.mjs";
    const first = "first: { create() { return {}; } }";
    writeFixtureFiles(cwd, {
      ".markdownlint-cli2.jsonc": "{}",
      [plugin]: `export default { rules: { ${first}, second: { create() { return {}; } } } };`
    });
    const checkConfig = async (config: object) => {
      writeFixtureFiles(cwd, {
        "oxlint.config.ts": `export default ${JSON.stringify(config)};`
      });
      assertCommand(
        await runNode([script], { cwd }),
        "",
        `${plugin}: jsPlugins must provide one rule per local file (found 2).\n`
      );
    };
    await checkConfig({
      overrides: [{ files: ["*.ts"], jsPlugins: [`./${plugin}`] }]
    });
    await checkConfig({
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
    });
    writeFixtureFiles(cwd, {
      [plugin]: `export default { rules: { ${first} } };`
    });
    assertCommand(await runNode([script], { cwd }), "");
  });

  await test("lint ownership classifies Oxlint plugin specifiers by their resolved file", async (t) => {
    const fixture = fixtureDirectory(t, "workgraph lint specifiers ");
    const cwd = path.join(fixture, "checkout");
    const combined = "plugins/combined.js";
    const rules = "{ rules: { first: {}, second: {} } }";
    const jsonChoice = "plugins/json-choice.cjs";
    const nodeChoice = "plugins/native-choice.cjs";
    const space = "plugins/with space.js";
    writeFixtureFiles(cwd, {
      ".markdownlint-cli2.jsonc": "{}",
      "package.json": JSON.stringify({
        name: "workgraph-ownership-fixture",
        type: "module",
        exports: { "./plugin": `./${combined}` },
        imports: {
          "#mapped-plugin": {
            require: "@fixture/installed/plugin",
            import: `./${combined}`
          }
        }
      }),
      "tsconfig.json": JSON.stringify({
        compilerOptions: { paths: { "typed-plugin": [`./${combined}`] } }
      }),
      [combined]: `export default ${rules};`,
      [space]: `export default ${rules};`,
      [jsonChoice]: `module.exports = ${rules};`,
      [nodeChoice]: `module.exports = ${rules};`,
      "plugins/by-index/index.js": `export default ${rules};`,
      "plugins/by-main/package.json": '{"main":"rules.cjs"}',
      "plugins/by-main/rules.cjs": `module.exports = ${rules};`,
      "node_modules/@fixture/installed/package.json":
        '{"exports":{".":"./plugin.cjs","./plugin":"./plugin.cjs"}}',
      "node_modules/@fixture/installed/plugin.cjs":
        "throw new Error('The gate must not load a plugin inside node_modules.');"
    });
    writeFixtureFiles(fixture, { "outside.cjs": `module.exports = ${rules};` });
    for (const [link, target] of [
      ["plugins/combined.json", "./json-choice.cjs"],
      ["plugins/combined.node", "./native-choice.cjs"],
      ["plugins/fallback.json", "./json-choice.cjs"],
      ["plugins/fallback.node", "./native-choice.cjs"],
      ["plugins/last.node", "./native-choice.cjs"],
      ["node_modules/linked.cjs", "../plugins/combined.js"]
    ]) {
      symlinkSync(target, path.join(cwd, link));
    }
    const fileUrl = pathToFileURL(path.join(cwd, space));
    const resolved = [
      [`./${combined}`, combined],
      [path.join(cwd, combined), combined],
      ["./plugins/combined", combined],
      ["./plugins/fallback", jsonChoice],
      ["./plugins/last", nodeChoice],
      ["./plugins/by-index", "plugins/by-index/index.js"],
      ["./plugins/by-main", "plugins/by-main/rules.cjs"],
      ["#mapped-plugin", combined],
      ["workgraph-ownership-fixture/plugin", combined],
      [fileUrl.href, space],
      [fileUrl.href.replace("file:///", "file://localhost/"), space],
      ["./node_modules/linked.cjs", combined],
      ["@fixture/installed", null],
      ["@fixture/installed/plugin", null],
      ["./node_modules/@fixture/installed/plugin.cjs", null]
    ] as const;
    writeFixtureFiles(cwd, {
      "oxlint.config.ts": `export default ${JSON.stringify({ jsPlugins: resolved.map(([specifier]) => specifier) })};`
    });
    assertCommand(
      await runNode([script], { cwd }),
      "",
      resolved
        .map(([, file]) =>
          file === null
            ? ""
            : `${file}: jsPlugins must provide one rule per local file (found 2).\n`
        )
        .join("")
    );
    const unresolved = [
      "./plugins/absent",
      "absent-plugin",
      "typed-plugin",
      `~/${combined}`,
      "node:path",
      "data:text/javascript,export default {}",
      "http://example.invalid/plugin.js",
      "https://example.invalid/plugin.js",
      `${fileUrl.href}?query=1`,
      `${fileUrl.href}#hash`,
      "../outside.cjs"
    ];
    writeFixtureFiles(cwd, {
      "oxlint.config.ts": `export default ${JSON.stringify({ jsPlugins: unresolved })};`
    });
    assertCommand(
      await runNode([script], { cwd }),
      "",
      unresolved
        .map(
          (specifier) =>
            `${JSON.stringify(specifier)}: jsPlugins could not resolve a repository file or an installed module. Use an exact file path inside the checkout.\n`
        )
        .join("")
    );
  });
});
