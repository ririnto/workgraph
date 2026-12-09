import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { validateCatalogVersions } from "../test/validation/check-catalog-versions.ts";
import { validateInstructionBoundaries } from "../test/validation/check-instruction-boundaries.ts";
import { validateYamlExtensions } from "../test/validation/check-yaml-extensions.ts";
import { runNode } from "./fixtures/cli.ts";

const validBoundaries = {
  "skills/main-agent-contract/SKILL.md":
    "Read [Claude Code](references/claude-code.md) or [Codex](references/codex.md).",
  "skills/main-agent-contract/references/claude-code.md": "Claude guidance.",
  "skills/main-agent-contract/references/codex.md": "Codex guidance.",
  "skills/subagent-context/SKILL.md":
    "Read [Claude Code](references/claude-code.md) or [Codex](references/codex.md).",
  "skills/subagent-context/references/claude-code.md": "Claude guidance.",
  "skills/subagent-context/references/codex.md": "Codex guidance."
} as const;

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

await test("common role bodies stay host-neutral and host references stay host-pure", () => {
  assert.deepEqual(validateInstructionBoundaries(validBoundaries), []);
  const hostCommand = {
    ...validBoundaries,
    "skills/main-agent-contract/SKILL.md": `${validBoundaries["skills/main-agent-contract/SKILL.md"]}\nRun \`claude plugin update\`.`
  };
  assert.deepEqual(validateInstructionBoundaries(hostCommand), [
    "skills/main-agent-contract/SKILL.md:2: keep host commands in the selected host reference."
  ]);
  const tier = {
    ...validBoundaries,
    "skills/main-agent-contract/SKILL.md": "Choose the lowest sufficient model."
  };
  assert.deepEqual(validateInstructionBoundaries(tier), [
    "skills/main-agent-contract/SKILL.md:1: keep model tier selection in the active host's guidance."
  ]);
  const crossHost = {
    ...validBoundaries,
    "skills/main-agent-contract/references/claude-code.md": "Use Codex."
  };
  assert.deepEqual(validateInstructionBoundaries(crossHost), [
    "skills/main-agent-contract/references/claude-code.md:1: Claude guidance must not mention Codex."
  ]);
  const reverseCrossHost = {
    ...validBoundaries,
    "skills/subagent-context/references/codex.md": "Use Claude."
  };
  assert.deepEqual(validateInstructionBoundaries(reverseCrossHost), [
    "skills/subagent-context/references/codex.md:1: Codex guidance must not mention Claude."
  ]);
});

await test("convention CLIs accept the repository", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  for (const script of [
    "test/validation/check-yaml-extensions.ts",
    "test/validation/check-catalog-versions.ts",
    "test/validation/check-instruction-boundaries.ts"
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
    ).stdout;
  const before = status();
  for (const script of [
    "test/validation/check-yaml-extensions.ts",
    "test/validation/check-catalog-versions.ts",
    "test/validation/check-instruction-boundaries.ts"
  ]) {
    const result = runNode([script], root);
    assert.equal(result.status, 0, result.stderr);
  }
  assert.equal(status(), before);
});
