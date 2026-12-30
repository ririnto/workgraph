import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempDisposableSync,
  readFileSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const assets = path.join(
  import.meta.dirname,
  "../../.claude/skills/formal-verification/assets/release-sync"
);
using scratch = mkdtempDisposableSync(path.join(tmpdir(), "workgraph-formal-"));

const run = (command: string, args: string[], timeout: number) => {
  const result = spawnSync(command, args, {
    encoding: "utf-8",
    timeout,
    maxBuffer: 8 * 1024 * 1024
  });
  if (result.error || result.signal) {
    throw new Error(
      `${command} did not finish: ${result.error ?? result.signal}`
    );
  }
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr
  };
};

for (const [name, violation] of [
  ["ReleaseSync", null],
  ["EarlyWrite", "PreflightBeforeWrite"]
] as const) {
  const result = run(
    "tlaplus",
    [
      "check",
      path.join(assets, "ReleaseSync.tla"),
      "--config",
      path.join(assets, `${name}.cfg`),
      "--java-option=-Xmx128m",
      "--",
      "-workers",
      "1",
      "-noGenerateSpecTE",
      "-metadir",
      path.join(scratch.path, name)
    ],
    60_000
  );
  const log = `${result.stdout}${result.stderr}`;
  process.stdout.write(log);
  const states =
    /(?<count>[0-9]+) distinct states found, 0 states left on queue\./u.exec(
      log
    );
  const passed =
    result.status === 0 && states !== null && Number(states.groups?.count) > 1;
  const rejected =
    result.status === 12 && log.includes(`Invariant ${violation} is violated.`);
  if (violation === null ? !passed : !rejected) {
    throw new Error(`Unexpected TLC result for ${name}: ${result.status}`);
  }
}

const verify = (project: string, expected: "passed" | "failed") => {
  const result = run("lean-verify", ["--project", project], 180_000);
  const evidence: unknown = JSON.parse(result.stdout);
  if (
    typeof evidence !== "object" ||
    evidence === null ||
    !("status" in evidence) ||
    !("output" in evidence) ||
    typeof evidence.output !== "string" ||
    evidence.status !== expected ||
    result.status !== (expected === "passed" ? 0 : 1) ||
    (expected === "failed" &&
      !/error: ReleaseSync\.lean:\d+:\d+: (?:unsolved goals|Type mismatch)/u.test(
        evidence.output
      ))
  ) {
    throw new Error(`Unexpected Lean result: ${result.stdout}${result.stderr}`);
  }
  process.stdout.write(
    `${path.basename(project)}: ${expected}\n${evidence.output}\n`
  );
};

verify(assets, "passed");
for (const [name, before, after] of [
  ["invalid-accepted", "    else none", "    else some []"],
  [
    "payload-overwritten",
    "{ m with version := version } :: updates",
    "{ m with version := version, payload := 0 } :: updates"
  ],
  ["failed-preflight-reset", ".getD manifests", ".getD []"]
] as const) {
  const directory = path.join(scratch.path, name);
  cpSync(assets, directory, {
    recursive: true,
    filter: (file) => path.basename(file) !== ".lake"
  });
  const source = path.join(directory, "ReleaseSync.lean");
  const original = readFileSync(source, "utf-8");
  const mutated = original.replace(before, after);
  if (mutated === original) {
    throw new Error(`Mutation ${name} no longer applies.`);
  }
  writeFileSync(source, mutated);
  verify(directory, "failed");
}
