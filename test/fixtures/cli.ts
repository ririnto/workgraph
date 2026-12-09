import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { text } from "node:stream/consumers";
import type { TestContext } from "node:test";

export const fixtureDirectory = (t: TestContext, prefix: string) => {
  const root = mkdtempSync(path.join(tmpdir(), prefix));
  t.after(() => {
    rmSync(root, { force: true, recursive: true });
  });
  return root;
};

const fixtureGitEnv = (): NodeJS.ProcessEnv => {
  const gitVariables = new Set(
    execFileSync("git", ["rev-parse", "--local-env-vars"], {
      cwd: import.meta.dirname,
      encoding: "utf-8"
    })
      .trim()
      .split("\n")
  );
  return Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !gitVariables.has(name))
  );
};

export const createGitFixture = (t: TestContext, prefix: string) => {
  const fixture = {
    cwd: fixtureDirectory(t, prefix),
    env: fixtureGitEnv(),
    encoding: "utf-8"
  } as const;
  execFileSync("git", ["init", "--quiet", "--template="], fixture);
  return fixture;
};

export const writeFixtureFiles = (
  cwd: string,
  files: Readonly<Record<string, string>>
) => {
  for (const [file, source] of Object.entries(files)) {
    const target = path.join(cwd, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, source);
  }
};

export const copyRepositoryFiles = (
  root: string,
  files: readonly string[],
  sourceDirectory = "."
) => {
  for (const file of files) {
    const target = path.join(root, file);
    mkdirSync(path.dirname(target), { recursive: true });
    copyFileSync(
      new URL(`../../${sourceDirectory}/${file}`, import.meta.url),
      target
    );
  }
};

export const runNode = (args: string[], cwd = tmpdir()) =>
  spawnSync(process.execPath, args, { cwd, encoding: "utf-8", timeout: 5000 });

export const runNodeAsync = async (args: string[]) => {
  const child = spawn(process.execPath, args, {
    cwd: tmpdir(),
    stdio: ["ignore", "pipe", "pipe"],
    timeout: 5000
  });
  const [, stdout, stderr] = await Promise.all([
    once(child, "close"),
    text(child.stdout),
    text(child.stderr)
  ]);
  return { status: child.exitCode, stdout, stderr };
};

export const assertCommand = (
  result: Pick<
    ReturnType<typeof runNode>,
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
