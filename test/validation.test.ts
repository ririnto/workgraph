import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import type { SpawnSyncReturns } from "node:child_process";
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
import { test } from "node:test";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";

import { validateIssueFormContent } from "../scripts/issue-forms.ts";
import { validatePluginVersions } from "../scripts/plugin-version.ts";

const repositoryRoot = new URL("../", import.meta.url);
const validIssueForm = `name: Bug report
description: Report a reproducible defect.
body:
  - type: textarea
    id: problem
    attributes:
      label: Problem
      description: Describe the defect and its effect.
    validations:
      required: true
  - type: textarea
    id: evidence
    attributes:
      label: Evidence
      description: Provide concrete evidence.
    validations:
      required: true
  - type: textarea
    id: scope
    attributes:
      label: Scope
      description: Identify the affected scope.
    validations:
      required: true
  - type: textarea
    id: acceptance
    attributes:
      label: Acceptance
      description: State the observable acceptance criteria.
    validations:
      required: true
  - type: textarea
    id: ownership_next_action
    attributes:
      label: Ownership And Next Action
      description: Name the owner and next action.
    validations:
      required: true
`;

/**
 * @param t Test lifecycle.
 * @returns Root of the relocated validators.
 */
const copyValidation = (t: TestContext): string => {
  const root = mkdtempSync(path.join(tmpdir(), "workgraph-validation-"));
  t.after(() => {
    rmSync(root, { force: true, recursive: true });
  });
  cpSync(new URL("../scripts/", import.meta.url), path.join(root, "scripts"), {
    recursive: true
  });
  symlinkSync(
    fileURLToPath(new URL("../node_modules", import.meta.url)),
    path.join(root, "node_modules")
  );
  return root;
};

/**
 * @param root Plugin root.
 * @param filename Validation entrypoint.
 * @returns Validator exit status and output.
 */
const runValidation = (
  root: string,
  filename: string
): SpawnSyncReturns<string> => {
  const result = spawnSync(
    process.execPath,
    [path.join(root, "scripts", filename)],
    {
      cwd: tmpdir(),
      encoding: "utf-8",
      timeout: 5000
    }
  );
  assert.ifError(result.error);
  return result;
};

/**
 * @param output Workflow check output.
 * @returns Count of R35 diagnostics per input.
 */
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

await test("workflow input defaults report equal literals only for approved action references", (t) => {
  const root = copyValidation(t);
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
          save-cache: \${{ true }}
          dest: ./custom-pnpm
          cache-dependency-path: pnpm-lock.yaml
          unrecorded-input: false
      - uses: pnpm/setup@v2
        with:
          cache: false
      - uses: other/setup@v3
        with:
          cache: false
      - uses: actions/checkout@v7
        with:
          fetch-depth: 2
          sparse-checkout: "null"
          github-server-url: https://github.com
          path: ""
      - uses: actions/checkout@v7
        with:
          fetch-depth: "1.0000000000000002"
      - uses: gradle/actions/setup-gradle@v6
        with:
          artifact-retention-days: 90
      - uses: actions/setup-java@v6
        with:
          distribution: temurin
          java-version: "21"
          gpg-private-key: nondefault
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
        with:
          CACHE: false
          dest: ~/setup-pnpm
      - uses: pnpm/setup@v3
        with:
          cache: false
      - uses: actions/checkout@v7
        with:
          FETCH-DEPTH: 1
      - uses: actions/checkout@v7
        with:
          fetch-depth: 1.0000000000000002
          sparse-checkout:
          filter: ""
      - uses: actions/setup-java@v6
        with:
          distribution: temurin
          java-version: "21"
          gpg-private-key:
      - uses: actions/setup-java@v6
        with:
          distribution: temurin
          java-version: "21"
          gpg-private-key: null
      - uses: actions/setup-java@v6
        with:
          distribution: temurin
          java-version: "21"
          gpg-private-key: ""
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

await test("issue form command reports invalid input and duplicate names from discovered files", (t) => {
  const root = copyValidation(t);
  const directory = path.join(root, ".github/ISSUE_TEMPLATE");
  mkdirSync(directory, { recursive: true });
  const filename = path.join(directory, "bug_report.yaml");
  writeFileSync(filename, "name: [\n");
  const malformed = runValidation(root, "issue-forms.ts");
  assert.equal(malformed.status, 1);
  assert.equal(malformed.stdout, "");
  assert.equal(
    malformed.stderr,
    ".github/ISSUE_TEMPLATE/bug_report.yaml:2: issue form must contain valid YAML.\n"
  );
  for (const content of [
    validIssueForm.replace("type: textarea\n    id: problem", "id: problem"),
    validIssueForm.replace("type: textarea", "type: text"),
    validIssueForm.replace("type: textarea", "type: 7")
  ]) {
    writeFileSync(filename, content);
    const invalidType = runValidation(root, "issue-forms.ts");
    assert.equal(invalidType.status, 1);
    assert.equal(invalidType.stdout, "");
    assert.equal(
      invalidType.stderr,
      ".github/ISSUE_TEMPLATE/bug_report.yaml: body[1] type must be one of checkboxes, dropdown, input, markdown, textarea, upload.\n"
    );
  }
  writeFileSync(filename, validIssueForm);
  const valid = runValidation(root, "issue-forms.ts");
  assert.equal(valid.status, 0);
  assert.equal(valid.stdout, "Validated 1 GitHub issue forms.\n");
  assert.equal(valid.stderr, "");
  writeFileSync(
    path.join(directory, "duplicate.yaml"),
    validIssueForm.replace("name: Bug report", "name: BUG REPORT")
  );
  const duplicate = runValidation(root, "issue-forms.ts");
  assert.equal(duplicate.status, 1);
  assert.equal(duplicate.stdout, "");
  assert.equal(
    duplicate.stderr,
    ".github/ISSUE_TEMPLATE/duplicate.yaml: top-level name must be unique across issue forms.\n"
  );
});

await test("issue form command requires string Markdown text alongside textarea fields", (t) => {
  const root = copyValidation(t);
  const directory = path.join(root, ".github/ISSUE_TEMPLATE");
  mkdirSync(directory, { recursive: true });
  const filename = path.join(directory, "bug_report.yaml");
  writeFileSync(
    filename,
    `${validIssueForm}  - type: markdown
    attributes:
      value: '## Before you begin'
`
  );
  const valid = runValidation(root, "issue-forms.ts");
  assert.equal(valid.status, 0, valid.stderr);
  assert.equal(valid.stdout, "Validated 1 GitHub issue forms.\n");
  assert.equal(valid.stderr, "");
  for (const value of ["", "      value: 42\n"]) {
    writeFileSync(
      filename,
      `${validIssueForm}  - type: markdown
    id: guidance
    attributes:
      label: Guidance
${value}`
    );
    const invalid = runValidation(root, "issue-forms.ts");
    assert.equal(invalid.status, 1);
    assert.equal(invalid.stdout, "");
    assert.equal(
      invalid.stderr,
      ".github/ISSUE_TEMPLATE/bug_report.yaml: body[6] must have a string attributes.value.\n"
    );
  }
});

/**
 * @param t Test lifecycle.
 * @returns Root of the relocated plugin.
 */
const copyPluginPackage = (t: TestContext): string => {
  const root = copyValidation(t);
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
    "hooks/skills-only.json"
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
      validatePluginVersions(version, version, version, version);
    });
  }
  for (const version of [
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
  ]) {
    assert.throws(
      () => {
        validatePluginVersions(version, version, version, version);
      },
      {
        message:
          "Codex plugin version must use yyyy.MM.dd-seq with a positive, unpadded daily sequence."
      }
    );
  }
  for (const version of [
    "2026.02.29-1",
    "2100.02.29-1",
    "2026.04.31-1",
    "2026.13.01-1",
    "2026.00.01-1",
    "2026.12.32-1",
    "2026.01.00-1"
  ]) {
    assert.throws(
      () => {
        validatePluginVersions(version, version, version, version);
      },
      {
        message: "Codex plugin version must contain a valid date."
      }
    );
  }
  assert.throws(
    () => {
      validatePluginVersions(
        "2026.10.30-6",
        "2026.10.30-7",
        "2026.10.30-6",
        "2026.10.30-6"
      );
    },
    { message: "Native plugin versions must match across all hosts." }
  );
  assert.throws(
    () => {
      validatePluginVersions(
        "2026.10.30-6",
        "2026.1030-5",
        "2026.10.30-6",
        "2026.10.30-6"
      );
    },
    {
      message:
        "Claude plugin version must use yyyy.MM.dd-seq with a positive, unpadded daily sequence."
    }
  );
});

await test("plugin command validates canonical identity, catalogs, and release metadata", async (t) => {
  const cases: [string, Record<string, unknown>, string][] = [
    [".codex-plugin/plugin.json", {}, ""],
    [
      ".codex-plugin/plugin.json",
      { $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json" },
      "Codex native manifest must omit the schema field."
    ],
    [
      ".codex-plugin/plugin.json",
      { extensions: { "com.openai": { hooks: "./hooks/codex-hooks.json" } } },
      "Codex manifest must contain only supported native fields."
    ],
    [
      ".codex-plugin/plugin.json",
      { name: "work--graph" },
      "Codex manifest must contain a valid plugin name."
    ],
    [
      ".codex-plugin/plugin.json",
      { author: "ririnto" },
      "Codex author must contain valid author metadata."
    ],
    [
      ".codex-plugin/plugin.json",
      { hooks: "../hooks.json" },
      "Codex hooks must use a ./-prefixed package path without traversal."
    ],
    [
      ".codex-plugin/plugin.json",
      { hooks: "./skills" },
      "Codex hooks must resolve to a file."
    ],
    [
      ".codex-plugin/plugin.json",
      { hooks: "./hooks/claude-hooks.json" },
      "Codex hooks must select ./hooks/codex-hooks.json."
    ],
    [
      ".codex-plugin/plugin.json",
      { skills: "./hooks" },
      "Codex skills must select the shared skills directory."
    ],
    [
      ".claude-plugin/plugin.json",
      { name: "different-plugin" },
      "Codex and Claude name metadata must match."
    ],
    [
      ".claude-plugin/plugin.json",
      { skills: "../skills" },
      "Claude skills must use a ./-prefixed package path without traversal."
    ],
    [
      ".cursor-plugin/plugin.json",
      { version: "2026.10.31-1" },
      "Native plugin versions must match across all hosts."
    ],
    [
      ".cursor-plugin/plugin.json",
      { hooks: "./hooks/claude-hooks.json" },
      "Cursor hooks must select ./hooks/skills-only.json."
    ],
    [
      "hooks/skills-only.json",
      {
        hooks: { sessionStart: [{ command: "node hooks/inject-context.ts" }] }
      },
      "Skills-only hook configuration must contain no handlers."
    ],
    [
      ".claude-plugin/marketplace.json",
      { version: "1.0.0" },
      "Claude marketplace manifest must omit the version field."
    ],
    [
      ".claude-plugin/marketplace.json",
      {
        plugins: [{ name: "workgraph", source: "./", version: "2026.11.27-1" }]
      },
      "Claude marketplace plugin version must match the native manifest version."
    ],
    [
      ".cursor-plugin/marketplace.json",
      { plugins: [{ name: "workgraph", source: "./" }] },
      "Cursor marketplace plugin version must match the native manifest version."
    ],
    [
      ".agents/plugins/marketplace.json",
      { metadata: { version: "1.0.0" } },
      "OpenAI marketplace manifest must omit the version field."
    ],
    [
      ".agents/plugins/marketplace.json",
      {
        plugins: [
          {
            name: "workgraph",
            source: { repo: "ririnto/workgraph", source: "github" }
          }
        ]
      },
      "OpenAI marketplace must use a local plugin source."
    ],
    [
      ".agents/plugins/marketplace.json",
      {
        plugins: [
          {
            name: "workgraph",
            policy: { authentication: "ON_INSTALL", installation: "REQUIRED" },
            source: { path: "./", source: "local" }
          }
        ]
      },
      "OpenAI marketplace must preserve user-controlled installation policy."
    ],
    [
      ".cursor-plugin/marketplace.json",
      { plugins: [{ name: "workgraph", source: "./skills" }] },
      "Cursor marketplace source must select the canonical plugin root."
    ],
    [
      ".cursor-plugin/marketplace.json",
      {
        plugins: [
          { name: "workgraph", source: "./" },
          { name: "workgraph", source: "./" }
        ]
      },
      "Cursor marketplace must list Workgraph once under the matching marketplace name."
    ],
    [
      "package.json",
      { name: "different-plugin" },
      "Private package name must match the native plugin."
    ],
    [
      "package.json",
      { version: "1.0.0" },
      "Private package manifest must omit the version field."
    ]
  ];
  await Promise.all(
    cases.map(async ([filename, patch, diagnostic]) => {
      await t.test(diagnostic || "valid relocated package", (context) => {
        const root = copyPluginPackage(context);
        const manifestPath = path.join(root, filename);
        const manifest: unknown = JSON.parse(
          readFileSync(manifestPath, "utf-8")
        );
        assert.ok(
          manifest !== null &&
            typeof manifest === "object" &&
            !Array.isArray(manifest)
        );
        writeFileSync(manifestPath, JSON.stringify({ ...manifest, ...patch }));
        const result = runValidation(root, "plugin-version.ts");
        assert.equal(result.status, diagnostic === "" ? 0 : 1, result.stderr);
        assert.equal(
          result.stdout,
          diagnostic === ""
            ? "Validated four native manifests, release versions, bundled paths, and three marketplace catalogs.\n"
            : ""
        );
        assert.equal(
          result.stderr,
          diagnostic === ""
            ? ""
            : `Plugin version validation failed: ${diagnostic}\n`
        );
      });
    })
  );
});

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
    const result = runValidation(root, "plugin-version.ts");
    assert.equal(result.status, 1);
    assert.equal(
      result.stderr,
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
  const escaped = runValidation(root, "plugin-version.ts");
  assert.equal(escaped.status, 1);
  assert.equal(
    escaped.stderr,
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
    [
      "plugin-version.ts",
      "Validated four native manifests, release versions, bundled paths, and three marketplace catalogs.\n"
    ]
  ]) {
    const source = fileURLToPath(
      new URL(`../scripts/${filename}`, import.meta.url)
    );
    const alias = path.join(root, filename);
    symlinkSync(source, alias, "file");
    const results = [source, alias].map((entrypoint) =>
      spawnSync(process.execPath, [entrypoint], {
        cwd: root,
        encoding: "utf-8",
        timeout: 5000
      })
    );
    for (const result of results) {
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stderr, "");
      assert.equal(result.stdout, expected);
    }
  }
});
