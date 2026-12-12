import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import type { SpawnOptions } from "node:child_process";
import { once } from "node:events";
import {
  copyFileSync,
  mkdirSync,
  mkdtempDisposableSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { text } from "node:stream/consumers";
import type { TestContext } from "node:test";

export const fixtureDirectory = (t: TestContext, prefix: string) => {
  const directory = mkdtempDisposableSync(path.join(tmpdir(), prefix));
  t.after(() => {
    directory.remove();
  });
  return directory.path;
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

export const runNode = async (
  args: string[],
  {
    input,
    ...options
  }: Pick<SpawnOptions, "cwd" | "timeout" | "env"> & { input?: string } = {}
) => {
  const child = spawn(process.execPath, args, {
    cwd: tmpdir(),
    timeout: 5000,
    ...options,
    stdio: "pipe"
  });
  const closed = once(child, "close");
  child.stdin.end(input);
  try {
    const [, stdout, stderr] = await Promise.all([
      closed,
      text(child.stdout),
      text(child.stderr)
    ]);
    assert.notEqual(child.exitCode, null, child.signalCode ?? stderr);
    return { status: child.exitCode, stdout, stderr };
  } finally {
    await closed;
  }
};

export const assertCommand = (
  result: Awaited<ReturnType<typeof runNode>>,
  stdout: string,
  stderr = ""
) => {
  assert.equal(result.status, stderr ? 1 : 0, result.stderr);
  assert.equal(result.stdout, stdout);
  assert.equal(result.stderr, stderr);
};
