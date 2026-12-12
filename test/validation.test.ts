import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import path from "node:path";
import { suite, test } from "node:test";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";

import {
  assertCommand,
  copyRepositoryFiles,
  createGitFixture,
  fixtureDirectory,
  runNode
} from "./fixtures/cli.ts";
import { validatePluginVersions } from "./validation/plugin-version.ts";

const issueFields = {
  Problem: "Describe the defect and its effect.",
  Evidence: "Provide concrete evidence.",
  Scope: "Identify the affected scope.",
  Acceptance: "State the observable acceptance criteria.",
  "Ownership And Next Action": "Name the owner and next action."
};
const validIssueForm = `name: Bug report\ndescription: Report a reproducible defect.\nbody:\n${Object.entries(
  issueFields
)
  .map(
    ([label, description]) =>
      `  - type: textarea\n    id: ${label.toLowerCase().replaceAll(" ", "_")}\n    attributes:\n      label: ${label}\n      description: ${description}\n    validations:\n      required: true\n`
  )
  .join("")}`;

const copyValidation = (t: TestContext, script: string) => {
  const root = fixtureDirectory(t, "workgraph-validation-");
  copyRepositoryFiles(root, [script]);
  symlinkSync(
    fileURLToPath(new URL("../node_modules", import.meta.url)),
    path.join(root, "node_modules")
  );
  return root;
};

const runValidation = async (root: string, filename: string) =>
  await runNode([path.join(root, "test/validation", filename)]);

await test("workflow input defaults require registered remote actions and reject repeated literals", async (t) => {
  const root = copyValidation(t, "test/validation/check-workflow-inputs.ts");
  const workflow = ".github/workflows/check.yaml";
  mkdirSync(path.dirname(path.join(root, workflow)), { recursive: true });
  copyRepositoryFiles(root, [".github/action-inputs.json"]);
  const pnpmSetup = "pnpm/setup@v3";
  const checkout = "actions/checkout@v7";
  const java = "actions/setup-java@v6";
  const javaInputs = 'distribution: temurin, java-version: "21"';
  const expression = `\${{ true }}`;
  const accepted = [
    [
      pnpmSetup,
      `\n          install: false\n          save-cache: ${expression}\n          dest: ./custom-pnpm\n          cache-dependency-path: pnpm-lock.yaml\n          unrecorded-input: false`
    ],
    [
      pnpmSetup,
      `install: false, save-cache: "${expression}", dest: ./custom-pnpm, cache-dependency-path: pnpm-lock.yaml, unrecorded-input: false`
    ],
    ["./.github/actions/example", "cache: false"],
    ["docker://image:latest", "cache: false"],
    [
      checkout,
      '\n          fetch-depth: 2\n          sparse-checkout: "null"\n          github-server-url: https://github.com\n          path: ""'
    ],
    [
      checkout,
      'fetch-depth: 2, sparse-checkout: "null", github-server-url: https://github.com, path: ""'
    ],
    [checkout, 'fetch-depth: "1.0000000000000002"'],
    ["gradle/actions/setup-gradle@v6", "artifact-retention-days: 90"],
    [java, `${javaInputs}, gpg-private-key: nondefault`]
  ];
  const rejected = [
    [pnpmSetup, "CACHE: false, dest: ~/setup-pnpm", ["CACHE", "dest"]],
    [pnpmSetup, "cache: false", ["cache"]],
    [checkout, "FETCH-DEPTH: 1", ["FETCH-DEPTH"]],
    [
      checkout,
      'fetch-depth: 1.0000000000000002, sparse-checkout: , filter: ""',
      ["fetch-depth", "sparse-checkout", "filter"]
    ],
    ...["", "null", '""'].map(
      (value) =>
        [
          java,
          `${javaInputs}, gpg-private-key: ${value}`,
          ["gpg-private-key"]
        ] as const
    )
  ] as const;
  const checkInputs = async (failures: typeof rejected | readonly []) => {
    const steps = [...accepted, ...failures].map(
      ([action, inputs]) =>
        `      - uses: ${action}\n        with:${inputs.startsWith("\n") ? inputs : ` {${inputs}}`}\n`
    );
    writeFileSync(
      path.join(root, workflow),
      `name: Check inputs\non: push\njobs:\n  check:\n    runs-on: ubuntu-latest\n    steps:\n${steps.join("")}`
    );
    assertCommand(
      await runValidation(root, "check-workflow-inputs.ts"),
      "",
      failures
        .flatMap(([action, , inputs], index) =>
          inputs.map(
            (input) =>
              `${workflow}: job check, step ${accepted.length + index + 1} [R35] Omit input "${input}" equal to the documented default for ${action}.\n`
          )
        )
        .join("")
    );
  };
  await checkInputs([]);
  await checkInputs(rejected);
  writeFileSync(
    path.join(root, workflow),
    "name: Missing action snapshot\non: push\njobs:\n  check:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: pnpm/setup@v2\n"
  );
  assertCommand(
    await runValidation(root, "check-workflow-inputs.ts"),
    "",
    `${workflow}: job check, step 1 [R35] Record the action inputs for pnpm/setup@v2.\n`
  );
});

const issueFormScript = "test/validation/issue-forms.ts";
const issueTemplates = ".github/ISSUE_TEMPLATE";
const pluginPackageSuccess =
  "Validated four native manifests, release versions, bundled paths, and three marketplace catalogs.\n";

const markdown = (name: string, attributes: string, guidance = false) =>
  `${validIssueForm.replace("Bug report", name)}  - type: markdown\n${guidance ? "    id: guidance\n" : ""}    attributes:\n${attributes}`;

await test("issue form CLI discovers YAML forms and reports exact schema and duplicate-name diagnostics", async (t) => {
  const root = copyValidation(t, issueFormScript);
  const directory = path.join(root, issueTemplates);
  mkdirSync(directory, { recursive: true });
  writeFileSync(path.join(directory, "a.yaml"), validIssueForm);
  writeFileSync(
    path.join(directory, "b.yml"),
    markdown("Valid markdown", "      value: '## Before you begin'\n")
  );
  assertCommand(
    await runValidation(root, "issue-forms.ts"),
    "Validated 2 GitHub issue forms.\n"
  );
  const fieldType =
    "body[1] type must be one of checkboxes, dropdown, input, markdown, textarea, upload.";
  const markdownValue = ": body[6] must have a string attributes.value.";
  const schemaCases = [
    [
      "d-top-level.yaml",
      "name: bug\ndescription: ''\nbody: []\n",
      [
        ": top-level description must be a non-empty string.",
        ": top-level name must contain more than 3 characters.",
        ": top-level body must be a non-empty array."
      ]
    ],
    [
      "e-field-id.yaml",
      validIssueForm
        .replace("Bug report", "Field IDs")
        .replace("id: problem", "id: problem!")
        .replace("    id: evidence\n", "")
        .replace("      label: Evidence\n", "      label: ''\n"),
      [
        ": body[1] id may contain only letters, numbers, hyphens, and underscores.",
        ": body[2] must have a non-empty string id.",
        ": body[2] must have a non-empty string label."
      ]
    ],
    [
      "f-field-duplicate.yaml",
      validIssueForm
        .replace("Bug report", "Duplicate fields")
        .replace("id: evidence", "id: problem")
        .replace("label: Evidence", "label: Problem"),
      [
        ": body[2] repeats field id problem.",
        ": body[2] repeats field label Problem."
      ]
    ]
  ] as const;
  const invalidInputs = [
    ["c-broken.yml", "name: [\n", [":2: issue form must contain valid YAML."]],
    ...["", "type: text\n    ", "type: 7\n    "].map(
      (type, index) =>
        [
          `g-${index}-invalid.yaml`,
          validIssueForm
            .replace("Bug report", `Bug report ${index}`)
            .replace("type: textarea\n    ", type),
          [`: ${fieldType}`]
        ] as const
    )
  ] as const;
  const invalidMarkdown = [
    [
      "h-missing.yaml",
      markdown("Missing value", "      label: Guidance\n", true),
      [markdownValue]
    ],
    [
      "i-number.yaml",
      markdown(
        "Numeric value",
        "      label: Guidance\n      value: 42\n",
        true
      ),
      [markdownValue]
    ]
  ] as const;
  const duplicate = "j-duplicate.yaml";
  writeFileSync(
    path.join(directory, duplicate),
    validIssueForm.replace("Bug report", "BUG REPORT")
  );
  const invalid = [
    invalidInputs[0],
    ...schemaCases,
    ...invalidInputs.slice(1),
    ...invalidMarkdown
  ];
  for (const [filename, content] of invalid) {
    writeFileSync(path.join(directory, filename), content);
  }
  assertCommand(
    await runValidation(root, "issue-forms.ts"),
    "",
    [
      ...invalid.flatMap(([filename, , diagnostics]) =>
        diagnostics.map(
          (diagnostic) => `${issueTemplates}/${filename}${diagnostic}`
        )
      ),
      `${issueTemplates}/${duplicate}: top-level name must be unique across issue forms.\n`
    ].join("\n")
  );
});

const copyPluginPackage = (
  t: TestContext,
  root = fixtureDirectory(t, "workgraph-validation-")
): string => {
  copyRepositoryFiles(root, [
    ".codex-plugin/plugin.json",
    ".claude-plugin/plugin.json",
    ".cursor-plugin/plugin.json",
    ".plugin/plugin.json",
    ".claude-plugin/marketplace.json",
    ".agents/plugins/marketplace.json",
    ".cursor-plugin/marketplace.json",
    "package.json",
    "skills/delivery/SKILL.md",
    "skills/delivery/references/handoff.md",
    "skills/delivery/scripts/check-handoff.ts",
    "skills/delivery/assets/handoff.json",
    "skills/main-agent-contract/SKILL.md",
    "skills/main-agent-contract/references/claude-code.md",
    "skills/main-agent-contract/references/codex.md",
    "test/validation/plugin-version.ts",
    "release/plugin-release.ts"
  ]);
  return root;
};

await test("release sync updates only plugin versions and rejects invalid dates", async (t) => {
  const fixture = createGitFixture(t, "workgraph-release-");
  const root = copyPluginPackage(t, fixture.cwd);
  execFileSync("git", ["add", "."], fixture);
  const base = execFileSync("git", ["write-tree"], fixture).trim();
  const checkRelease = async () =>
    await runNode([path.join(root, "test/validation/plugin-version.ts"), base]);
  writeFileSync(path.join(root, "README.md"), "# Documentation only\n");
  execFileSync("git", ["add", "README.md"], fixture);
  assertCommand(await checkRelease(), pluginPackageSuccess);
  writeFileSync(
    path.join(root, "skills/main-agent-contract/SKILL.md"),
    "# Changed skill\n"
  );
  assertCommand(
    await checkRelease(),
    "",
    "Plugin version validation failed: Plugin source changes require a newer release version than the base.\n"
  );
  const command = "release/sync-plugin-version.ts";
  copyRepositoryFiles(root, [command]);
  const files = [
    ".codex-plugin/plugin.json",
    ".claude-plugin/plugin.json",
    ".cursor-plugin/plugin.json",
    ".plugin/plugin.json",
    ".claude-plugin/marketplace.json",
    ".agents/plugins/marketplace.json",
    ".cursor-plugin/marketplace.json",
    "package.json"
  ].map((file) => path.join(root, file));
  const initial = files.map((file) => readFileSync(file, "utf-8"));
  assertCommand(
    await runNode([path.join(root, command), "2026.02.30-1"]),
    "",
    "Workgraph plugin version must contain a valid date.\n"
  );
  assert.deepEqual(
    files.map((file) => readFileSync(file, "utf-8")),
    initial
  );
  const version = "2096.12.10-2";
  assertCommand(
    await runNode([path.join(root, command), version]),
    "Synchronized 7 Workgraph versions.\n"
  );
  assert.deepEqual(
    files.map((file) => readFileSync(file, "utf-8")),
    initial.map((text) =>
      text.replace(
        /(?<prefix>"version": ")[\d.]+-\d+"/u,
        `$<prefix>${version}"`
      )
    )
  );
  assertCommand(await checkRelease(), pluginPackageSuccess);
});

const validateAcrossHosts = (version: unknown, claude = version) => {
  validatePluginVersions(version, claude, version, version);
};

await test("release versions enforce padded calendar dates and unpadded daily sequences", () => {
  for (const version of [
    "2026.11.27-1",
    "2026.11.27-12",
    "2024.02.29-99",
    "2000.02.29-1",
    "2026.12.31-99",
    "2026.12.31-100",
    "2027.01.01-1"
  ]) {
    assert.doesNotThrow(() => {
      validateAcrossHosts(version);
    });
  }
  for (const { versions, message } of [
    {
      versions: [
        "2026.11.27.01",
        "2026.11.27",
        "2026.11.27-01",
        "2026.11.27-1.2",
        "2026.1030-5",
        "2026.1.01-1",
        "2026.01.1-1",
        "2026.10.30-0",
        "2026.10.30-001",
        "2026.10.30-010",
        "2026.10.30-6-preview",
        "2026.10.30-6+build",
        "2026.10.30-6\n",
        2026,
        null
      ],
      message:
        "Codex plugin version must use yyyy.MM.dd-seq with a positive, unpadded daily sequence."
    },
    {
      versions: [
        "2026.02.29-1",
        "2100.02.29-1",
        "2026.04.31-1",
        "2026.13.01-1",
        "2026.00.01-1",
        "2026.12.32-1",
        "2026.01.00-1"
      ],
      message: "Codex plugin version must contain a valid date."
    }
  ]) {
    for (const version of versions) {
      assert.throws(
        () => {
          validateAcrossHosts(version);
        },
        { message }
      );
    }
  }
  const valid = "2026.10.30-6";
  assert.throws(
    () => {
      validateAcrossHosts(valid, "2026.10.30-7");
    },
    { message: "Native plugin versions must match across all hosts." }
  );
  assert.throws(
    () => {
      validateAcrossHosts(valid, "2026.1030-5");
    },
    {
      message:
        "Claude plugin version must use yyyy.MM.dd-seq with a positive, unpadded daily sequence."
    }
  );
});

const codex = ".codex-plugin/plugin.json";
const claude = ".claude-plugin/plugin.json";
const cursor = ".cursor-plugin/plugin.json";
const claudeCatalog = ".claude-plugin/marketplace.json";
const cursorCatalog = ".cursor-plugin/marketplace.json";
const openaiCatalog = ".agents/plugins/marketplace.json";
const openaiGit = { repo: "ririnto/workgraph", source: "github" };
const openaiLocal = { path: "./", source: "local" };
const required = { authentication: "ON_INSTALL", installation: "REQUIRED" };
const plugin = { name: "workgraph", source: "./" };
const shape = "must use a ./-prefixed package path without traversal.";
const fixtureOwner = "FixtureAuthor7";
const withManifest = (
  file: string,
  host: string,
  cases: [Record<string, unknown>, string][]
): [string, Record<string, unknown>, string][] =>
  cases.map(([patch, detail]) => [file, patch, `${host} ${detail}`]);

const packageCases: [string, Record<string, unknown>, string, string?][] = [
  [codex, {}, ""],
  ...withManifest(codex, "Codex", [
    [
      { $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json" },
      "native manifest must omit the schema field."
    ],
    [
      { extensions: { "com.openai": { hooks: "./hooks.json" } } },
      "manifest must contain only supported native fields."
    ],
    [{ name: "work--graph" }, "manifest must contain a valid plugin name."],
    [
      { author: "fixture-author" },
      "author must contain valid author metadata."
    ],
    [{ skills: "./package.json" }, "skills must resolve to a directory."],
    [{ skills: "./release" }, "skills must select the shared skills directory."]
  ]),
  [
    codex,
    { author: fixtureOwner },
    "Codex author must contain valid author metadata.",
    fixtureOwner
  ],
  [
    claude,
    { name: "different-plugin" },
    "Codex and Claude name metadata must match."
  ],
  [claude, { skills: "../skills" }, `Claude skills ${shape}`],
  [
    cursor,
    { version: "2026.10.31-1" },
    "Native plugin versions must match across all hosts."
  ],
  ...(
    [
      [codex, "Codex"],
      [claude, "Claude"],
      [cursor, "Cursor"],
      [".plugin/plugin.json", "Copilot"]
    ] as const
  ).map(([file, host]): [string, Record<string, unknown>, string] => [
    file,
    { hooks: "./hooks.json" },
    `${host} manifest must contain only supported native fields.`
  ]),
  [
    claudeCatalog,
    { plugins: [{ ...plugin, hooks: { SessionStart: [] } }] },
    "Claude marketplace must not register plugin hooks."
  ],
  ...(
    [
      [claudeCatalog, "Claude", { version: "1.0.0" }],
      [openaiCatalog, "OpenAI", { metadata: { version: "1.0.0" } }]
    ] as const
  ).map(([file, host, patch]): [string, Record<string, unknown>, string] => [
    file,
    patch,
    `${host} marketplace manifest must omit the version field.`
  ]),
  ...(
    [
      [claudeCatalog, "Claude", { ...plugin, version: "2026.11.27-1" }],
      [cursorCatalog, "Cursor", plugin]
    ] as const
  ).map(([file, host, entry]): [string, Record<string, unknown>, string] => [
    file,
    { plugins: [entry] },
    `${host} marketplace plugin version must match the native manifest version.`
  ]),
  ...withManifest(openaiCatalog, "OpenAI marketplace", [
    [
      { plugins: [{ name: plugin.name, source: openaiGit }] },
      "must use a local plugin source."
    ],
    [
      {
        plugins: [{ name: plugin.name, policy: required, source: openaiLocal }]
      },
      "must preserve user-controlled installation policy."
    ]
  ]),
  ...withManifest(cursorCatalog, "Cursor marketplace", [
    [
      { plugins: [{ ...plugin, source: "./skills" }] },
      "source must select the canonical plugin root."
    ],
    [
      { plugins: [plugin, plugin] },
      "must list Workgraph once under the matching marketplace name."
    ]
  ]),
  ...withManifest("package.json", "Private package", [
    [{ name: "different-plugin" }, "name must match the native plugin."],
    [{ version: "1.0.0" }, "manifest must omit the version field."]
  ])
];

await suite(
  "plugin command validates canonical identity, catalogs, and release metadata",
  { concurrency: 3 },
  async () => {
    await Promise.all(
      packageCases.map(async ([filename, patch, diagnostic, catalogOwner]) => {
        await test(
          catalogOwner === undefined
            ? diagnostic || "valid relocated package"
            : `${diagnostic} (matching catalog owners)`,
          async (subtest) => {
            const root = copyPluginPackage(subtest);
            const changes: [string, Record<string, unknown>][] = [
              [filename, patch]
            ];
            if (catalogOwner !== undefined) {
              const owner = { name: catalogOwner };
              changes.push(
                [claudeCatalog, { owner }],
                [cursorCatalog, { owner }]
              );
            }
            for (const [file, fields] of changes) {
              const target = path.join(root, file);
              const manifest: unknown = JSON.parse(
                readFileSync(target, "utf-8")
              );
              assert.ok(
                manifest !== null &&
                  typeof manifest === "object" &&
                  !Array.isArray(manifest)
              );
              writeFileSync(target, JSON.stringify({ ...manifest, ...fields }));
            }
            assertCommand(
              await runNode([
                path.join(root, "test/validation/plugin-version.ts")
              ]),
              diagnostic ? "" : pluginPackageSuccess,
              diagnostic
                ? `Plugin version validation failed: ${diagnostic}\n`
                : ""
            );
          }
        );
      })
    );
  }
);

await test(
  "plugin command rejects shadowing manifests and conventional hook discovery",
  { concurrency: 2 },
  async (t) => {
    await Promise.all(
      [
        "plugin.json",
        "hooks.json",
        "hooks/hooks.json",
        ".cursor/hooks.json"
      ].map(async (filename) => {
        await t.test(filename, async (subtest) => {
          const root = copyPluginPackage(subtest);
          const file = path.join(root, filename);
          mkdirSync(path.dirname(file), { recursive: true });
          writeFileSync(file, "{}");
          assertCommand(
            await runValidation(root, "plugin-version.ts"),
            "",
            `Plugin version validation failed: Remove ${filename}; Workgraph ships native skills only.\n`
          );
        });
      })
    );
  }
);

await test("plugin command validates Main and generic bundled skills", async (t) => {
  const root = copyPluginPackage(t);
  const extraSkill = path.join(root, "skills/example/SKILL.md");
  mkdirSync(path.dirname(extraSkill), { recursive: true });
  writeFileSync(extraSkill, "# Example\n");
  assertCommand(
    await runValidation(root, "plugin-version.ts"),
    pluginPackageSuccess
  );
  const reference = "./skills/main-agent-contract/references/codex.md";
  writeFileSync(path.join(root, reference), " \n");
  assertCommand(
    await runValidation(root, "plugin-version.ts"),
    "",
    `Plugin version validation failed: ${reference} must contain host guidance.\n`
  );
  rmSync(path.join(root, "skills/main-agent-contract/SKILL.md"));
  assertCommand(
    await runValidation(root, "plugin-version.ts"),
    "",
    "Plugin version validation failed: Missing Main skill: main-agent-contract.\n"
  );
});

await suite(
  "plugin command rejects escaping package symlinks",
  { concurrency: 2 },
  async () => {
    await Promise.all(
      [
        "./skills/main-agent-contract/references/claude-code.md",
        "./skills/delivery/scripts/check-handoff.ts"
      ].map(async (reference) => {
        await test(reference, async (t) => {
          const root = copyPluginPackage(t);
          const outside = fixtureDirectory(t, "workgraph-outside-");
          const target = path.join(outside, "reference.md");
          writeFileSync(target, "Outside\n");
          rmSync(path.join(root, reference));
          symlinkSync(target, path.join(root, reference));
          assertCommand(
            await runValidation(root, "plugin-version.ts"),
            "",
            `Plugin version validation failed: ${reference} must resolve inside the plugin root.\n`
          );
        });
      })
    );
  }
);

await test(
  "validation entrypoints execute from unrelated directories through real and symlinked paths",
  { concurrency: 2 },
  async (t) => {
    const root = fixtureDirectory(t, "workgraph-entrypoints-");
    await Promise.all(
      [
        ["issue-forms.ts", "Validated 2 GitHub issue forms.\n"],
        ["plugin-version.ts", pluginPackageSuccess]
      ].flatMap(([filename, expected]) => {
        const source = fileURLToPath(
          new URL(`../test/validation/${filename}`, import.meta.url)
        );
        const alias = path.join(root, filename);
        symlinkSync(source, alias, "file");
        return [source, alias].map(async (entrypoint) => {
          await t.test(
            entrypoint === source ? filename : `linked ${filename}`,
            async () => {
              assertCommand(
                await runNode([entrypoint], { cwd: root }),
                expected
              );
            }
          );
        });
      })
    );
  }
);
