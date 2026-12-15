import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { suite, test } from "node:test";
import type { TestContext } from "node:test";

import {
  createGitFixture,
  runNode,
  writeFixtureFiles
} from "../fixtures/cli.ts";

const root = path.resolve(import.meta.dirname, "..");

const createTrackedFixture = (
  t: TestContext,
  files: Readonly<Record<string, string>>
) => {
  const fixture = createGitFixture(t, "workgraph-native-check-");
  writeFixtureFiles(fixture.cwd, files);
  execFileSync("git", ["add", "--", ...Object.keys(files)], fixture);
  return fixture;
};

/**
 * @param stderr Diagnostics from the check process.
 * @returns The path and rule of each diagnostic.
 */
const ruleDiagnostics = (stderr: string): { file: string; rule: string }[] =>
  stderr
    .trimEnd()
    .split("\n")
    .map((line) => {
      const fields = /^(?<file>.+?)(?::\d+:\d+)? \[(?<rule>R\d+)\] /u.exec(
        line
      )?.groups;
      assert.ok(fields?.file !== undefined && fields.rule !== undefined, line);
      return { file: fields.file, rule: fields.rule };
    });

await suite("toolchain policies", { concurrency: 2 }, async () => {
  await test("shell policy reports discarded diagnostics and portable guard violations", async (t) => {
    const filename = "hook sample.sh";
    const control = [
      "#!/usr/bin/env bash",
      'value="$1"',
      'printf "%s\\n" "literal > /dev/null"',
      "cat </dev/null",
      "run >task.log 2>&1",
      "run 2>&1",
      'echo "curl -o /dev/null"',
      "other -o /dev/null",
      'curl --output "$file" --stderr errors.log "$url"',
      'curl --output response.bin --data /dev/null "$url"',
      'curl -d "-o/dev/null" "$url"',
      'curl --data "--out-null" "$url"',
      'curl --output-dir /dev/null-dir "$url"',
      'curl --output-dir "--out-null" -o result "$url"',
      'curl --output-dir results -o "--out-null" "$url"',
      'curl --json "--output=/dev/null" "$url"',
      'curl -D headers.log -o response.bin "$url"',
      'curl --referer "--out-null" "$url"',
      'curl -se "--output=/dev/null" "$url"',
      "curl -- -o /dev/null",
      'if [ -z "$value" ]; then exit 1; fi',
      '[[ "$value" == a* ]] && echo pattern',
      '[[ "$value" =~ ^a ]] && echo regex',
      "[[ $value == a* ]] && echo pattern",
      "[[ $value =~ ^a ]] && echo regex",
      'test -n "$value" || echo empty && echo done',
      'test -n "$value" || exit 1 && echo done',
      '! test -n "$value" || exit 1',
      'test -n "$value" || exit 1 &',
      'test -n "$value" || exit 1 2>guard.log',
      'for item in "$@"; do',
      '  if [ -z "$item" ]; then exit 1; fi',
      "done"
    ];
    const discarded = [
      "echo hello > /dev/null",
      'echo hello 2>>"/dev"/null',
      "run &>/dev/null",
      "run >/dev/null 2>&1",
      "curl -o /dev/null https://example.invalid",
      'curl -fsSo"/dev"/null "$url"',
      'curl "$url" --output "/dev/null"',
      'curl --output=/dev/null "$url"',
      'curl --stderr /dev/null "$url"',
      'curl -Zso /dev/null "$url"',
      '/usr/bin/curl -D/dev/null "$url"',
      'curl --output-dir results --out-null "$url"',
      'curl --out-null "$url"'
    ];
    const defect = [
      '[[ -n "$value" ]]',
      '[ "$value" != "" ] || exit 1',
      'case "$value" in',
      '  *) test -n "$value" || exit 2 ;;',
      "esac",
      '(test -n "$value" || exit 3)',
      "[[ -n $value ]]",
      `[[ -z \${value} ]]`,
      "[[ -f $value ]]",
      "test -n $value || exit 4",
      `[ \${value} != $expected ] || exit 5`
    ];
    const fixture = createTrackedFixture(t, {
      [filename]: `${control.join("\n")}\n`,
      "test/fixtures/excluded.sh": "#!/bin/sh\necho fixture > /dev/null\n"
    });
    const args = [path.join(root, "validation/check-shell-policy.ts")];
    execFileSync("go", ["tool", "shfmt", "--version"], {
      cwd: path.dirname(root),
      env: { ...process.env, GOWORK: "off" }
    });
    const clean = await runNode(args, { ...fixture, timeout: 30_000 });
    assert.equal(clean.status, 0, clean.stderr);
    assert.equal(clean.stderr, "");
    const source = `${[...control, ...discarded, ...defect].join("\n")}\n`;
    const file = path.join(fixture.cwd, filename);
    writeFileSync(file, source);
    const rejected = await runNode(args, { ...fixture, timeout: 30_000 });
    assert.equal(rejected.status, 1, rejected.stderr);
    assert.deepEqual(ruleDiagnostics(rejected.stderr), [
      ...discarded.map(() => ({ file: filename, rule: "R31" })),
      { file: filename, rule: "R33" },
      { file: filename, rule: "R33" },
      { file: filename, rule: "R33" },
      { file: filename, rule: "R33" },
      { file: filename, rule: "R33" },
      { file: filename, rule: "R33" },
      { file: filename, rule: "R33" },
      { file: filename, rule: "R33" },
      { file: filename, rule: "R33" }
    ]);
    assert.equal(readFileSync(file, "utf-8"), source);
  });

  await test("Go workspace policy requires tracked modules and ignores fixture modules", async (t) => {
    const fixture = createTrackedFixture(t, {
      "go.mod": "module example.invalid/root\n\ngo 1.24\n",
      "test/fixtures/excluded/go.mod":
        "module example.invalid/excluded\n\ngo 1.24\n"
    });
    const args = [path.join(root, "validation/check-go-workspace.ts")];
    writeFileSync(
      path.join(fixture.cwd, "go"),
      "#!/bin/sh\nprintf 'go invoked\\n' >> go-invocations\nexit 99\n",
      { mode: 0o700 }
    );
    const withoutWorkspace = {
      ...fixture,
      env: {
        ...fixture.env,
        PATH: `${fixture.cwd}${path.delimiter}${fixture.env.PATH ?? ""}`
      }
    };
    const single = await runNode(args, {
      ...withoutWorkspace,
      timeout: 30_000
    });
    assert.equal(single.status, 0, single.stderr);
    assert.equal(single.stderr, "");
    mkdirSync(path.join(fixture.cwd, "asset"));
    writeFileSync(
      path.join(fixture.cwd, "asset/go.mod"),
      "module example.invalid/asset\n\ngo 1.24\n"
    );
    execFileSync("git", ["add", "--", "asset/go.mod"], fixture);
    const workspace = path.join(fixture.cwd, "go.work");
    writeFileSync(workspace, "go 1.24\n\nuse (\n\t.\n\t./asset\n)\n");
    const missing = await runNode(args, {
      ...withoutWorkspace,
      timeout: 30_000
    });
    assert.equal(missing.status, 1, missing.stderr);
    assert.deepEqual(ruleDiagnostics(missing.stderr), [
      { file: "asset/go.mod", rule: "R40" },
      { file: "go.mod", rule: "R40" }
    ]);
    assert.equal(existsSync(path.join(fixture.cwd, "go-invocations")), false);
    execFileSync("git", ["add", "--", "go.work"], fixture);
    const clean = await runNode(args, { ...fixture, timeout: 30_000 });
    assert.equal(clean.status, 0, clean.stderr);
    assert.equal(clean.stderr, "");
    const incomplete = "go 1.24\n\nuse (\n\t.\n\t./obsolete\n)\n";
    writeFileSync(workspace, incomplete);
    const rejected = await runNode(args, { ...fixture, timeout: 30_000 });
    assert.equal(rejected.status, 1, rejected.stderr);
    assert.deepEqual(ruleDiagnostics(rejected.stderr), [
      { file: "asset/go.mod", rule: "R40" },
      { file: "obsolete/go.mod", rule: "R40" }
    ]);
    assert.equal(readFileSync(workspace, "utf-8"), incomplete);
  });
});
