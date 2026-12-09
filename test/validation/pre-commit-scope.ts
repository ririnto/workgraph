import { spawnSync } from "node:child_process";
import path from "node:path";

/**
 * @param command Executable to run.
 * @param args Arguments passed without shell expansion.
 * @param capture Return command stdout.
 * @returns Captured stdout, or an empty string when inherited.
 */
const run = (command: string, args: string[], capture = false): string => {
  const result = spawnSync(command, args, {
    encoding: "utf-8",
    stdio: ["inherit", capture ? "pipe" : "inherit", "inherit"]
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
  return result.stdout ?? "";
};

const routes = [
  {
    patterns: [
      "**/*.{go,mod,sum}",
      "go.work",
      ".golangci.yaml",
      "skills/development/assets/golang/.golangci.yaml",
      "test/fixtures/consumer.ts",
      "test/consumer/go.ts",
      "test/validation/check-go-workspace.ts"
    ],
    check: "check:go"
  },
  {
    patterns: [
      "**/*.{kt,kts}",
      ".editorconfig",
      "skills/development/assets/gradle/.editorconfig",
      "skills/development/assets/gradle/gradle/libs.versions.toml",
      "skills/development/assets/gradle/gradle/wrapper/**",
      "skills/development/assets/gradle/gradlew",
      "skills/development/assets/gradle/gradlew.bat",
      "skills/development/assets/gradle/buildSrc/src/main/resources/**",
      "test/fixtures/consumer.ts",
      "test/consumer/kotlin.ts"
    ],
    check: "check:kotlin"
  },
  {
    patterns: [
      "skills/development/assets/nodejs/**",
      "skills/development/assets/typescript/tsconfig.json",
      "test/fixtures/consumer.ts",
      "test/consumer/node.ts"
    ],
    check: "check:node-consumer"
  },
  {
    patterns: [
      ".husky/*",
      "**/*.sh",
      ".editorconfig",
      "go.{mod,sum}",
      "test/validation/check-shell-policy.ts"
    ],
    check: "check:shell"
  },
  {
    patterns: [
      ".github/workflows/*.{yaml,yml}",
      ".github/action-inputs.json",
      "test/validation/check-workflow-inputs.ts",
      "go.{mod,sum}"
    ],
    check: "check:workflows"
  },
  {
    patterns: [
      "hooks/**",
      "skills/**",
      "**/plugin.json",
      "test/fixtures/cli.ts"
    ],
    tests: ["hooks/*.test.{mjs,ts}"]
  },
  {
    patterns: [
      "test/validation/skill-metadata.ts",
      "skills/**",
      "test/fixtures/cli.ts",
      "test/skill-metadata.test.ts"
    ],
    tests: ["test/skill-metadata.test.ts"]
  },
  {
    patterns: [
      ".github/ISSUE_TEMPLATE/**",
      ".github/workflows/**",
      ".github/action-inputs.json",
      "**/plugin.json",
      "**/marketplace.json",
      "hooks/*.json",
      "package.json",
      "pnpm-*.yaml",
      "test/validation/{check-workflow-inputs,issue-forms,plugin-version}.ts",
      "test/{fixtures/cli,validation.test}.ts"
    ],
    tests: ["test/validation.test.ts"]
  },
  {
    patterns: [
      "**/*.{yaml,yml}",
      "**/package.json",
      "test/validation/{check-catalog-versions,check-yaml-extensions,yaml-extension-allowlist}.*",
      "test/{conventions.test,fixtures/cli}.ts"
    ],
    tests: ["test/conventions.test.ts"]
  },
  {
    patterns: [
      "plugins/**",
      "rules/**",
      "test/validation/pre-commit-scope.ts",
      "test/validation/check-go-workspace.ts",
      "test/validation/check-shell-policy.ts",
      ".husky/*",
      "*.config.ts",
      ".markdownlint-cli2.jsonc",
      "test/tooling.test.ts",
      "test/markdown-tooling.test.ts",
      "test/fixtures/cli.ts",
      "package.json",
      "pnpm-*.yaml",
      "skills/development/assets/markdown/.markdownlint-cli2.jsonc",
      "skills/development/assets/markdown/*.{json,yaml}",
      "skills/development/assets/markdown/rules/**/*.ts",
      "skills/development/assets/nodejs/*.{json,ts,yaml}",
      "skills/development/assets/nodejs/plugins/**/*.ts",
      "skills/development/assets/nodejs/src/**",
      "skills/development/assets/nodejs/.dependency-cruiser.json",
      "skills/development/assets/typescript/tsconfig.json",
      "tsconfig.json"
    ],
    tests: ["test/tooling.test.ts", "test/markdown-tooling.test.ts"]
  }
];

const selectChecks = (staged: readonly string[]) => {
  const stagedPackage = staged.includes("package.json");
  const checks = [
    "check:issue-forms",
    "check:markdownlint-cli2",
    "check:plugin-version",
    "check:skill-metadata",
    "check:typescript",
    "check:typescript-scripts",
    "check:ultracite",
    "check:catalog",
    "check:yaml"
  ];
  const testSelectors: string[] = [];
  for (const { patterns, check, tests } of routes) {
    if (
      (stagedPackage && check !== undefined) ||
      staged.some((filename) =>
        patterns.some((pattern) => path.matchesGlob(filename, pattern))
      )
    ) {
      if (check !== undefined) {
        checks.push(check);
      }
      if (tests !== undefined) {
        testSelectors.push(...tests);
      }
    }
  }
  return { checks, testSelectors };
};

run("git", ["diff", "--cached", "--check"]);
const staged = run(
  "git",
  ["diff", "--cached", "--name-only", "-z", "--no-renames"],
  true
)
  .split("\0")
  .filter(Boolean);
const { checks, testSelectors } = selectChecks(staged);
run("pnpm", ["exec", "run-p", ...checks]);
if (testSelectors.length > 0) {
  run(process.execPath, ["--test", ...testSelectors]);
}
