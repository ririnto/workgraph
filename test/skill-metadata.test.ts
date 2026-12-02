import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";

import { validateSkillContent } from "../scripts/skill-metadata.ts";

const sample = "sample-skill";
const disabled = "disable-model-invocation: true";
const fields = `name: ${sample}\ndescription: Task.`;
const skill = (
  yaml = `${fields}\n${disabled}`,
  body = "Run the sample task.\n"
) => `---\n${yaml}\n---\n${body}`;
const nameFields = (name: string) =>
  `name: ${JSON.stringify(name)}\ndescription: Task.\n${disabled}`;
const check = (
  content: string,
  diagnostic = "",
  directory = sample,
  source = "<skill>"
) => {
  assert.deepEqual(
    validateSkillContent(content, directory, source),
    diagnostic ? [`${source}: ${diagnostic}`] : []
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
      skill(nameFields(name)),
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
    check(skill(nameFields(name)), "", directory);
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
  const source = skill();
  const ascii = source + "x".repeat(8000 - source.length);
  const unicode = `${ascii.slice(0, -2)}é`;
  check(ascii);
  check(unicode);
  for (const content of [
    `${ascii}x`,
    `${unicode}x`,
    `\uFEFF${ascii}`,
    ascii.replaceAll("\n", "\r\n")
  ]) {
    check(
      content,
      "complete file must fit Codex's 8000-byte portable skill prompt limit."
    );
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
const missing = "skill file must be readable.";
const entry = "scripts/skill-metadata.ts";

const write = (root: string, file: string, content: string) => {
  const name = path.join(root, file);
  mkdirSync(path.dirname(name), { recursive: true });
  writeFileSync(name, content);
};

const fixture = (t: TestContext) => {
  const temporary = mkdtempSync(
    path.join(tmpdir(), "workgraph-skill-metadata-")
  );
  t.after(() => {
    rmSync(temporary, { recursive: true, force: true });
  });
  const root = path.join(temporary, "plugin");
  const source = path.join(root, entry);
  mkdirSync(path.dirname(source), { recursive: true });
  copyFileSync(new URL(`../${entry}`, import.meta.url), source);
  symlinkSync(
    path.resolve(import.meta.dirname, "../node_modules"),
    path.join(root, "node_modules")
  );
  const run = (stderr = "", count = 1, filename = source) => {
    const result = spawnSync(process.execPath, [filename], {
      cwd: tmpdir(),
      encoding: "utf-8",
      timeout: 5000
    });
    assert.ifError(result.error);
    assert.equal(result.status, stderr ? 1 : 0, result.stderr);
    assert.equal(result.stderr, stderr);
    assert.equal(
      result.stdout,
      stderr ? "" : `Validated ${count} skill metadata files.\n`
    );
  };
  return { root, source, run };
};

await test("skill metadata command resolves its own checkout", (t) => {
  const { root, source, run } = fixture(t);
  const file = `${packageSkill}/SKILL.md`;
  write(root, `${packageSkill}/${policy}`, policyBody);
  const alias = path.join(root, "validate.ts");
  symlinkSync(source, alias);
  run(`${file}: ${missing}\n`);
  write(root, file, skill(nameFields("different")));
  run(`${file}: ${wrongName}\n`);
  for (const name of [" sample-skill", "sample-skill ", " sample-skill "]) {
    write(root, file, skill(nameFields(name)));
    run(`${file}: name must not have leading or trailing whitespace.\n`);
  }
  write(root, file, skill());
  run();
  run("", 1, alias);
});

await test("skill metadata command requires a Codex invocation policy", (t) => {
  const { root, run } = fixture(t);
  const filename = `${packageSkill}/${policy}`;
  write(root, `${packageSkill}/SKILL.md`, skill());
  mkdirSync(path.dirname(path.join(root, filename)), { recursive: true });
  run(`${filename}: policy file must be readable.\n`);
  const wrongPolicy = "policy.allow_implicit_invocation must be false.";
  for (const [content, diagnostic] of [
    ["policy: [", "policy file must contain valid YAML."],
    ["policy: {}", wrongPolicy],
    ["policy:\n  allow_implicit_invocation: true", wrongPolicy],
    [policyBody.trimEnd(), ""]
  ]) {
    write(root, filename, content);
    run(diagnostic && `${filename}: ${diagnostic}\n`);
  }
});

await test("skill metadata command validates internal links by their alias", (t) => {
  const { root, run } = fixture(t);
  const bundled = "bundled/reference";
  const file = `${packageSkill}/SKILL.md`;
  write(root, `${bundled}/${policy}`, policyBody);
  write(root, `skills/ordinary/${policy}`, policyBody);
  write(root, "skills/ordinary/SKILL.md", skill(nameFields("ordinary")));
  write(root, "bundled/notes.md", "Supporting notes.\n");
  symlinkSync("../bundled/reference", path.join(root, packageSkill));
  symlinkSync("../bundled/notes.md", path.join(root, "skills/notes.md"));
  run(`${file}: ${missing}\n`, 2);
  write(root, `${bundled}/SKILL.md`, skill());
  run("", 2);
  write(root, `${bundled}/SKILL.md`, skill(nameFields("reference")));
  run(`${file}: ${wrongName}\n`, 2);
});

await test("skill metadata command rejects paths outside its plugin root", (t) => {
  const file = `${packageSkill}/SKILL.md`;
  const policyFile = `${packageSkill}/${policy}`;
  const escapes = ": path must resolve inside the plugin root.\n";
  for (const source of ["skills", packageSkill, file]) {
    const { root, run } = fixture(t);
    const outside = path.join(root, "../plugin-sibling");
    write(outside, file, skill());
    write(outside, policyFile, policyBody);
    const alias = path.join(root, source);
    mkdirSync(path.dirname(alias), { recursive: true });
    symlinkSync(path.join(outside, source), alias);
    if (source === file) {
      write(root, policyFile, policyBody);
    }
    run(
      source + escapes + (source === packageSkill ? policyFile + escapes : "")
    );
  }
});

await test("skill metadata command rejects unreadable linked skill files", (t) => {
  const { root, run } = fixture(t);
  write(root, `${packageSkill}/${policy}`, policyBody);
  const file = `${packageSkill}/SKILL.md`;
  const filename = path.join(root, file);
  symlinkSync("missing.md", filename);
  run(`${file}: ${missing}\n`);
  rmSync(filename);
  mkdirSync(filename);
  run(`${file}: ${missing}\n`);
});
