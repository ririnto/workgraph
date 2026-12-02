import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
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
import { fileURLToPath } from "node:url";

import { validateSkillContent } from "../scripts/skill-metadata.ts";

const skillContent = (
  fields = "name: sample-skill\ndescription: Use for the sample task.\ndisable-model-invocation: true",
  body = "Run the sample task.\n"
) => `---\n${fields}\n---\n${body}`;

/**
 * @param t Test lifecycle.
 * @returns Relocated validator and plugin root.
 */
const metadataFixture = (
  t: TestContext
): { entrypoint: string; root: string } => {
  const temporary = mkdtempSync(
    path.join(tmpdir(), "workgraph-skill-metadata-")
  );
  t.after(() => {
    rmSync(temporary, { force: true, recursive: true });
  });
  const root = path.join(temporary, "plugin");
  const source = fileURLToPath(
    new URL("../scripts/skill-metadata.ts", import.meta.url)
  );
  const entrypoint = path.join(root, "scripts/skill-metadata.ts");
  mkdirSync(path.dirname(entrypoint), { recursive: true });
  cpSync(source, entrypoint);
  symlinkSync(
    fileURLToPath(new URL("../node_modules", import.meta.url)),
    path.join(root, "node_modules")
  );
  return { entrypoint, root };
};

/**
 * @param filename Entrypoint.
 * @param diagnostic Expected stderr.
 * @param count Expected skill count.
 */
const assertMetadataCommand = (
  filename: string,
  diagnostic = "",
  count = 1
) => {
  const result = spawnSync(process.execPath, [filename], {
    cwd: tmpdir(),
    encoding: "utf-8",
    timeout: 5000
  });
  assert.ifError(result.error);
  assert.equal(result.status, diagnostic === "" ? 0 : 1, result.stderr);
  assert.equal(result.stderr, diagnostic);
  assert.equal(
    result.stdout,
    diagnostic === "" ? `Validated ${count} skill metadata files.\n` : ""
  );
};

const policyContent = "policy:\n  allow_implicit_invocation: false\n";
const missingSkill = "skill file must be readable.";
const wrongName = "name must match its parent directory.";
const sampleFields = "name: sample-skill\ndescription: Task.";
const disabled = "disable-model-invocation: true";
const namedSkill = (name: string) =>
  skillContent(
    `name: ${JSON.stringify(name)}\ndescription: Task.\n${disabled}`
  );

const writePolicy = (directory: string) => {
  mkdirSync(path.join(directory, "agents"), { recursive: true });
  writeFileSync(path.join(directory, "agents/openai.yaml"), policyContent);
};

const assertMetadataCases = (
  entrypoint: string,
  filename: string,
  source: string,
  cases: [string | null, string][],
  count = 1
) => {
  for (const [content, diagnostic] of cases) {
    if (content !== null) {
      writeFileSync(filename, content);
    }
    assertMetadataCommand(
      entrypoint,
      diagnostic && `${source}: ${diagnostic}\n`,
      count
    );
  }
};

await test("skill metadata accepts standard fields and host extensions", () => {
  const content = skillContent(`name: sample-skill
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
disable-model-invocation: true
user-invocable: true`);
  assert.deepEqual(validateSkillContent(content, "sample-skill"), []);
  assert.deepEqual(
    validateSkillContent(
      `\uFEFF${content.replaceAll("\n", "\r\n")}`,
      "sample-skill"
    ),
    []
  );
});

await test("skill metadata checks required fields and directory identity", () => {
  for (const [fields, directory, diagnostic] of [
    ["description: Task.", "sample-skill", "name must be a non-empty string."],
    [
      "name: sample-skill",
      "sample-skill",
      "description must be a non-empty string."
    ],
    [
      "name: 123\ndescription: Task.",
      "123",
      "name must be a non-empty string."
    ],
    [
      "name: sample-skill\ndescription: false",
      "sample-skill",
      "description must be a non-empty string."
    ],
    [
      "name: sample-skill\ndescription: '  '",
      "sample-skill",
      "description must be a non-empty string."
    ],
    [
      "name: sample-skill\ndescription: Task.",
      "different",
      "name must match its parent directory."
    ],
    ["name: Sample\ndescription: Task.", "Sample", "name must be lowercase."],
    ["name: НАВЫК\ndescription: Task.", "НАВЫК", "name must be lowercase."]
  ]) {
    assert.deepEqual(
      validateSkillContent(
        skillContent(`${fields}\ndisable-model-invocation: true`),
        directory
      ),
      [`<skill>: ${diagnostic}`]
    );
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
    const errors = validateSkillContent(
      skillContent(
        `name: ${JSON.stringify(name)}\ndescription: Task.\ndisable-model-invocation: true`
      ),
      name
    );
    assert.deepEqual(errors, [
      "<skill>: name must contain letters or numbers separated by single hyphens."
    ]);
  }
});

await test("skill metadata counts and normalizes Unicode characters", () => {
  for (const [name, directory] of [
    ["技能", "技能"],
    ["мой-навык", "мой-навык"],
    ["cafe\u0301", "café"],
    ["ｓａｍｐｌｅ", "sample"],
    ["𐐨".repeat(64), "𐐨".repeat(64)]
  ]) {
    assert.deepEqual(
      validateSkillContent(
        skillContent(
          `name: ${name}\ndescription: Task.\ndisable-model-invocation: true`
        ),
        directory
      ),
      []
    );
  }
  const boundaries: [string, number, string, string][] = [
    ["name", 64, "𐐨", "𐐨".repeat(64)],
    ["description", 1024, "😀", "sample-skill"],
    ["compatibility", 500, "😀", "sample-skill"]
  ];
  for (const [key, limit, value, directory] of boundaries) {
    const defaults = {
      description: "Use for the sample task.",
      "disable-model-invocation": true,
      name: directory
    };
    const fields: Record<string, string | boolean> = {
      ...defaults,
      [key]: value.repeat(limit)
    };
    assert.deepEqual(
      validateSkillContent(skillContent(JSON.stringify(fields)), directory),
      []
    );
    fields[key] = value.repeat(limit + 1);
    assert.deepEqual(
      validateSkillContent(
        skillContent(JSON.stringify(fields)),
        key === "name" ? value.repeat(limit + 1) : directory
      ),
      [`<skill>: ${key} must contain at most ${limit} characters.`]
    );
  }
});

await test("portable skill prompts fit Codex's complete-file byte budget", () => {
  const source = skillContent();
  const boundary = source + "x".repeat(8000 - source.length);
  const unicodeBoundary = `${boundary.slice(0, -2)}é`;
  for (const content of [boundary, unicodeBoundary]) {
    assert.deepEqual(validateSkillContent(content, "sample-skill"), []);
  }
  for (const content of [
    `${boundary}x`,
    `${unicodeBoundary}x`,
    `\uFEFF${boundary}`,
    boundary.replaceAll("\n", "\r\n")
  ]) {
    assert.deepEqual(validateSkillContent(content, "sample-skill"), [
      "<skill>: complete file must fit Codex's 8000-byte portable skill prompt limit."
    ]);
  }
});

await test("skill metadata rejects invalid optional field types", () => {
  for (const [extra, diagnostic] of [
    ["compatibility: false", "compatibility must be a non-empty string."],
    ["compatibility: ''", "compatibility must be a non-empty string."],
    ["license: null", "license must be a string."],
    ["allowed-tools:\n  - Read", "allowed-tools must be a string."],
    ["metadata: []", "metadata must be a mapping with string values."],
    ["metadata: 2026-10-30", "metadata must be a mapping with string values."],
    [
      "metadata:\n  version: 1",
      "metadata must be a mapping with string values."
    ],
    [
      "metadata:\n  nested:\n    value: text",
      "metadata must be a mapping with string values."
    ]
  ]) {
    const content = skillContent(`${sampleFields}\n${disabled}\n${extra}`);
    assert.deepEqual(validateSkillContent(content, "sample-skill"), [
      `<skill>: ${diagnostic}`
    ]);
  }
});

await test("skill metadata blocks model invocation and keeps user invocation on", () => {
  for (const [key, diagnostic] of [
    ["disable-model-invocation", "must be true."],
    ["user-invocable", "must keep the skill user-invocable."]
  ]) {
    const requiredFields =
      key === "user-invocable" ? `${sampleFields}\n${disabled}` : sampleFields;
    for (const { values, expected } of [
      { values: ["true", "YES", "On", "1", '"true"'], expected: [] },
      {
        values: ["false", "NO", "Off", "0", "null", "[]"],
        expected: [`<skill>: ${key} ${diagnostic}`]
      }
    ]) {
      for (const value of values) {
        assert.deepEqual(
          validateSkillContent(
            skillContent(`${requiredFields}\n${key}: ${value}`),
            "sample-skill"
          ),
          expected
        );
      }
    }
  }
  assert.deepEqual(
    validateSkillContent(skillContent(sampleFields), "sample-skill"),
    ["<skill>: disable-model-invocation must be true."]
  );
});

await test("skill metadata rejects malformed frontmatter and empty bodies", () => {
  for (const content of [
    "name: sample-skill\ndescription: Task.\n",
    "---\nname: sample-skill\ndescription: Task.\n",
    "\n---\nname: sample-skill\n---\nBody.\n"
  ]) {
    assert.deepEqual(validateSkillContent(content, "sample-skill"), [
      "<skill>: skill must start with closed YAML frontmatter."
    ]);
  }
  assert.deepEqual(validateSkillContent(skillContent(""), "sample-skill"), [
    "<skill>: frontmatter must contain valid YAML."
  ]);
  for (const fields of ["[]", "2026-10-30", "- item"]) {
    assert.deepEqual(
      validateSkillContent(skillContent(fields), "sample-skill"),
      ["<skill>: frontmatter must be a YAML mapping."]
    );
  }
  const invalidYaml: [string, number][] = [
    ["name: [", 2],
    ["name: sample-skill\nname: different\ndescription: Task.", 3],
    [
      "name: sample-skill\ndescription: Task.\nmetadata:\n  key: one\n  key: two",
      6
    ]
  ];
  for (const [fields, line] of invalidYaml) {
    const errors = validateSkillContent(
      skillContent(fields),
      "sample-skill",
      "fixture/SKILL.md"
    );
    assert.deepEqual(errors, [
      `fixture/SKILL.md:${line}: frontmatter must contain valid YAML.`
    ]);
  }
  assert.deepEqual(
    validateSkillContent(skillContent(undefined, " \n\t"), "sample-skill"),
    ["<skill>: skill body must contain text."]
  );
});

await test("skill metadata command resolves its own checkout", (t) => {
  const { entrypoint, root } = metadataFixture(t);
  const directory = path.join(root, "skills/sample-skill");
  writePolicy(directory);
  const alias = path.join(root, "validate.ts");
  symlinkSync(entrypoint, alias, "file");
  assertMetadataCases(
    entrypoint,
    path.join(directory, "SKILL.md"),
    "skills/sample-skill/SKILL.md",
    [
      [null, missingSkill],
      [namedSkill("different"), wrongName],
      ...[" sample-skill", "sample-skill ", " sample-skill "].map(
        (name): [string, string] => [
          namedSkill(name),
          "name must not have leading or trailing whitespace."
        ]
      ),
      [skillContent(), ""]
    ]
  );
  assertMetadataCommand(alias);
});

await test("skill metadata command requires a Codex invocation policy", (t) => {
  const { entrypoint, root } = metadataFixture(t);
  const directory = path.join(root, "skills/sample-skill");
  mkdirSync(path.join(directory, "agents"), { recursive: true });
  writeFileSync(path.join(directory, "SKILL.md"), skillContent());
  const policy = path.join(directory, "agents/openai.yaml");
  assertMetadataCases(
    entrypoint,
    policy,
    "skills/sample-skill/agents/openai.yaml",
    [
      [null, "policy file must be readable."],
      ["policy: [", "policy file must contain valid YAML."],
      ["policy: {}", "policy.allow_implicit_invocation must be false."],
      [
        "policy:\n  allow_implicit_invocation: true",
        "policy.allow_implicit_invocation must be false."
      ],
      [policyContent.trimEnd(), ""]
    ]
  );
});

await test("skill metadata command validates internal links by their alias", (t) => {
  const { entrypoint, root } = metadataFixture(t);
  const directory = path.join(root, "bundled/reference");
  const ordinary = path.join(root, "skills/ordinary");
  writePolicy(directory);
  writePolicy(ordinary);
  writeFileSync(path.join(ordinary, "SKILL.md"), namedSkill("ordinary"));
  symlinkSync("../bundled/reference", path.join(root, "skills/sample-skill"));
  writeFileSync(path.join(root, "bundled/notes.md"), "Supporting notes.\n");
  symlinkSync("../bundled/notes.md", path.join(root, "skills/notes.md"));
  assertMetadataCases(
    entrypoint,
    path.join(directory, "SKILL.md"),
    "skills/sample-skill/SKILL.md",
    [
      [null, missingSkill],
      [skillContent(), ""],
      [namedSkill("reference"), wrongName]
    ],
    2
  );
});

await test("skill metadata command rejects paths outside its plugin root", (t) => {
  for (const source of [
    "skills",
    "skills/sample-skill",
    "skills/sample-skill/SKILL.md"
  ]) {
    const { entrypoint, root } = metadataFixture(t);
    const outside = path.join(root, "../plugin-sibling");
    const target = path.join(outside, source);
    const directory = path.join(outside, "skills/sample-skill");
    writePolicy(directory);
    writeFileSync(path.join(directory, "SKILL.md"), skillContent());
    const alias = path.join(root, source);
    mkdirSync(path.dirname(alias), { recursive: true });
    symlinkSync(target, alias);
    if (source.endsWith("SKILL.md")) {
      writePolicy(path.join(root, "skills/sample-skill"));
    }
    assertMetadataCommand(
      entrypoint,
      `${source}: path must resolve inside the plugin root.\n${source === "skills/sample-skill" ? "skills/sample-skill/agents/openai.yaml: path must resolve inside the plugin root.\n" : ""}`
    );
  }
});

await test("skill metadata command rejects unreadable linked skill files", (t) => {
  const { entrypoint, root } = metadataFixture(t);
  const directory = path.join(root, "skills/sample-skill");
  writePolicy(directory);
  const filename = path.join(directory, "SKILL.md");
  symlinkSync("missing.md", filename);
  const diagnostic = `skills/sample-skill/SKILL.md: ${missingSkill}\n`;
  assertMetadataCommand(entrypoint, diagnostic);
  rmSync(filename);
  mkdirSync(filename);
  assertMetadataCommand(entrypoint, diagnostic);
});
