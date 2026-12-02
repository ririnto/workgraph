import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import type { SpawnSyncReturns } from "node:child_process";
import { once } from "node:events";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { text } from "node:stream/consumers";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";

import { validateIssueFormContent } from "../scripts/issue-forms.ts";
import { validatePluginVersions } from "../scripts/plugin-version.ts";

const repositoryRoot = new URL("../", import.meta.url);
const fields = {
  Problem: "Describe the defect and its effect.",
  Evidence: "Provide concrete evidence.",
  Scope: "Identify the affected scope.",
  Acceptance: "State the observable acceptance criteria.",
  "Ownership And Next Action": "Name the owner and next action."
};
const validIssueForm = `name: Bug report\ndescription: Report a reproducible defect.\nbody:\n${Object.entries(
  fields
)
  .map(
    ([label, description]) =>
      `  - type: textarea\n    id: ${label.toLowerCase().replaceAll(" ", "_")}\n    attributes:\n      label: ${label}\n      description: ${description}\n    validations:\n      required: true\n`
  )
  .join("")}`;

const validationRoot = (t: TestContext) => {
  const root = mkdtempSync(path.join(tmpdir(), "workgraph-validation-"));
  t.after(() => {
    rmSync(root, { force: true, recursive: true });
  });
  return root;
};
const copyValidation = (t: TestContext, script: string): string => {
  const root = validationRoot(t);
  mkdirSync(path.join(root, "scripts"));
  cpSync(new URL(script, repositoryRoot), path.join(root, script));
  symlinkSync(
    fileURLToPath(new URL("../node_modules", import.meta.url)),
    path.join(root, "node_modules")
  );
  return root;
};

const runValidation = (
  root: string,
  filename: string
): SpawnSyncReturns<string> =>
  spawnSync(process.execPath, [path.join(root, "scripts", filename)], {
    cwd: tmpdir(),
    encoding: "utf-8",
    timeout: 5000
  });

const workflowDiagnosticCounts = (output: string): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const { groups } of output.matchAll(
    /\[R35\][^"\n]*"(?<input>[\w-]+)"/gu
  )) {
    const input = groups?.input ?? "";
    counts.set(input, (counts.get(input) ?? 0) + 1);
  }
  return counts;
};

const githubExpressionStart = "${{";

await test("workflow input defaults report equal literals only for approved action references", (t) => {
  const root = copyValidation(t, "scripts/check-workflow-inputs.ts");
  const directory = path.join(root, ".github/workflows");
  mkdirSync(directory, { recursive: true });
  mkdirSync(path.join(root, ".git"));
  for (const file of [
    "package.json",
    "pnpm-workspace.yaml",
    "pnpm-lock.yaml",
    "go.mod",
    "go.sum",
    ".github/action-inputs.json"
  ]) {
    cpSync(new URL(file, repositoryRoot), path.join(root, file));
  }
  const filename = path.join(directory, "check.yml");
  const fixture = `name: Check inputs
on: push
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: pnpm/setup@v3
        with:
          install: false
          save-cache: ${githubExpressionStart} true }}
          dest: ./custom-pnpm
          cache-dependency-path: pnpm-lock.yaml
          unrecorded-input: false
      - uses: pnpm/setup@v2
        with: {cache: false}
      - uses: other/setup@v3
        with: {cache: false}
      - uses: actions/checkout@v7
        with:
          fetch-depth: 2
          sparse-checkout: "null"
          github-server-url: https://github.com
          path: ""
      - uses: actions/checkout@v7
        with: {fetch-depth: "1.0000000000000002"}
      - uses: gradle/actions/setup-gradle@v6
        with: {artifact-retention-days: 90}
      - uses: actions/setup-java@v6
        with: {distribution: temurin, java-version: "21", gpg-private-key: nondefault}
`;
  const runWorkflowCheck = () =>
    spawnSync("pnpm", ["check:workflows"], {
      cwd: root,
      encoding: "utf-8",
      timeout: 30_000
    });
  writeFileSync(filename, fixture);
  const accepted = runWorkflowCheck();
  assert.ifError(accepted.error);
  assert.equal(accepted.status, 0, accepted.stderr);
  assert.equal(
    workflowDiagnosticCounts(accepted.stdout + accepted.stderr).size,
    0
  );
  writeFileSync(
    filename,
    `${fixture}      - uses: pnpm/setup@v3
        with: {CACHE: false, dest: ~/setup-pnpm}
      - uses: pnpm/setup@v3
        with: {cache: false}
      - uses: actions/checkout@v7
        with: {FETCH-DEPTH: 1}
      - uses: actions/checkout@v7
        with: {fetch-depth: 1.0000000000000002, sparse-checkout: , filter: ""}
      - uses: actions/setup-java@v6
        with: {distribution: temurin, java-version: "21", gpg-private-key: }
      - uses: actions/setup-java@v6
        with: {distribution: temurin, java-version: "21", gpg-private-key: null}
      - uses: actions/setup-java@v6
        with: {distribution: temurin, java-version: "21", gpg-private-key: ""}
`
  );
  const rejected = runWorkflowCheck();
  assert.ifError(rejected.error);
  assert.equal(rejected.status, 1, rejected.stderr);
  assert.deepEqual(
    workflowDiagnosticCounts(rejected.stdout + rejected.stderr),
    new Map([
      ["CACHE", 1],
      ["FETCH-DEPTH", 1],
      ["cache", 1],
      ["dest", 1],
      ["fetch-depth", 1],
      ["filter", 1],
      ["gpg-private-key", 3],
      ["sparse-checkout", 1]
    ])
  );
});

await test("issue form validation reports malformed input and field violations", () => {
  const cases: [string, string[]][] = [
    [validIssueForm, []],
    ["name: [\n", ["bug_report.yaml:2: issue form must contain valid YAML."]],
    [
      "name: bug\ndescription: ''\nbody: []\n",
      [
        "bug_report.yaml: top-level description must be a non-empty string.",
        "bug_report.yaml: top-level name must contain more than 3 characters.",
        "bug_report.yaml: top-level body must be a non-empty array."
      ]
    ],
    [
      validIssueForm
        .replace("id: problem", "id: problem!")
        .replace("    id: evidence\n", "")
        .replace("      label: Evidence\n", "      label: ''\n"),
      [
        "bug_report.yaml: body[1] id may contain only letters, numbers, hyphens, and underscores.",
        "bug_report.yaml: body[2] must have a non-empty string id.",
        "bug_report.yaml: body[2] must have a non-empty string label."
      ]
    ],
    [
      validIssueForm
        .replace("id: evidence", "id: problem")
        .replace("label: Evidence", "label: Problem"),
      [
        "bug_report.yaml: body[2] repeats field id problem.",
        "bug_report.yaml: body[2] repeats field label Problem."
      ]
    ]
  ];
  for (const [content, diagnostics] of cases) {
    assert.deepEqual(
      validateIssueFormContent(content, "bug_report.yaml"),
      diagnostics
    );
  }
});

const issueTemplates = ".github/ISSUE_TEMPLATE";
const pluginPackageSuccess =
  "Validated four native manifests, release versions, bundled paths, and three marketplace catalogs.\n";

const assertValidationCommand = (
  result: Pick<
    SpawnSyncReturns<string>,
    "error" | "status" | "stdout" | "stderr"
  >,
  stdout: string,
  stderr = ""
) => {
  assert.ifError(result.error);
  assert.equal(result.status, stderr ? 1 : 0, result.stderr);
  assert.equal(result.stdout, stdout);
  assert.equal(result.stderr, stderr);
};

const issueFormCommand = (
  t: TestContext,
  forms: [string, string, string][]
) => {
  const root = copyValidation(t, "scripts/issue-forms.ts");
  const directory = path.join(root, issueTemplates);
  mkdirSync(directory, { recursive: true });
  for (const [filename, content] of forms) {
    writeFileSync(path.join(directory, filename), content);
  }
  const diagnostics = forms
    .flatMap(([filename, , diagnostic]) =>
      diagnostic ? [`${issueTemplates}/${filename}:${diagnostic}\n`] : []
    )
    .join("");
  assertValidationCommand(
    runValidation(root, "issue-forms.ts"),
    diagnostics ? "" : `Validated ${forms.length} GitHub issue forms.\n`,
    diagnostics
  );
};

await test("issue form command reports invalid input and duplicate names from discovered files", (t) => {
  const fieldType =
    " body[1] type must be one of checkboxes, dropdown, input, markdown, textarea, upload.";
  issueFormCommand(t, [["bug_report.yaml", validIssueForm, ""]]);
  issueFormCommand(t, [
    ["0-broken.yml", "name: [\n", "2: issue form must contain valid YAML."],
    ...["", "type: text\n    ", "type: 7\n    "].map(
      (type, index): [string, string, string] => [
        `${index + 1}-invalid.yaml`,
        validIssueForm
          .replace("Bug report", `Bug report ${index}`)
          .replace("type: textarea\n    ", type),
        fieldType
      ]
    )
  ]);
  issueFormCommand(t, [
    ["bug_report.yaml", validIssueForm, ""],
    [
      "duplicate.yaml",
      validIssueForm.replace("name: Bug report", "name: BUG REPORT"),
      " top-level name must be unique across issue forms."
    ]
  ]);
});

const markdown = (name: string, attributes: string, id = "") =>
  `${validIssueForm.replace("Bug report", name)}  - type: markdown\n${id}    attributes:\n${attributes}`;

await test("issue form command requires string Markdown text alongside textarea fields", (t) => {
  const diagnostic = " body[6] must have a string attributes.value.";
  issueFormCommand(t, [
    [
      "valid.yaml",
      markdown("Valid markdown", "      value: '## Before you begin'\n"),
      ""
    ]
  ]);
  issueFormCommand(t, [
    [
      "missing.yaml",
      markdown(
        "Missing value",
        "      label: Guidance\n",
        "    id: guidance\n"
      ),
      diagnostic
    ],
    [
      "number.yaml",
      markdown(
        "Numeric value",
        "      label: Guidance\n      value: 42\n",
        "    id: guidance\n"
      ),
      diagnostic
    ]
  ]);
});

const copyPluginPackage = (t: TestContext): string => {
  const root = validationRoot(t);
  for (const filename of [
    ".codex-plugin/plugin.json",
    ".claude-plugin/plugin.json",
    ".cursor-plugin/plugin.json",
    ".plugin/plugin.json",
    ".claude-plugin/marketplace.json",
    ".agents/plugins/marketplace.json",
    ".cursor-plugin/marketplace.json",
    "package.json",
    "hooks/codex-hooks.json",
    "hooks/claude-hooks.json",
    "hooks/skills-only.json",
    "scripts/plugin-version.ts"
  ]) {
    const destination = path.join(root, filename);
    mkdirSync(path.dirname(destination), { recursive: true });
    cpSync(new URL(filename, repositoryRoot), destination);
  }
  mkdirSync(path.join(root, "skills/example"), { recursive: true });
  writeFileSync(
    path.join(root, "skills/example/SKILL.md"),
    "---\nname: example\ndescription: Exercise shared skill discovery.\n---\n# Example\n"
  );
  return root;
};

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
const otherHooks = "./hooks/claude-hooks.json";
const openaiGit = { repo: "ririnto/workgraph", source: "github" };
const openaiLocal = { path: "./", source: "local" };
const required = { authentication: "ON_INSTALL", installation: "REQUIRED" };
const plugin = { name: "workgraph", source: "./" };
const conventional = "node hooks/inject-context.ts";
const shape = "must use a ./-prefixed package path without traversal.";
const withManifest = (
  file: string,
  host: string,
  cases: [Record<string, unknown>, string][]
): [string, Record<string, unknown>, string][] =>
  cases.map(([patch, detail]) => [file, patch, `${host} ${detail}`]);

const packageCases: [string, Record<string, unknown>, string][] = [
  [codex, {}, ""],
  ...withManifest(codex, "Codex", [
    [
      { $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json" },
      "native manifest must omit the schema field."
    ],
    [
      { extensions: { "com.openai": { hooks: "./hooks/codex-hooks.json" } } },
      "manifest must contain only supported native fields."
    ],
    [{ name: "work--graph" }, "manifest must contain a valid plugin name."],
    [{ author: "ririnto" }, "author must contain valid author metadata."],
    [{ hooks: "../hooks.json" }, `hooks ${shape}`],
    [{ hooks: "./skills" }, "hooks must resolve to a file."],
    [{ hooks: otherHooks }, "hooks must select ./hooks/codex-hooks.json."],
    [{ skills: "./hooks" }, "skills must select the shared skills directory."]
  ]),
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
  [
    cursor,
    { hooks: otherHooks },
    "Cursor hooks must select ./hooks/skills-only.json."
  ],
  [
    "hooks/skills-only.json",
    { hooks: { sessionStart: [{ command: conventional }] } },
    "Skills-only hook configuration must contain no handlers."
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

const runPackageCase = async (
  t: TestContext,
  [filename, patch, diagnostic]: (typeof packageCases)[number]
) => {
  const root = copyPluginPackage(t);
  const manifestPath = path.join(root, filename);
  const manifest: unknown = JSON.parse(readFileSync(manifestPath, "utf-8"));
  assert.ok(
    manifest !== null &&
      typeof manifest === "object" &&
      !Array.isArray(manifest)
  );
  writeFileSync(manifestPath, JSON.stringify({ ...manifest, ...patch }));
  const child = spawn(
    process.execPath,
    [path.join(root, "scripts/plugin-version.ts")],
    { cwd: tmpdir(), timeout: 5000 }
  );
  const [, stdout, stderr] = await Promise.all([
    once(child, "close"),
    text(child.stdout),
    text(child.stderr)
  ]);
  assertValidationCommand(
    { status: child.exitCode, stdout, stderr },
    diagnostic ? "" : pluginPackageSuccess,
    diagnostic ? `Plugin version validation failed: ${diagnostic}\n` : ""
  );
};

await test(
  "plugin command validates canonical identity, catalogs, and release metadata",
  { concurrency: 3 },
  async (t) => {
    await Promise.all(
      packageCases.map(async (entry) => {
        await t.test(entry[2] || "valid relocated package", async (subtest) => {
          await runPackageCase(subtest, entry);
        });
      })
    );
  }
);

await test("plugin command rejects shadowing manifests and conventional hook discovery", (t) => {
  const root = copyPluginPackage(t);
  const files: [string, Record<string, unknown>][] = [
    [
      "plugin.json",
      {
        $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
        extensions: { "com.openai": { hooks: "./hooks/codex-hooks.json" } },
        name: "workgraph"
      }
    ],
    ["hooks.json", { hooks: {} }],
    ["hooks/hooks.json", { hooks: {} }]
  ];
  for (const [filename, content] of files) {
    const file = path.join(root, filename);
    writeFileSync(file, JSON.stringify(content));
    assertValidationCommand(
      runValidation(root, "plugin-version.ts"),
      "",
      `Plugin version validation failed: Remove ${filename}; native manifests must select the host-specific hooks.\n`
    );
    rmSync(file);
  }
});

await test("plugin command rejects escaping package symlinks", (t) => {
  const root = copyPluginPackage(t);
  const outside = mkdtempSync(path.join(tmpdir(), "workgraph-outside-"));
  t.after(() => {
    rmSync(outside, { force: true, recursive: true });
  });
  const outsideHooks = path.join(outside, "hooks.json");
  writeFileSync(outsideHooks, "{}");
  const bundledHooks = path.join(root, "hooks/codex-hooks.json");
  rmSync(bundledHooks);
  symlinkSync(outsideHooks, bundledHooks);
  assertValidationCommand(
    runValidation(root, "plugin-version.ts"),
    "",
    "Plugin version validation failed: Codex hooks must resolve inside the plugin root.\n"
  );
});

await test("validation entrypoints execute from unrelated directories through real and symlinked paths", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "workgraph-entrypoints-"));
  t.after(() => {
    rmSync(root, { force: true, recursive: true });
  });
  for (const [filename, expected] of [
    ["issue-forms.ts", "Validated 2 GitHub issue forms.\n"],
    ["plugin-version.ts", pluginPackageSuccess]
  ]) {
    const source = fileURLToPath(
      new URL(`../scripts/${filename}`, import.meta.url)
    );
    const alias = path.join(root, filename);
    symlinkSync(source, alias, "file");
    for (const entrypoint of [source, alias]) {
      assertValidationCommand(
        spawnSync(process.execPath, [entrypoint], {
          cwd: root,
          encoding: "utf-8",
          timeout: 5000
        }),
        expected
      );
    }
  }
});
