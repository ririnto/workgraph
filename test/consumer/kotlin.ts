import assert from "node:assert/strict";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { assertSource, consumerCommand } from "../fixtures/consumer.ts";

const kotlin = path.resolve("skills/development/assets/gradle");
const fixtures = path.resolve("test/fixtures/ktlint");
const consumer = realpathSync(
  mkdtempSync(path.join(tmpdir(), "workgraph-ktlint-consumer-"))
);
const wrapper = path.join(consumer, "gradlew");
const gradle = consumerCommand(wrapper, { cwd: consumer });
const readReport = (task: string): unknown =>
  JSON.parse(
    readFileSync(
      path.join(consumer, "build/reports/ktlint", task, `${task}.json`),
      "utf-8"
    )
  );
const passingFixtures = [
  "Preserved.kt",
  "TrailingComma.kt",
  "WithoutBodyComments.kt"
];

try {
  for (const entry of [
    ".editorconfig",
    "build.gradle.kts",
    "buildSrc/build.gradle.kts",
    "buildSrc/settings.gradle.kts",
    "buildSrc/src",
    "config",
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
  const rejectedSources = path.join(consumer, "src/test/kotlin");
  const defaults = path.join(rejectedSources, "defaults");
  mkdirSync(defaults, { recursive: true });
  writeFileSync(path.join(defaults, ".editorconfig"), "root = true\n");
  const trailingComma = path.join(defaults, "TrailingComma.kt");
  cpSync(path.join(fixtures, "TrailingComma.kt"), trailingComma);
  const loop = path.join(rejectedSources, "Loop.kt");
  cpSync(path.join(fixtures, "Loop.kt"), loop);
  const javaFixtures = path.resolve("test/fixtures/checkstyle");
  const allowed = path.join(consumer, "src/main/java/Allowed.java");
  const denied = path.join(consumer, "src/test/java/Loops.java");
  cpSync(path.join(javaFixtures, "Allowed.java"), allowed);
  cpSync(path.join(javaFixtures, "Loops.java"), denied);
  const matching = path.join(rejectedSources, "Matching.kt");
  cpSync(path.join(fixtures, "Matching.kt"), matching);
  const noNewline = path.join(rejectedSources, "MissingFinalNewline.kt");
  writeFileSync(noNewline, "object MissingFinalNewline");
  const output = gradle(
    [
      "-Dorg.gradle.daemon.idletimeout=60000",
      "-Pkotlin.compiler.execution.strategy=in-process",
      "--daemon",
      "--build-cache",
      "--init-script",
      path.join(import.meta.dirname, "gradle-compile-cache.gradle"),
      "--console=plain",
      "--continue",
      ":buildSrc:ktlintCheck",
      "ktlintCheck",
      "checkstyleMain",
      "checkstyleTest"
    ],
    1
  );
  assert.deepEqual(
    output
      .split(/\r?\n/u)
      .filter((line) => line.startsWith("> Task ") && line.endsWith(" FAILED"))
      .toSorted(),
    [
      "> Task :checkstyleTest FAILED",
      "> Task :ktlintTestSourceSetCheck FAILED"
    ],
    output
  );
  assert.deepEqual(readReport("ktlintMainSourceSetCheck"), []);
  const message =
    "Delete comments that restate code. Remove dead code and fix workarounds.";
  const violations = readReport("ktlintTestSourceSetCheck");
  assert.ok(Array.isArray(violations));
  const reports: unknown[] = violations;
  const [control, comments, newline, commas, ...unexpected] = reports;
  const loopMessage =
    "Invert the guard or extract the loop body instead of using continue.";
  assert.deepEqual(control, {
    file: loop,
    errors: [
      { line: 5, column: 32, message: loopMessage, rule: "flow:no-continue" },
      { line: 8, column: 17, message: loopMessage, rule: "flow:no-continue" }
    ]
  });
  const javaReport = readFileSync(
    path.join(consumer, "build/reports/checkstyle/test.xml"),
    "utf-8"
  );
  for (const line of [5, 9]) {
    assert.ok(javaReport.includes(`line="${line}"`), javaReport);
  }
  assert.ok(javaReport.includes("IllegalTokenCheck"), javaReport);
  assertSource(allowed, readFileSync(path.join(javaFixtures, "Allowed.java")));
  assertSource(denied, readFileSync(path.join(javaFixtures, "Loops.java")));
  assertSource(loop, readFileSync(path.join(fixtures, "Loop.kt")));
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
    file: matching,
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
      },
      {
        line: 13,
        column: 5,
        message,
        rule: "comments:no-body-comments"
      },
      {
        line: 18,
        column: 9,
        message,
        rule: "comments:no-body-comments"
      }
    ]
  });
  assertSource(withCommas, commaStyle);
  assertSource(noNewline, "object MissingFinalNewline");
  for (const file of passingFixtures) {
    assertSource(
      path.join(sources, file),
      readFileSync(path.join(fixtures, file))
    );
  }
  assertSource(matching, readFileSync(path.join(fixtures, "Matching.kt")));
  assertSource(
    trailingComma,
    readFileSync(path.join(fixtures, "TrailingComma.kt"))
  );
  assertSource(
    path.join(sources, "example/Labels.kt"),
    readFileSync(path.join(kotlin, "src/main/kotlin/example/Labels.kt"))
  );
  process.stdout.write(
    "The copied Gradle sample discovered .editorconfig and its buildSrc ruleset without changing source.\n"
  );
} finally {
  rmSync(consumer, { maxRetries: 5, recursive: true });
}
