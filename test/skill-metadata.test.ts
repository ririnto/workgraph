import assert from "node:assert/strict";
import { mkdirSync, rmSync, symlinkSync } from "node:fs";
import path from "node:path";
import { suite, test } from "node:test";
import type { TestContext } from "node:test";

import { checkSkillContent } from "./checks/skill-metadata.ts";
import {
  assertCommand,
  copyRepositoryFiles,
  fixtureDirectory,
  runNode,
  writeFixtureFiles
} from "./fixtures/cli.ts";

const sample = "sample-skill";
const fields = `name: ${sample}\ndescription: Task.`;
const skill = (yaml = fields, body = "Run the sample task.\n") =>
  `---\n${yaml}\n---\n${body}`;
const namedSkill = (name: string) =>
  skill(`name: ${JSON.stringify(name)}\ndescription: Task.`);
const check = (content: string, diagnostic = "", directory = sample) => {
  assert.deepEqual(
    checkSkillContent(content, directory),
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
user-invocable: true`);
  check(content);
  check(`\uFEFF${content.replaceAll("\n", "\r\n")}`);
});

const wrongName = "name must match its parent directory.";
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
    check(skill(yaml), diagnostic, directory);
  }
  check(
    namedSkill(` ${sample} `),
    "name must not have leading or trailing whitespace."
  );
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
      check(skill(`${fields}\n${key}: ${value}`), `${key} must be ${type}.`);
    }
  }
});

await test("skill metadata preserves model and user invocation", () => {
  check(skill());
  check(
    skill(`${fields}\ndisable-model-invocation: true`),
    "omit disable-model-invocation to use the host default."
  );
  for (const value of ["true", "YES", "On", "1", '"true"']) {
    check(skill(`${fields}\nuser-invocable: ${value}`));
  }
  for (const value of ["false", "NO", "Off", "0", "null", "[]"]) {
    check(
      skill(`${fields}\nuser-invocable: ${value}`),
      "user-invocable must keep the skill user-invocable."
    );
  }
  check(
    skill(`${fields}\nhooks: { SessionStart: [] }`),
    "skill frontmatter must not register hooks."
  );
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
    ["name: *missing", 2],
    ["name: sample-skill\nname: different\ndescription: Task.", 3],
    [`${fields}\nmetadata:\n  key: one\n  key: two`, 6]
  ];
  for (const [yaml, line] of cases) {
    assert.deepEqual(
      checkSkillContent(skill(yaml), sample, "fixture/SKILL.md"),
      [`fixture/SKILL.md:${line}: ${invalidYaml}`]
    );
  }
  check(skill(undefined, " \n\t"), "skill body must contain text.");
  check(
    skill(
      `name: &name ${sample}\ndescription: Task.\nmetadata:\n  short: *name`
    )
  );
});

const policy = "agents/openai.yaml";
const policyBody = "policy:\n  allow_implicit_invocation: true\n";
const packageSkill = `skills/${sample}`;
const skillFile = `${packageSkill}/SKILL.md`;
const policyFile = `${packageSkill}/${policy}`;
const missing = "skill file must be readable.";
const entry = "test/checks/skill-metadata.ts";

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
  const run = async (
    diagnostics: readonly string[],
    count = 1,
    filename = source
  ) => {
    assertCommand(
      await runNode([filename]),
      diagnostics.length === 0
        ? `Validated ${count} skill metadata files.\n`
        : "",
      diagnostics.map((diagnostic) => `${diagnostic}\n`).join("")
    );
  };
  return { root, source, run };
};

await suite("skill metadata CLI", { concurrency: 2 }, async () => {
  await test("skill metadata CLI reports exact name and policy diagnostics and resolves its own checkout", async (t) => {
    const { root, source, run } = fixture(t);
    const alias = path.join(root, "check.ts");
    symlinkSync(source, alias);
    writeFixtureFiles(root, {
      [policyFile]: policyBody.trimEnd(),
      [skillFile]: atByteLimit(skill())
    });
    await run([], 1, alias);
    writeFixtureFiles(root, { [skillFile]: namedSkill("different") });
    rmSync(path.join(root, policyFile));
    writeFixtureFiles(root, { [`skills/absent-skill/${policy}`]: policyBody });
    const wrongPolicy = "policy.allow_implicit_invocation must be true.";
    const policies = [
      ["blocked", "policy:\n  allow_implicit_invocation: false", wrongPolicy],
      ["malformed", "policy: [", "policy file must contain valid YAML."],
      ["missing", "policy: {}", wrongPolicy]
    ];
    for (const [name, content] of policies) {
      writeFixtureFiles(root, {
        [`skills/${name}/SKILL.md`]: namedSkill(name),
        [`skills/${name}/${policy}`]: content
      });
    }
    await run([
      `skills/absent-skill/SKILL.md: ${missing}`,
      ...policies.map(
        ([name, , diagnostic]) => `skills/${name}/${policy}: ${diagnostic}`
      ),
      `${skillFile}: ${wrongName}`,
      `${policyFile}: policy file must be readable.`
    ]);
  });

  await test("skill metadata CLI keeps indented separators inside YAML block scalars", async (t) => {
    const { root, run } = fixture(t);
    const yaml = `name: ${sample}
description: |-
  Sample task.
  ---
  More details.`;
    writeFixtureFiles(root, {
      [policyFile]: policyBody,
      [skillFile]: skill(yaml)
    });
    await run([]);
    writeFixtureFiles(root, {
      [skillFile]: skill(`${yaml}\ncompatibility: false`)
    });
    await run([`${skillFile}: compatibility must be a non-empty string.`]);
    writeFixtureFiles(root, { [skillFile]: `---\n${yaml}\n` });
    await run([`${skillFile}: skill must start with closed YAML frontmatter.`]);
  });

  await test("skill metadata command validates internal links by their alias", async (t) => {
    const { root, run } = fixture(t);
    const bundled = "bundled/reference";
    writeFixtureFiles(root, {
      [`${bundled}/${policy}`]: policyBody,
      [`skills/ordinary/${policy}`]: policyBody,
      "skills/ordinary/SKILL.md": namedSkill("ordinary"),
      "bundled/notes.md": "Supporting notes.\n"
    });
    symlinkSync("../bundled/reference", path.join(root, packageSkill));
    symlinkSync("../bundled/notes.md", path.join(root, "skills/notes.md"));
    await run([`${skillFile}: ${missing}`]);
    writeFixtureFiles(root, { [`${bundled}/SKILL.md`]: skill() });
    await run([], 2);
    writeFixtureFiles(root, {
      [`${bundled}/SKILL.md`]: namedSkill("reference")
    });
    await run([`${skillFile}: ${wrongName}`]);
  });

  await test(
    "skill metadata command rejects paths outside its plugin root",
    { concurrency: 2 },
    async (t) => {
      const escapes = ": path must resolve inside the plugin root.";
      await Promise.all(
        (
          [
            ["skills", [`skills${escapes}`]],
            [
              packageSkill,
              [`${packageSkill}${escapes}`, `${policyFile}${escapes}`]
            ],
            [skillFile, [`${skillFile}${escapes}`]]
          ] as const
        ).map(async ([source, diagnostics]) => {
          await t.test(source, async (subtest) => {
            const { root, run } = fixture(subtest);
            const outside = path.join(root, "../plugin-sibling");
            writeFixtureFiles(outside, {
              [skillFile]: skill(),
              [policyFile]: policyBody
            });
            const alias = path.join(root, source);
            mkdirSync(path.dirname(alias), { recursive: true });
            symlinkSync(path.join(outside, source), alias);
            if (source === skillFile) {
              writeFixtureFiles(root, { [policyFile]: policyBody });
            }
            await run(diagnostics);
          });
        })
      );
    }
  );

  await test("skill metadata command rejects unreadable linked skill files", async (t) => {
    const { root, run } = fixture(t);
    writeFixtureFiles(root, { [policyFile]: policyBody });
    const filename = path.join(root, skillFile);
    symlinkSync("missing.md", filename);
    await run([`${skillFile}: ${missing}`]);
    rmSync(filename);
    mkdirSync(filename);
    await run([`${skillFile}: ${missing}`]);
  });
});
