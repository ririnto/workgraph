import assert from "node:assert/strict";
import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";

import { validateSkillContent } from "../scripts/skill-metadata.ts";
import {
  assertCommand,
  copyRepositoryFiles,
  fixtureDirectory,
  runNode
} from "./fixtures/cli.ts";

const sample = "sample-skill";
const disabled = "disable-model-invocation: true";
const fields = `name: ${sample}\ndescription: Task.`;
const skill = (
  yaml = `${fields}\n${disabled}`,
  body = "Run the sample task.\n"
) => `---\n${yaml}\n---\n${body}`;
const namedSkill = (name: string) =>
  skill(`name: ${JSON.stringify(name)}\ndescription: Task.\n${disabled}`);
const check = (content: string, diagnostic = "", directory = sample) => {
  assert.deepEqual(
    validateSkillContent(content, directory),
    diagnostic ? [`<skill>: ${diagnostic}`] : []
  );
};

await test("skill metadata accepts standard fields and host extensions", () => {
  const content = skill(`name: sample-skill
description: >-
  Use for the sample task
  with its supplied inputs.
license: MIT
compatibility: Requires Node.js.
allowed-tools: Read Bash(git:*)
metadata:
  author: Sample maintainer
  version: "1.0"
argument-hint: "[goal]"
${disabled}
user-invocable: true`);
  check(content);
  check(`\uFEFF${content.replaceAll("\n", "\r\n")}`);
});

const wrongName = "name must match its parent directory.";
const nameWhitespace = "name must not have leading or trailing whitespace.";
const byteLimit =
  "complete file must fit Codex's 8000-byte portable skill prompt limit.";
const atByteLimit = (content: string) =>
  content + "x".repeat(8000 - Buffer.byteLength(content));

await test("skill metadata checks required fields and directory identity", () => {
  const missingName = "name must be a non-empty string.";
  const missingDescription = "description must be a non-empty string.";
  const lowercase = "name must be lowercase.";
  const cases: [string, string, string][] = [
    ["description: Task.", sample, missingName],
    [`name: ${sample}`, sample, missingDescription],
    ["name: 123\ndescription: Task.", "123", missingName],
    [`name: ${sample}\ndescription: false`, sample, missingDescription],
    [`name: ${sample}\ndescription: '  '`, sample, missingDescription],
    [fields, "different", wrongName],
    ["name: Sample\ndescription: Task.", "Sample", lowercase],
    ["name: НАВЫК\ndescription: Task.", "НАВЫК", lowercase]
  ];
  for (const [yaml, directory, diagnostic] of cases) {
    check(skill(`${yaml}\n${disabled}`), diagnostic, directory);
  }
  for (const name of [
    "-sample",
    "sample-",
    "sample--skill",
    "sample_skill",
    "two words",
    "sample/skill",
    "sample😀"
  ]) {
    check(
      namedSkill(name),
      "name must contain letters or numbers separated by single hyphens.",
      name
    );
  }
});

await test("skill metadata counts and normalizes Unicode characters", () => {
  const longestName = "𐐨".repeat(64);
  for (const [name, directory] of [
    ["技能", "技能"],
    ["мой-навык", "мой-навык"],
    ["cafe\u0301", "café"],
    ["ｓａｍｐｌｅ", "sample"],
    [longestName, longestName]
  ]) {
    check(namedSkill(name), "", directory);
  }
  const boundaries: [string, number, string][] = [
    ["name", 64, "𐐨"],
    ["description", 1024, "😀"],
    ["compatibility", 500, "😀"]
  ];
  for (const [key, limit, value] of boundaries) {
    for (const extra of [0, 1]) {
      const field = value.repeat(limit + extra);
      const directory = key === "name" ? field : sample;
      const yaml = JSON.stringify({
        name: sample,
        description: "Task.",
        "disable-model-invocation": true,
        [key]: field
      });
      check(
        skill(yaml),
        extra ? `${key} must contain at most ${limit} characters.` : "",
        directory
      );
    }
  }
});

await test("portable skill prompts fit Codex's complete-file byte budget", () => {
  const ascii = atByteLimit(skill());
  const unicode = `${ascii.slice(0, -2)}é`;
  check(ascii);
  check(unicode);
  for (const content of [
    `${ascii}x`,
    `${unicode}x`,
    `\uFEFF${ascii}`,
    ascii.replaceAll("\n", "\r\n")
  ]) {
    check(content, byteLimit);
  }
});

await test("skill metadata rejects invalid optional field types", () => {
  const cases: [string, string[], string][] = [
    ["compatibility", ["false", "''"], "a non-empty string"],
    ["license", ["null"], "a string"],
    ["allowed-tools", ["\n  - Read"], "a string"],
    [
      "metadata",
      ["[]", "2026-10-30", "\n  version: 1", "\n  nested:\n    value: text"],
      "a mapping with string values"
    ]
  ];
  for (const [key, values, type] of cases) {
    for (const value of values) {
      check(
        skill(`${fields}\n${disabled}\n${key}: ${value}`),
        `${key} must be ${type}.`
      );
    }
  }
});

await test("skill metadata blocks model invocation and keeps user invocation on", () => {
  const model = "disable-model-invocation";
  const user = "user-invocable";
  for (const [key, yaml, error] of [
    [model, fields, "must be true."],
    [user, `${fields}\n${disabled}`, "must keep the skill user-invocable."]
  ]) {
    for (const value of ["true", "YES", "On", "1", '"true"']) {
      check(skill(`${yaml}\n${key}: ${value}`));
    }
    for (const value of ["false", "NO", "Off", "0", "null", "[]"]) {
      check(skill(`${yaml}\n${key}: ${value}`), `${key} ${error}`);
    }
  }
  check(skill(fields), `${model} must be true.`);
});

await test("skill metadata rejects malformed frontmatter and empty bodies", () => {
  for (const content of [
    `${fields}\n`,
    `---\n${fields}\n`,
    "\n---\nname: sample-skill\n---\nBody.\n"
  ]) {
    check(content, "skill must start with closed YAML frontmatter.");
  }
  const invalidYaml = "frontmatter must contain valid YAML.";
  check(skill(""), invalidYaml);
  for (const yaml of ["[]", "2026-10-30", "- item"]) {
    check(skill(yaml), "frontmatter must be a YAML mapping.");
  }
  const cases: [string, number][] = [
    ["name: [", 2],
    ["name: sample-skill\nname: different\ndescription: Task.", 3],
    [`${fields}\nmetadata:\n  key: one\n  key: two`, 6]
  ];
  for (const [yaml, line] of cases) {
    assert.deepEqual(
      validateSkillContent(skill(yaml), sample, "fixture/SKILL.md"),
      [`fixture/SKILL.md:${line}: ${invalidYaml}`]
    );
  }
  check(skill(undefined, " \n\t"), "skill body must contain text.");
});

const policy = "agents/openai.yaml";
const policyBody = "policy:\n  allow_implicit_invocation: false\n";
const packageSkill = `skills/${sample}`;
const skillFile = `${packageSkill}/SKILL.md`;
const policyFile = `${packageSkill}/${policy}`;
const missing = "skill file must be readable.";
const entry = "scripts/skill-metadata.ts";

const write = (root: string, file: string, content: string) => {
  const filename = path.join(root, file);
  mkdirSync(path.dirname(filename), { recursive: true });
  writeFileSync(filename, content);
};

const fixture = (t: TestContext) => {
  const root = path.join(
    fixtureDirectory(t, "workgraph-skill-metadata-"),
    "plugin"
  );
  copyRepositoryFiles(root, [entry]);
  symlinkSync(
    path.resolve(import.meta.dirname, "../node_modules"),
    path.join(root, "node_modules")
  );
  const source = path.join(root, entry);
  const run = (
    diagnostics: readonly string[],
    count = 1,
    filename = source
  ) => {
    assertCommand(
      runNode([filename]),
      diagnostics.length === 0
        ? `Validated ${count} skill metadata files.\n`
        : "",
      diagnostics.map((diagnostic) => `${diagnostic}\n`).join("")
    );
  };
  return { root, source, run };
};

await test("skill metadata CLI reports exact name and policy diagnostics and resolves its own checkout", (t) => {
  const { root, source, run } = fixture(t);
  const alias = path.join(root, "validate.ts");
  symlinkSync(source, alias);
  write(root, skillFile, atByteLimit(skill()));
  write(root, policyFile, policyBody.trimEnd());
  run([]);
  run([], 1, alias);
  const diagnostics = [];
  for (const [directory, content, diagnostic] of [
    ["leading", namedSkill(" leading"), nameWhitespace],
    ["trailing", namedSkill("trailing "), nameWhitespace],
    ["both", namedSkill(" both "), nameWhitespace],
    ["mismatch", namedSkill("different"), wrongName],
    ["overflow", `${atByteLimit(namedSkill("overflow"))}x`, byteLimit]
  ]) {
    const file = `skills/${directory}/SKILL.md`;
    write(root, file, content);
    write(root, `skills/${directory}/${policy}`, policyBody);
    diagnostics.push(`${file}: ${diagnostic}`);
  }
  const wrongPolicy = "policy.allow_implicit_invocation must be false.";
  for (const [directory, content, diagnostic] of [
    ["missing", null, "policy file must be readable."],
    ["malformed", "policy: [", "policy file must contain valid YAML."],
    ["empty", "policy: {}", wrongPolicy],
    ["implicit", "policy:\n  allow_implicit_invocation: true", wrongPolicy]
  ] as const) {
    const file = `skills/${directory}/${policy}`;
    write(root, `skills/${directory}/SKILL.md`, namedSkill(directory));
    if (content !== null) {
      write(root, file, content);
    }
    diagnostics.push(`${file}: ${diagnostic}`);
  }
  run(diagnostics.toSorted());
});

await test("skill metadata command validates internal links by their alias", (t) => {
  const { root, run } = fixture(t);
  const bundled = "bundled/reference";
  write(root, `${bundled}/${policy}`, policyBody);
  write(root, `skills/ordinary/${policy}`, policyBody);
  write(root, "skills/ordinary/SKILL.md", namedSkill("ordinary"));
  write(root, "bundled/notes.md", "Supporting notes.\n");
  symlinkSync("../bundled/reference", path.join(root, packageSkill));
  symlinkSync("../bundled/notes.md", path.join(root, "skills/notes.md"));
  run([`${skillFile}: ${missing}`]);
  write(root, `${bundled}/SKILL.md`, skill());
  run([], 2);
  write(root, `${bundled}/SKILL.md`, namedSkill("reference"));
  run([`${skillFile}: ${wrongName}`]);
});

await test("skill metadata command rejects paths outside its plugin root", (t) => {
  const escapes = ": path must resolve inside the plugin root.";
  for (const [source, diagnostics] of [
    ["skills", [`skills${escapes}`]],
    [packageSkill, [`${packageSkill}${escapes}`, `${policyFile}${escapes}`]],
    [skillFile, [`${skillFile}${escapes}`]]
  ] as const) {
    const { root, run } = fixture(t);
    const outside = path.join(root, "../plugin-sibling");
    write(outside, skillFile, skill());
    write(outside, policyFile, policyBody);
    const alias = path.join(root, source);
    mkdirSync(path.dirname(alias), { recursive: true });
    symlinkSync(path.join(outside, source), alias);
    if (source === skillFile) {
      write(root, policyFile, policyBody);
    }
    run(diagnostics);
  }
});

await test("skill metadata command rejects unreadable linked skill files", (t) => {
  const { root, run } = fixture(t);
  write(root, policyFile, policyBody);
  write(root, `skills/dangling/${policy}`, policyBody);
  symlinkSync("missing.md", path.join(root, "skills/dangling/SKILL.md"));
  mkdirSync(path.join(root, skillFile));
  run([`skills/dangling/SKILL.md: ${missing}`, `${skillFile}: ${missing}`]);
});
