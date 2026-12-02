import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import type { SpawnSyncOptionsWithStringEncoding } from "node:child_process";
import { readFileSync } from "node:fs";

export const consumerCommand =
  (
    command: string,
    options: Pick<SpawnSyncOptionsWithStringEncoding, "cwd" | "env" | "timeout">
  ) =>
  (args: string[], expectedStatus = 0): string => {
    const result = spawnSync(command, args, { ...options, encoding: "utf-8" });
    assert.ifError(result.error);
    assert.equal(result.status, expectedStatus, result.stdout + result.stderr);
    return result.stdout;
  };

export const assertSource = (file: string, source: string | Buffer) => {
  assert.deepEqual(
    typeof source === "string"
      ? readFileSync(file, "utf-8")
      : readFileSync(file),
    source
  );
};
