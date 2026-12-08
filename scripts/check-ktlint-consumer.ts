import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { assertSource, consumerCommand } from "../test/fixtures/consumer.ts";

const kotlin = path.resolve("skills/development/assets/gradle");
const fixtures = path.resolve("test/fixtures/ktlint");
const consumer = realpathSync(
  mkdtempSync(path.join(tmpdir(), "workgraph-ktlint-consumer-"))
);
const wrapper = path.join(consumer, "gradlew");
const gradle = consumerCommand(wrapper, { cwd: consumer });
const daemonRegistry = `-Dorg.gradle.daemon.registry.base=${path.join(consumer, "daemon")}`;
const gradleArgs = [
  daemonRegistry,
  "-Dorg.gradle.daemon.idletimeout=60000",
  "--daemon",
  "--console=plain"
];
const checkTask = "ktlintMainSourceSetCheck";
const report = path.join(
  consumer,
  "build/reports/ktlint",
  checkTask,
  `${checkTask}.json`
);
const passingFixtures = [
  "Preserved.kt",
  "TrailingComma.kt",
  "WithoutBodyComments.kt"
];
let gradleStarted = false;
let failure: { error: unknown } | undefined;

try {
  for (const entry of [
    ".editorconfig",
    "build.gradle.kts",
    "buildSrc/build.gradle.kts",
    "buildSrc/settings.gradle.kts",
    "buildSrc/src",
    "gradle",
    "gradlew",
    "settings.gradle.kts",
    "src"
  ]) {
    const target = path.join(consumer, entry);
    mkdirSync(path.dirname(target), { recursive: true });
    cpSync(path.join(kotlin, entry), target, {
      recursive: true
    });
  }
  const sources = path.join(consumer, "src/main/kotlin");
  for (const file of passingFixtures) {
    cpSync(path.join(fixtures, file), path.join(sources, file));
  }
  const withCommas = path.join(sources, "WithTrailingCommas.kt");
  const commaStyle = `object WithTrailingCommas {
    fun label(
        first: String,
        second: String,
    ): String =
        TrailingComma.combine(
            first,
            second,
        )
}
`;
  writeFileSync(withCommas, commaStyle);
  gradleStarted = true;
  gradle([...gradleArgs, ":buildSrc:ktlintCheck", "ktlintCheck"]);
  assert.deepEqual(JSON.parse(readFileSync(report, "utf-8")), []);
  const defaults = path.join(sources, "defaults");
  mkdirSync(defaults);
  writeFileSync(path.join(defaults, ".editorconfig"), "root = true\n");
  const trailingComma = path.join(defaults, "TrailingComma.kt");
  renameSync(path.join(sources, "TrailingComma.kt"), trailingComma);
  cpSync(path.join(fixtures, "Matching.kt"), path.join(sources, "Matching.kt"));
  const noNewline = path.join(sources, "MissingFinalNewline.kt");
  writeFileSync(noNewline, "object MissingFinalNewline");
  gradle([...gradleArgs, checkTask], 1);
  const message =
    "Delete comments that restate code. Remove dead code and fix workarounds. Use declaration docs for contracts the code cannot express.";
  const violations: unknown = JSON.parse(readFileSync(report, "utf-8"));
  assert.ok(Array.isArray(violations));
  const reports: unknown[] = violations;
  const [comments, newline, commas, ...unexpected] = reports;
  assert.deepEqual(unexpected, []);
  assert.partialDeepStrictEqual(commas, {
    file: trailingComma,
    errors: [
      { rule: "standard:trailing-comma-on-declaration-site" },
      { rule: "standard:trailing-comma-on-call-site" }
    ]
  });
  assert.partialDeepStrictEqual(newline, {
    file: noNewline,
    errors: [{ rule: "standard:final-newline" }]
  });
  assert.deepEqual(comments, {
    file: path.join(sources, "Matching.kt"),
    errors: [
      {
        line: 2,
        column: 5,
        message,
        rule: "comments:no-body-comments"
      },
      {
        line: 5,
        column: 9,
        message,
        rule: "comments:no-body-comments"
      }
    ]
  });
  assertSource(withCommas, commaStyle);
  assertSource(noNewline, "object MissingFinalNewline");
  for (const file of [...passingFixtures, "Matching.kt"]) {
    assertSource(
      file === "TrailingComma.kt" ? trailingComma : path.join(sources, file),
      readFileSync(path.join(fixtures, file))
    );
  }
  assertSource(
    path.join(sources, "example/Labels.kt"),
    readFileSync(path.join(kotlin, "src/main/kotlin/example/Labels.kt"))
  );
  process.stdout.write(
    "The copied Gradle sample discovered .editorconfig and its buildSrc ruleset without changing source.\n"
  );
} catch (error) {
  failure = { error };
} finally {
  if (gradleStarted) {
    try {
      execFileSync(wrapper, [daemonRegistry, "--stop"], { cwd: consumer });
    } catch (error) {
      failure ??= { error };
    }
  }
  try {
    rmSync(consumer, { maxRetries: 5, recursive: true });
  } catch (error) {
    failure ??= { error };
  }
}
if (failure !== undefined) {
  throw failure.error;
}
