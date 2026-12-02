import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { cp, mkdir, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { applyFixes } from "markdownlint";
import { lint } from "markdownlint/sync";

import noBoxDrawing from "../rules/no-box-drawing.ts";
import noEmDash from "../rules/no-em-dash.ts";
import noRelativeSkillLinks from "../rules/no-relative-skill-links.ts";
import proseFormat from "../rules/prose-format.ts";
import skillFrontmatter from "../rules/skill-frontmatter.ts";
import tableSeparators from "../rules/table-separators.ts";
import { fixtureDirectory } from "./fixtures/cli.ts";

const runMarkdownlint = (cwd: string, args: string[], timeout?: number) =>
  spawnSync(
    process.execPath,
    [
      path.resolve(
        import.meta.dirname,
        "../node_modules/markdownlint-cli2/markdownlint-cli2-bin.mjs"
      ),
      ...args
    ],
    { cwd, encoding: "utf-8", timeout }
  );

await test("prose formatting checks sentences and preserves Markdown syntax", () => {
  const source = [
    "# One sentence. Another sentence.",
    "",
    "First sentence. Second sentence.",
    "- First item. Second item.",
    "A clause; it must continue.",
    "",
    "One sentence per line.",
    "Another sentence with `one; two` and [a link](https://example.com/a;b).",
    "1. A numbered item with &amp; and a list of red; green; and blue.",
    "",
    "| Heading | Value |",
    "| --- | --- |",
    "| First. Second. | a; b |",
    "",
    "```sh",
    "if test; then run; fi",
    "```"
  ].join("\n");
  const errors =
    lint({
      config: { default: false, "docs/prose-format": true },
      customRules: [proseFormat],
      strings: { "input.md": source }
    })["input.md"] ?? [];
  assert.deepEqual(
    errors.map(({ lineNumber }) => lineNumber).toSorted((a, b) => a - b),
    [1, 3, 4, 5, 13]
  );
});

await test("the copied prose rule reports maintained fixtures through CLI2", async (t) => {
  const directory = fixtureDirectory(t, "workgraph-copied-prose-");
  const ruleDirectory = path.join(directory, "rules");
  const proseFixtures = path.join(
    import.meta.dirname,
    "../rules/fixtures/prose-format"
  );
  await mkdir(ruleDirectory);
  await cp(
    path.join(import.meta.dirname, "../.gitignore"),
    path.join(directory, ".gitignore")
  );
  await symlink(
    path.join(import.meta.dirname, "../node_modules"),
    path.join(directory, "node_modules"),
    "dir"
  );
  await cp(
    path.join(import.meta.dirname, "../rules/prose-format.ts"),
    path.join(ruleDirectory, "prose-format.ts")
  );
  await writeFile(
    path.join(directory, ".markdownlint-cli2.jsonc"),
    JSON.stringify({
      config: { default: false, "docs/prose-format": true },
      customRules: ["rules/prose-format.ts"],
      gitignore: true
    })
  );
  await Promise.all(
    ["valid", "invalid"].map(async (name) => {
      await cp(
        path.join(proseFixtures, `${name}.md.txt`),
        path.join(directory, `${name}.md`)
      );
    })
  );
  await writeFile(
    path.join(directory, "suppressed.md"),
    "<!-- markdownlint-disable docs/prose-format -->\n# First. Second.\n"
  );
  const valid = runMarkdownlint(
    directory,
    ["valid.md", "suppressed.md"],
    15_000
  );
  assert.ifError(valid.error);
  assert.equal(valid.status, 0, valid.stderr + valid.stdout);
  assert.equal(
    valid.stderr + valid.stdout,
    `markdownlint-cli2 v0.24.2 (markdownlint v0.42.2)
Finding: valid.md suppressed.md
Linting: 2 files
Summary: 0 issues in 0 files
`
  );
  const invalid = runMarkdownlint(directory, ["--fix", "invalid.md"], 15_000);
  assert.ifError(invalid.error);
  assert.equal(invalid.status, 1, invalid.stderr + invalid.stdout);
  assert.equal(
    invalid.stderr + invalid.stdout,
    `invalid.md:1 error docs/prose-format Prose sentences must be separated by source lines [Put each sentence on its own source line.]
invalid.md:3 error docs/prose-format Prose sentences must be separated by source lines [Put each sentence on its own source line.]
invalid.md:5 error docs/prose-format Prose sentences must be separated by source lines [Put each sentence on its own source line.]
invalid.md:7 error docs/prose-format Prose sentences must be separated by source lines [Do not join prose with semicolons.]
invalid.md:9 error docs/prose-format Prose sentences must be separated by source lines [Put each sentence on its own source line.]
invalid.md:12 error docs/prose-format Prose sentences must be separated by source lines [Put each sentence on its own source line.]
invalid.md:14 error docs/prose-format Prose sentences must be separated by source lines [Put each sentence on its own source line.]
invalid.md:16 error docs/prose-format Prose sentences must be separated by source lines [Do not join prose with semicolons.]
markdownlint-cli2 v0.24.2 (markdownlint v0.42.2)
Finding: invalid.md
Linting: 1 file
Summary: 8 issues in 1 file
`
  );
  assert.equal(
    readFileSync(path.join(directory, "invalid.md"), "utf-8"),
    readFileSync(path.join(proseFixtures, "invalid.md.txt"), "utf-8")
  );
});

await test("em-dash rule checks prose and preserves code, links, and attributed material", async (t) => {
  const source = [
    "# Heading — heading",
    "",
    "Prose — prose.",
    "- Item — item.",
    "",
    "| Header | Value |",
    "| --- | --- |",
    "| Prose — prose | Value |",
    "",
    "Use `a—b` and [link](https://example.com/a—b).",
    "",
    "```text",
    "a—b",
    "```"
  ].join("\n");
  const errors =
    lint({
      config: { default: false, "docs/no-em-dash": true },
      customRules: [noEmDash],
      strings: { "input.md": source }
    })["input.md"] ?? [];
  assert.deepEqual(
    errors
      .map(({ errorRange, lineNumber, ruleNames }) => ({
        errorRange,
        lineNumber,
        ruleNames
      }))
      .toSorted((left, right) => left.lineNumber - right.lineNumber),
    [
      { errorRange: [11, 1], lineNumber: 1, ruleNames: ["docs/no-em-dash"] },
      { errorRange: [7, 1], lineNumber: 3, ruleNames: ["docs/no-em-dash"] },
      { errorRange: [8, 1], lineNumber: 4, ruleNames: ["docs/no-em-dash"] },
      { errorRange: [9, 1], lineNumber: 8, ruleNames: ["docs/no-em-dash"] }
    ]
  );
  const cases = [
    {
      name: "preserves an inline quotation attributed by a linked source",
      filename: "docs/attributed-quote.md",
      source: "[Original source](https://example.com): “Imported — prose.”\n",
      expected: []
    },
    {
      name: "reports an authored quoted phrase without a source",
      filename: "docs/authored-quote.md",
      source: "An author says “Imported — prose.”\n",
      expected: [
        {
          errorRange: [26, 1],
          lineNumber: 1,
          ruleNames: ["docs/no-em-dash"]
        }
      ]
    },
    {
      name: "reports a quotation after escaped link syntax",
      filename: "docs/authored-quote.md",
      source: "\\[Original source](https://example.com): “Authored — prose.”\n",
      expected: [
        {
          errorRange: [52, 1],
          lineNumber: 1,
          ruleNames: ["docs/no-em-dash"]
        }
      ]
    },
    {
      name: "preserves frontmatter-marked generated prose",
      filename: "docs/generated-frontmatter.md",
      source: "---\ngenerated: true\n---\n\nImported — prose.\n",
      expected: []
    },
    {
      name: "reports authored prose when frontmatter is not generated",
      filename: "docs/authored-frontmatter.md",
      source: "---\ngenerated: false\n---\n\nAuthored — prose.\n",
      expected: [
        {
          errorRange: [10, 1],
          lineNumber: 5,
          ruleNames: ["docs/no-em-dash"]
        }
      ]
    },
    {
      name: "preserves prose below an early generated HTML marker",
      filename: "docs/generated-html.md",
      source: "<!-- Generated document -->\n\nImported — prose.\n",
      expected: []
    },
    {
      name: "reports prose when the generated HTML marker is late",
      filename: "docs/authored-late-marker.md",
      source:
        "Intro.\nLine two.\nLine three.\nLine four.\nLine five.\n<!-- Generated document -->\n\nAuthored — prose.\n",
      expected: [
        {
          errorRange: [10, 1],
          lineNumber: 8,
          ruleNames: ["docs/no-em-dash"]
        }
      ]
    },
    {
      name: "preserves license-file prose",
      filename: "LICENSE.md",
      source: "Imported — prose.\n",
      expected: []
    },
    {
      name: "preserves LICENCE prose",
      filename: "LICENCE",
      source: "Imported — prose.\n",
      expected: []
    },
    {
      name: "preserves COPYING prose",
      filename: "COPYING",
      source: "Imported — prose.\n",
      expected: []
    },
    {
      name: "reports prose in a non-license filename",
      filename: "docs/licensing.md",
      source: "Authored — prose.\n",
      expected: [
        {
          errorRange: [10, 1],
          lineNumber: 1,
          ruleNames: ["docs/no-em-dash"]
        }
      ]
    }
  ];
  await Promise.all(
    cases.map(
      async ({ expected, filename: caseFilename, name, source: input }) => {
        await t.test(name, () => {
          const findings =
            lint({
              config: { default: false, "docs/no-em-dash": true },
              customRules: [noEmDash],
              strings: { [caseFilename]: input }
            })[caseFilename] ?? [];
          assert.deepEqual(
            findings.map(({ errorRange, lineNumber, ruleNames }) => ({
              errorRange,
              lineNumber,
              ruleNames
            })),
            expected
          );
        });
      }
    )
  );
});

await test("skill links preserve bundled links and flag external relative targets", async (t) => {
  const filename = "skills/sample/references/guide.md";
  const errors =
    lint({
      config: { default: false, "docs/no-relative-skill-links": true },
      customRules: [noRelativeSkillLinks],
      strings: {
        [filename]: [
          "# Guide",
          "",
          "[Bundled](../SKILL.md#usage)",
          "[External](https://example.com/skills/another/SKILL.md)",
          "[Outside](../../../examples/skill/%53KILL.md?view=1)",
          "",
          "[outside]: ../../../examples/other/SKILL.md",
          "",
          "> [Quoted](../../../examples/quoted/SKILL.md)",
          "",
          "> [!NOTE]",
          "> [Alert](../../../examples/alert/SKILL.md)"
        ].join("\n")
      }
    })[filename] ?? [];
  assert.deepEqual(
    errors.map(({ lineNumber, ruleNames }) => ({ lineNumber, ruleNames })),
    [
      { lineNumber: 5, ruleNames: ["docs/no-relative-skill-links"] },
      { lineNumber: 7, ruleNames: ["docs/no-relative-skill-links"] },
      { lineNumber: 12, ruleNames: ["docs/no-relative-skill-links"] }
    ]
  );
  const cases = [
    {
      name: "reports an authored relative link with an escaped skill destination",
      filename: "docs/guide.md",
      source: "[Outside](../examples/other/SKILL\\.md)\n",
      expected: [{ lineNumber: 1, ruleNames: ["docs/no-relative-skill-links"] }]
    },
    {
      name: "reports an escaped relative skill destination in a link definition",
      filename: "docs/guide.md",
      source:
        "[Outside][outside]\n\n[outside]: <../examples/other/SKILL\\.md>\n",
      expected: [{ lineNumber: 3, ruleNames: ["docs/no-relative-skill-links"] }]
    },
    {
      name: "preserves an escaped link to a bundled skill",
      filename: "skills/sample/references/guide.md",
      source: "[Bundled](../SKILL\\.md#usage)\n",
      expected: []
    },
    {
      name: "preserves an escaped skill destination in a code example",
      filename: "docs/guide.md",
      source: "~~~markdown\n[Outside](../examples/other/SKILL\\.md)\n~~~\n",
      expected: []
    },
    {
      name: "preserves a linked-source quotation with an escaped skill destination",
      filename: "docs/guide.md",
      source:
        "[Original source](https://example.com): “Read [outside](../examples/other/SKILL\\.md).”\n",
      expected: []
    },
    {
      name: "preserves a linked-source quotation with a relative skill link",
      filename: "skills/sample/references/guide.md",
      source:
        "[Original source](https://example.com): “Read [outside](../../../examples/quoted/SKILL.md).”\n",
      expected: []
    },
    {
      name: "reports an authored quotation with a relative skill link",
      filename: "skills/sample/references/guide.md",
      source:
        "An author says “Read [outside](../../../examples/quoted/SKILL.md).”\n",
      expected: [{ lineNumber: 1, ruleNames: ["docs/no-relative-skill-links"] }]
    },
    {
      name: "reports a relative skill link after malformed attribution",
      filename: "skills/sample/references/guide.md",
      source:
        "[Original source](invalid destination): “Read [outside](../../../examples/quoted/SKILL.md).”\n",
      expected: [{ lineNumber: 1, ruleNames: ["docs/no-relative-skill-links"] }]
    },
    {
      name: "preserves a relative skill link in generated frontmatter content",
      filename: "docs/generated-frontmatter.md",
      source:
        "---\ngenerated: true\n---\n\n[Outside](../examples/other/SKILL.md)\n",
      expected: []
    },
    {
      name: "reports a relative skill link when frontmatter is not generated",
      filename: "docs/authored-frontmatter.md",
      source:
        "---\ngenerated: false\n---\n\n[Outside](../examples/other/SKILL.md)\n",
      expected: [{ lineNumber: 5, ruleNames: ["docs/no-relative-skill-links"] }]
    },
    {
      name: "preserves a relative skill link in an early generated document",
      filename: "docs/generated-html.md",
      source:
        "<!-- Generated document -->\n\n[Outside](../examples/other/SKILL.md)\n",
      expected: []
    },
    {
      name: "reports a relative skill link when the generated marker is late",
      filename: "docs/authored-late-marker.md",
      source:
        "Intro.\nLine two.\nLine three.\nLine four.\nLine five.\n<!-- Generated document -->\n\n[Outside](../examples/other/SKILL.md)\n",
      expected: [{ lineNumber: 8, ruleNames: ["docs/no-relative-skill-links"] }]
    },
    {
      name: "preserves a relative skill link in a license file",
      filename: "LICENSE.md",
      source: "[Outside](examples/other/SKILL.md)\n",
      expected: []
    },
    {
      name: "preserves a relative skill link in LICENCE",
      filename: "LICENCE",
      source: "[Outside](examples/other/SKILL.md)\n",
      expected: []
    },
    {
      name: "preserves a relative skill link in COPYING",
      filename: "COPYING",
      source: "[Outside](examples/other/SKILL.md)\n",
      expected: []
    },
    {
      name: "reports a relative skill link in a non-license filename",
      filename: "docs/licensing.md",
      source: "[Outside](../examples/other/SKILL.md)\n",
      expected: [{ lineNumber: 1, ruleNames: ["docs/no-relative-skill-links"] }]
    }
  ];
  await Promise.all(
    cases.map(
      async ({ expected, filename: caseFilename, name, source: input }) => {
        await t.test(name, () => {
          const findings =
            lint({
              config: {
                default: false,
                "docs/no-relative-skill-links": true
              },
              customRules: [noRelativeSkillLinks],
              strings: { [caseFilename]: input }
            })[caseFilename] ?? [];
          assert.deepEqual(
            findings.map(({ lineNumber, ruleNames }) => ({
              lineNumber,
              ruleNames
            })),
            expected
          );
        });
      }
    )
  );
});

await test("skill frontmatter validates bundled YAML mappings with no fix", () => {
  const errors = lint({
    config: { default: false, "docs/skill-frontmatter": true },
    customRules: [skillFrontmatter],
    strings: {
      "examples/outside/SKILL.md": "# External example\n",
      "skills/alias/SKILL.md":
        "---\nname: &name alias\nmetadata:\n  short: *name\n---\n# Alias\n",
      "skills/duplicate/SKILL.md":
        "---\nname: duplicate\nname: other\n---\n# Duplicate\n",
      "skills/missing/SKILL.md": "# Missing\n",
      "skills/sequence/SKILL.md": "---\n- sequence\n---\n# Sequence\n",
      "skills/unresolved/SKILL.md": "---\nname: *missing\n---\n# Unresolved\n"
    }
  });
  assert.deepEqual(
    Object.entries(errors).map(([name, findings]) => [
      name,
      findings.map(({ errorDetail, fixInfo, lineNumber }) => [
        lineNumber,
        errorDetail,
        fixInfo
      ])
    ]),
    [
      ["examples/outside/SKILL.md", []],
      ["skills/alias/SKILL.md", []],
      [
        "skills/duplicate/SKILL.md",
        [[3, "Expected valid YAML with unique keys and defined aliases.", null]]
      ],
      ["skills/missing/SKILL.md", [[1, "Expected YAML frontmatter.", null]]],
      ["skills/sequence/SKILL.md", [[1, "Expected a YAML mapping.", null]]],
      [
        "skills/unresolved/SKILL.md",
        [[2, "Expected valid YAML with unique keys and defined aliases.", null]]
      ]
    ]
  );
});

await test("table separator traversal handles deeply nested blockquotes", () => {
  const quote = "> ".repeat(2000);
  const source = [
    `${quote}| Header | Value |`,
    `${quote}| --- | --- |`,
    `${quote}| one | two |`
  ].join("\n");
  assert.deepEqual(
    lint({
      config: { default: false, "docs/table-separators": true },
      customRules: [tableSeparators],
      strings: { "input.md": source }
    })["input.md"] ?? [],
    []
  );
});

await test("table separator diagnostics retain fix information and protect original documents", async (t) => {
  const source = "| Left | Right |\n| -- | ----: |\n| one | two |\n";
  const errors =
    lint({
      config: { default: false, "docs/table-separators": true },
      customRules: [tableSeparators],
      strings: { "input.md": source }
    })["input.md"] ?? [];
  assert.equal(errors.length, 2);
  assert.deepEqual(
    errors.map(
      ({ errorDetail, errorRange, fixInfo, lineNumber, ruleNames }) => ({
        detail: errorDetail,
        fixInfo,
        lineNumber,
        range: errorRange,
        ruleNames
      })
    ),
    [
      {
        detail: "Separator cell 1 must use exactly ---.",
        fixInfo: { deleteCount: 2, editColumn: 3, insertText: "---" },
        lineNumber: 2,
        range: [3, 2],
        ruleNames: ["docs/table-separators"]
      },
      {
        detail: "Separator cell 2 must use exactly ---.",
        fixInfo: { deleteCount: 4, editColumn: 8, insertText: "---" },
        lineNumber: 2,
        range: [8, 4],
        ruleNames: ["docs/table-separators"]
      }
    ]
  );
  const cases = [
    {
      name: "preserves a malformed separator in generated frontmatter content",
      filename: "docs/generated-frontmatter.md",
      source:
        "---\ngenerated: true\n---\n\n| Left | Right |\n| -- | --- |\n| one | two |\n",
      expected: []
    },
    {
      name: "reports a malformed separator when frontmatter is not generated",
      filename: "docs/authored-frontmatter.md",
      source:
        "---\ngenerated: false\n---\n\n| Left | Right |\n| -- | --- |\n| one | two |\n",
      expected: [
        {
          detail: "Separator cell 1 must use exactly ---.",
          fixInfo: { deleteCount: 2, editColumn: 3, insertText: "---" },
          lineNumber: 6,
          range: [3, 2],
          ruleNames: ["docs/table-separators"]
        }
      ]
    },
    {
      name: "preserves a malformed separator below an early generated HTML marker",
      filename: "docs/generated-html.md",
      source:
        "<!-- Generated document -->\n\n| Left | Right |\n| -- | --- |\n| one | two |\n",
      expected: []
    },
    {
      name: "reports a malformed separator when the generated HTML marker is late",
      filename: "docs/authored-late-marker.md",
      source:
        "Intro.\nLine two.\nLine three.\nLine four.\nLine five.\n<!-- Generated document -->\n\n| Left | Right |\n| -- | --- |\n| one | two |\n",
      expected: [
        {
          detail: "Separator cell 1 must use exactly ---.",
          fixInfo: { deleteCount: 2, editColumn: 3, insertText: "---" },
          lineNumber: 9,
          range: [3, 2],
          ruleNames: ["docs/table-separators"]
        }
      ]
    },
    {
      name: "preserves a malformed separator in a license file",
      filename: "LICENSE.md",
      source: "| Left | Right |\n| -- | --- |\n| one | two |\n",
      expected: []
    },
    {
      name: "preserves a malformed separator in LICENCE",
      filename: "LICENCE",
      source: "| Left | Right |\n| -- | --- |\n| one | two |\n",
      expected: []
    },
    {
      name: "preserves a malformed separator in COPYING",
      filename: "COPYING",
      source: "| Left | Right |\n| -- | --- |\n| one | two |\n",
      expected: []
    },
    {
      name: "reports a malformed separator in a non-license filename",
      filename: "docs/licensing.md",
      source: "| Left | Right |\n| -- | --- |\n| one | two |\n",
      expected: [
        {
          detail: "Separator cell 1 must use exactly ---.",
          fixInfo: { deleteCount: 2, editColumn: 3, insertText: "---" },
          lineNumber: 2,
          range: [3, 2],
          ruleNames: ["docs/table-separators"]
        }
      ]
    }
  ];
  await Promise.all(
    cases.map(
      async ({ expected, filename: caseFilename, name, source: input }) => {
        await t.test(name, () => {
          const findings =
            lint({
              config: { default: false, "docs/table-separators": true },
              customRules: [tableSeparators],
              strings: { [caseFilename]: input }
            })[caseFilename] ?? [];
          assert.deepEqual(
            findings.map(
              ({
                errorDetail,
                errorRange,
                fixInfo,
                lineNumber,
                ruleNames
              }) => ({
                detail: errorDetail,
                fixInfo,
                lineNumber,
                range: errorRange,
                ruleNames
              })
            ),
            expected
          );
        });
      }
    )
  );
});

await test("reports the first box character and accepts an ASCII tree", () => {
  const markdown =
    "```text\n+-- root\n|   child\n\u{1F600} \u2500\u257F\n```\n";
  const { markdown: errors = [] } = lint({
    config: { default: false, "docs/no-box-drawing": true },
    customRules: [noBoxDrawing],
    strings: { markdown }
  });
  assert.deepEqual(
    errors.map(({ errorRange, fixInfo, lineNumber, ruleNames }) => ({
      errorRange,
      fixInfo,
      lineNumber,
      ruleNames
    })),
    [
      {
        errorRange: [4, 1],
        fixInfo: null,
        lineNumber: 4,
        ruleNames: ["docs/no-box-drawing"]
      }
    ]
  );
  assert.equal(applyFixes(markdown, errors), markdown);
});

await test("box drawing rule covers all Markdown with first UTF-16 match and no fix", async (t) => {
  const root = path.resolve(import.meta.dirname, "..");
  const directory = fixtureDirectory(t, "workgraph-box-drawing-");
  const boxCharacters = Array.from({ length: 128 }, (_, index) =>
    String.fromCodePoint(0x25_00 + index)
  );
  const markdown = `# Fixture\n\n😀 ${boxCharacters.join("")}\r\ntext\u257F\n${boxCharacters.join("\n")}\n\n\`\`\`text\n😀 \u257F\n\`\`\`\n`;
  await cp(
    path.join(root, ".markdownlint-cli2.jsonc"),
    path.join(directory, ".markdownlint-cli2.jsonc")
  );
  await cp(path.join(root, "rules"), path.join(directory, "rules"), {
    recursive: true
  });
  await symlink(
    path.join(root, "node_modules"),
    path.join(directory, "node_modules")
  );
  await writeFile(path.join(directory, "fixture.md"), markdown);
  const result = runMarkdownlint(
    directory,
    ["--no-globs", "fixture.md"],
    30_000
  );
  assert.ifError(result.error);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  const diagnostics = `${result.stdout}${result.stderr}`;
  assert.deepEqual(
    [
      ...diagnostics.matchAll(
        /fixture\.md:(?<line>\d+):(?<column>\d+) error docs\/no-box-drawing /gu
      )
    ].map(({ groups }) => {
      assert.ok(groups);
      return [Number(groups.line), Number(groups.column)];
    }),
    [
      [3, 4],
      [4, 5],
      ...Array.from({ length: 128 }, (_, index) => [index + 5, 1]),
      [135, 4]
    ]
  );
  const fixed = runMarkdownlint(
    directory,
    ["--no-globs", "fixture.md", "--fix"],
    30_000
  );
  assert.ifError(fixed.error);
  assert.equal(fixed.status, 1, fixed.stdout + fixed.stderr);
  assert.equal(
    readFileSync(path.join(directory, "fixture.md"), "utf-8"),
    markdown
  );
});

await test("local Markdown comments config checks hidden notes and preserves literals and markers", async (t) => {
  const root = path.resolve(import.meta.dirname, "..");
  const directory = fixtureDirectory(t, "markdown-comments-");
  const assets = path.join(root, "skills/development/assets/markdown");
  await mkdir(path.join(directory, "rules"));
  await mkdir(path.join(directory, "node_modules"));
  await Promise.all([
    cp(
      path.join(assets, "rules/comments.ts"),
      path.join(directory, "rules/comments.ts")
    ),
    writeFile(
      path.join(directory, "node_modules/ignored.md"),
      "# Dependency\n\n<!-- Ignore this dependency file. -->\n"
    ),
    writeFile(
      path.join(directory, "rejected.md"),
      [
        "# Rejected",
        "",
        "<!-- Copyright workaround needed. -->",
        "",
        "A hidden <!-- dead --> path.",
        "",
        "> <!-- Old",
        "> branch. -->",
        "",
        "[//]: # (Hidden note)",
        ""
      ].join("\n")
    ),
    writeFile(
      path.join(directory, "accepted.md"),
      [
        "# Accepted",
        "",
        "<!-- SPDX-License-Identifier: MIT -->",
        "",
        "<!-- SPDX-FileCopyrightText: 2026 Example Authors -->",
        "",
        "<!-- Copyright (C) Example Authors -->",
        "",
        "<!-- © 2026 Example Authors -->",
        "",
        "<!--",
        "Copyright 2026 Example Authors",
        "-->",
        "",
        "<!-- markdownlint-disable-next-line line-length -->",
        "Example: `<!-- inline example -->`.",
        "",
        "```html",
        "<!-- fenced example -->",
        "```",
        ""
      ].join("\n")
    )
  ]);
  const config: unknown = JSON.parse(
    readFileSync(path.join(assets, ".markdownlint-cli2.jsonc"), "utf-8")
  );
  assert.ok(
    config !== null &&
      typeof config === "object" &&
      !Array.isArray(config) &&
      "config" in config
  );
  assert.ok(
    config.config !== null &&
      typeof config.config === "object" &&
      !Array.isArray(config.config)
  );
  const hiddenDiagnostics = [
    ["rejected.md:3", "error", "comments/no-hidden-notes"],
    ["rejected.md:5", "error", "comments/no-hidden-notes"],
    ["rejected.md:7", "error", "comments/no-hidden-notes"]
  ];
  const linkDiagnostic = [
    "rejected.md:10:1",
    "error",
    "MD053/link-image-reference-definitions"
  ];
  const acceptedFile = path.join(directory, "accepted.md");
  const rejectedFile = path.join(directory, "rejected.md");
  const acceptedBytes = readFileSync(acceptedFile);
  const rejectedBytes = readFileSync(rejectedFile);
  for (const [settings, expected] of [
    [config.config, [...hiddenDiagnostics, linkDiagnostic]],
    [
      { ...config.config, "link-image-reference-definitions": false },
      hiddenDiagnostics
    ],
    [{ ...config.config, "comments/no-hidden-notes": false }, [linkDiagnostic]]
  ]) {
    writeFileSync(
      path.join(directory, ".markdownlint-cli2.jsonc"),
      JSON.stringify({ ...config, config: settings })
    );
    const accepted = runMarkdownlint(directory, ["--no-globs", "accepted.md"]);
    assert.ifError(accepted.error);
    assert.equal(accepted.status, 0, accepted.stderr);
    const rejected = runMarkdownlint(directory, []);
    assert.ifError(rejected.error);
    assert.equal(rejected.status, 1, rejected.stderr);
    assert.deepEqual(
      rejected.stderr
        .trim()
        .split("\n")
        .map((line) => line.split(" ").slice(0, 3)),
      expected
    );
    assert.deepEqual(readFileSync(acceptedFile), acceptedBytes);
    assert.deepEqual(readFileSync(rejectedFile), rejectedBytes);
  }
});
