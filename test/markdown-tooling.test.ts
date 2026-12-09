import assert from "node:assert/strict";
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { applyFixes } from "markdownlint";
import type { LintError, Rule } from "markdownlint";
import { lint } from "markdownlint/sync";

import instructionBoundaries from "../rules/instruction-boundaries.ts";
import noBoxDrawing from "../rules/no-box-drawing.ts";
import noEmDash from "../rules/no-em-dash.ts";
import noRelativeSkillLinks from "../rules/no-relative-skill-links.ts";
import proseFormat from "../rules/prose-format.ts";
import skillFrontmatter from "../rules/skill-frontmatter.ts";
import tableSeparators from "../rules/table-separators.ts";
import comments from "../skills/development/assets/markdown/rules/comments.ts";
import {
  assertCommand,
  copyRepositoryFiles,
  fixtureDirectory,
  runNode
} from "./fixtures/cli.ts";

const root = path.resolve(import.meta.dirname, "..");
const lintRules = (rules: Rule[], strings: Record<string, string>) =>
  lint({
    config: {
      default: false,
      ...Object.fromEntries(rules.map(({ names }) => [names[0], true]))
    },
    customRules: rules,
    strings
  });

const position = ({ lineNumber, ruleNames, errorRange }: LintError) => [
  lineNumber,
  ruleNames[0],
  errorRange
];
const boxRule = "docs/no-box-drawing";
const dashRule = "docs/no-em-dash";
const linkRule = "docs/no-relative-skill-links";
const tableRule = "docs/table-separators";
type Point = number | [line: number, column: number];
type SyntaxCase = [file: string, source: string, expected?: Point[]];

const checkSyntax = (rule: Rule, name: string, rows: SyntaxCase[]) => {
  for (const [file, source, points = []] of rows) {
    const errors = lintRules([rule], { [file]: source })[file];
    const expected = points.map((point) =>
      typeof point === "number"
        ? [point, name]
        : [point[0], name, [point[1], 1]]
    );
    const sorted = errors.toSorted((a, b) => a.lineNumber - b.lineNumber);
    const fields = name === dashRule ? 3 : 2;
    const actual = sorted.map((error) => position(error).slice(0, fields));
    assert.deepEqual(actual, expected, file);
  }
};

await test("Markdown syntax and link attribution preserve exact diagnostics", () => {
  const prose = `# One sentence. Another sentence.\n
First sentence. Second sentence.
- First item. Second item.
A clause; it must continue.\n
One sentence per line.
Another sentence with \`one; two\` and [a link](https://example.com/a;b).
1. A numbered item with &amp; and a list of red; green; and blue.\n
| Heading | Value |
| --- | --- |
| First. Second. | a; b |\n
\`\`\`sh
if test; then run; fi
\`\`\``;
  const dash = `# Heading — heading\n
Prose — prose.
- Item — item.\n
| Header | Value |
| --- | --- |
| Prose — prose | Value |\n
Use \`a—b\` and [link](https://example.com/a—b).\n
\`\`\`text
a—b
\`\`\``;
  const outside = "../../../examples/quoted/SKILL.md";
  const guide = `# Guide\n
[Bundled](../SKILL.md#usage)
[External](https://example.com/skills/another/SKILL.md)
[Outside](../../../examples/skill/%53KILL.md?view=1)\n
[outside]: ../../../examples/other/SKILL.md\n
> [Quoted](${outside})\n
> [!NOTE]
> [Alert](../../../examples/alert/SKILL.md)`;
  const source = "[Original source](https://example.com):";
  const escaped = "../examples/other/SKILL\\.md";
  const citation = "“Imported — prose.”\n";
  const attributed = `${source} ${citation}`;
  const authored = `An author says ${citation}`;
  const escapedQuote = `\\${source} “Authored — prose.”\n`;
  const malformed = "[Original source](invalid destination):";
  const definition = `[Outside][outside]\n\n[outside]: <${escaped}>\n`;
  const example = `~~~markdown\n[Outside](${escaped})\n~~~\n`;
  const bundled = "[Bundled](../SKILL\\.md#usage)\n";
  const proseName = "docs/prose-format";
  checkSyntax(proseFormat, proseName, [["prose.md", prose, [1, 3, 4, 5, 13]]]);
  const dashPoints: Point[] = [
    [1, 11],
    [3, 7],
    [4, 8],
    [8, 9]
  ];
  checkSyntax(noEmDash, dashRule, [
    ["docs/syntax.md", dash, dashPoints],
    ["docs/attributed-quote.md", attributed],
    ["docs/authored-quote.md", authored, [[1, 26]]],
    ["docs/escaped-attribution.md", escapedQuote, [[1, 52]]]
  ]);
  checkSyntax(noRelativeSkillLinks, linkRule, [
    ["skills/sample/references/guide.md", guide, [5, 7, 12]],
    ["docs/escaped.md", `[Outside](${escaped})\n`, [1]],
    ["docs/definition.md", definition, [3]],
    ["skills/sample/references/bundled.md", bundled],
    ["docs/example.md", example],
    ["docs/attributed-escaped.md", `${source} “Read [outside](${escaped}).”\n`],
    ["docs/attributed.md", `${source} “Read [outside](${outside}).”\n`],
    ["docs/authored.md", `An author says “Read [outside](${outside}).”\n`, [1]],
    ["docs/malformed.md", `${malformed} “Read [outside](${outside}).”\n`, [1]]
  ]);
});

const table = "| Left | Right |\n| -- | --- |\n| one | two |\n";
const diagnostics = (errors: LintError[]) =>
  errors.map((error) => [...position(error), error.errorDetail, error.fixInfo]);
const separator = (line: number, cell = 1, column = 3, width = 2) => [
  line,
  tableRule,
  [column, width],
  `Separator cell ${cell} must use exactly ---.`,
  { deleteCount: width, editColumn: column, insertText: "---" }
];

await test("generated and license documents preserve dashes, skill links, and table separators", () => {
  const marker = "<!-- Generated document -->\n\n";
  const rendered = `Imported — prose.\n\n[Outside](../examples/other/SKILL.md)\n\n${table}`;
  const license = rendered.replace("../examples/", "examples/");
  const late = `Intro.\nLine two.\nLine three.\nLine four.\nLine five.\n${marker}`;
  const generated = `---\ngenerated: true\n---\n\n${rendered}`;
  const authored = `---\ngenerated: false\n---\n\n${rendered}`;
  const rows = [
    ["docs/generated-frontmatter.md", generated, 0],
    ["docs/authored-frontmatter.md", authored, 5],
    ["docs/generated-html.md", marker + rendered, 0],
    ["docs/authored-late-marker.md", late + rendered, 8],
    ["LICENSE.md", license, 0],
    ["LICENCE", license, 0],
    ["COPYING", license, 0],
    ["docs/licensing.md", rendered, 1]
  ] as const;
  const rules = [noEmDash, noRelativeSkillLinks, tableSeparators];
  const detail =
    "Refer to external skills by name or link to their published URL.";
  for (const [file, source, line] of rows) {
    const errors = lintRules(rules, { [file]: source })[file];
    const expected = line
      ? [
          [line, dashRule, [10, 1], null, null],
          [line + 2, linkRule, [11, 26], detail, null],
          separator(line + 5)
        ]
      : [];
    assert.deepEqual(diagnostics(errors), expected, file);
  }
});

await test("instruction boundaries keep role bodies host-neutral and host references host-pure", () => {
  const rule = "docs/instruction-boundaries";
  checkSyntax(instructionBoundaries, rule, [
    [
      "skills/main-agent-contract/SKILL.md",
      "Read [Claude Code](references/claude-code.md).\n",
      []
    ],
    [
      "skills/main-agent-contract/SKILL.md",
      "Read the reference.\nRun `claude plugin update`.\n",
      [2]
    ],
    [
      "skills/main-agent-contract/SKILL.md",
      "Choose the lowest sufficient model.\n",
      [1]
    ],
    [
      "skills/main-agent-contract/references/claude-code.md",
      "Use Codex.\n",
      [1]
    ],
    ["skills/subagent-context/references/codex.md", "Use Claude.\n", [1]],
    ["README.md", "Run `claude plugin update`.\n", []]
  ]);
});

await test("skill frontmatter validates bundled YAML mappings with no fix", () => {
  const invalid = "Expected valid YAML with unique keys and defined aliases.";
  const rule = "docs/skill-frontmatter";
  const alias =
    "---\nname: &name alias\nmetadata:\n  short: *name\n---\n# Alias\n";
  const duplicate = "---\nname: duplicate\nname: other\n---\n# Duplicate\n";
  const sequence = "---\n- sequence\n---\n# Sequence\n";
  const rows = [
    ["../examples/outside", "# External example\n"],
    ["alias", alias],
    ["duplicate", duplicate, 3, invalid],
    ["missing", "# Missing\n", 1, "Expected YAML frontmatter."],
    ["sequence", sequence, 1, "Expected a YAML mapping."],
    ["unresolved", "---\nname: *missing\n---\n# Unresolved\n", 2, invalid]
  ] as const;
  for (const [name, source, line, detail] of rows) {
    const file = path.join("skills", name, "SKILL.md");
    const errors = lintRules([skillFrontmatter], { [file]: source })[file];
    const expected = line ? [[line, rule, null, detail, null]] : [];
    assert.deepEqual(diagnostics(errors), expected, file);
  }
});

await test("table separators retain fix information and handle deeply nested blockquotes", () => {
  const quote = "> ".repeat(2000);
  const nested = `${quote}| Header | Value |\n${quote}| --- | --- |\n${quote}| one | two |`;
  const results = lintRules([tableSeparators], {
    "nested.md": nested,
    "malformed.md": table.replace("-- | ---", "-- | ----:")
  });
  assert.deepEqual(results["nested.md"], []);
  assert.deepEqual(diagnostics(results["malformed.md"]), [
    separator(2),
    separator(2, 2, 8, 4)
  ]);
});

const characters = Array.from({ length: 128 }, (_, index) =>
  String.fromCodePoint(0x25_00 + index)
);
const boxInput = `# Fixture\n\n😀 ${characters.join("")}\r\ntext\u257F\n${characters.join("\n")}\n\n\`\`\`text\n😀 \u2500\u257F\r\n\`\`\`\n`;
const boxDetail = "Use ASCII tree markers such as +-- and | instead.";
const boxPoints = [
  [3, 4],
  [4, 5],
  ...characters.map((_, index) => [index + 5, 1]),
  [135, 4]
];

await test("box drawing reports the first UTF-16 match per line and has no fix", () => {
  const ascii = "```text\n+-- root\n|   child\n```\n";
  const lf = boxInput.replaceAll("\r\n", "\n");
  const inputs = { "ascii.md": ascii, "fixture.md": boxInput, "lf.md": lf };
  const results = lintRules([noBoxDrawing], inputs);
  assert.deepEqual(results["ascii.md"], []);
  const expected = boxPoints.map(([line, col]) => [
    line,
    boxRule,
    [col, 1],
    boxDetail,
    null
  ]);
  for (const file of ["fixture.md", "lf.md"] as const) {
    assert.deepEqual(diagnostics(results[file]), expected, file);
    assert.equal(applyFixes(inputs[file], results[file]), lf, file);
  }
});

const accepted = `# Accepted\n
<!-- SPDX-License-Identifier: MIT -->\n
<!-- SPDX-FileCopyrightText: 2026 Example Authors -->\n
<!-- Copyright (C) Example Authors -->\n
<!-- © 2026 Example Authors -->\n
<!--
Copyright 2026 Example Authors
-->\n
<!-- markdownlint-disable-next-line line-length -->
Example: \`<!-- inline example -->\`.\n
\`\`\`html
<!-- fenced example -->
\`\`\`
`;
const rejected = `# Rejected\n
<!-- Copyright workaround needed. -->\n
A hidden <!-- dead --> path.\n
> <!-- Old
> branch. -->\n
[//]: # (Hidden note)
`;
const hidden = "comments/no-hidden-notes";
const references = "link-image-reference-definitions";

await test("Markdown comments and unused definitions remain independently configurable", () => {
  const link = [10, "MD053", [1, 21]];
  const notes = [3, 5, 7].map((line) => [line, hidden, null]);
  for (const [disabled, expected] of [
    [references, notes],
    [hidden, [link]]
  ] as const) {
    const config = {
      [hidden]: true,
      [references]: { ignored_definitions: [] },
      [disabled]: false
    };
    const strings = { "accepted.md": accepted, "rejected.md": rejected };
    const result = lint({ config, customRules: [comments], strings });
    assert.deepEqual(result["accepted.md"], []);
    assert.deepEqual(result["rejected.md"].map(position), expected);
  }
});

const config = ".markdownlint-cli2.jsonc";
const cliFixture = (cwd: string) => {
  const file = (name: string) => path.join(cwd, name);
  const cli = path.join(
    root,
    "node_modules/markdownlint-cli2/markdownlint-cli2-bin.mjs"
  );
  return {
    file,
    write: (name: string, source: string) => {
      writeFileSync(file(name), source);
    },
    verify: (args: string[], finding: string, files: number, errors = "") => {
      const issues = errors.split("\n").filter(Boolean).length;
      const linting = `Linting: ${files} file${files === 1 ? "" : "s"}`;
      const result = issues === 1 ? "1 issue" : `${issues} issues`;
      const summary = `Summary: ${result} in ${issues ? "1 file" : "0 files"}`;
      const banner = "markdownlint-cli2 v0.24.2 (markdownlint v0.42.2)";
      assertCommand(
        runNode([cli, ...args], cwd),
        `${banner}\nFinding: ${finding}\n${linting}\n${summary}\n`,
        errors
      );
    }
  };
};

await test("copied CLI rules preserve exact diagnostics and bytes", (t) => {
  const cwd = fixtureDirectory(t, "workgraph-markdown-");
  const { file, write, verify } = cliFixture(cwd);
  copyRepositoryFiles(cwd, [".gitignore"]);
  cpSync(path.join(root, "rules"), file("rules"), { recursive: true });
  symlinkSync(path.join(root, "node_modules"), file("node_modules"), "dir");
  write(
    config,
    JSON.stringify({
      config: { default: false, "docs/prose-format": true },
      customRules: ["rules/prose-format.ts"],
      gitignore: true
    })
  );
  const prose = "rules/fixtures/prose-format";
  const invalid = file(path.join(prose, "invalid.md.txt"));
  copyFileSync(file(path.join(prose, "valid.md.txt")), file("valid.md"));
  copyFileSync(invalid, file("invalid.md"));
  const suppressed =
    "<!-- markdownlint-disable docs/prose-format -->\n# First. Second.\n";
  write("suppressed.md", suppressed);
  verify(["valid.md", "suppressed.md"], "valid.md suppressed.md", 2);
  const message =
    "error docs/prose-format Prose sentences must be separated by source lines";
  const sentence = "Put each sentence on its own source line.";
  const clause = "Do not join prose with semicolons.";
  const details = [1, 3, 5, 7, 9, 12, 14, 16].map(
    (n) =>
      `invalid.md:${n} ${message} [${n === 7 || n === 16 ? clause : sentence}]\n`
  );
  verify(["--fix", "invalid.md"], "invalid.md", 1, details.join(""));
  assert.deepEqual(readFileSync(file("invalid.md")), readFileSync(invalid));
  copyRepositoryFiles(cwd, [config]);
  const boxLines = boxInput.split("\n");
  const messageBox =
    "Unicode box drawing characters are not allowed in Markdown";
  const errors = boxPoints
    .map(
      ([line, column]) =>
        `fixture.md:${line}:${column} error ${boxRule} ${messageBox} [${boxDetail}] [Context: "${boxLines[line - 1].trim()}"]\n`
    )
    .join("");
  write("fixture.md", boxInput);
  for (const options of [[], ["--fix"]]) {
    verify(["--no-globs", "fixture.md", ...options], "fixture.md", 1, errors);
    assert.deepEqual(readFileSync(file("fixture.md")), Buffer.from(boxInput));
  }
});

await test("copied comments config preserves discovery and ignored dependencies", (t) => {
  const cwd = fixtureDirectory(t, "workgraph-comments-");
  const { file, write, verify } = cliFixture(cwd);
  const asset = path.join(root, "skills/development/assets/markdown");
  for (const name of ["rules", "node_modules"]) {
    mkdirSync(file(name));
  }
  for (const name of [config, "rules/comments.ts"]) {
    copyFileSync(path.join(asset, name), file(name));
  }
  const ignored = "# Dependency\n\n<!-- Ignore this dependency file. -->\n";
  write("node_modules/ignored.md", ignored);
  write("accepted.md", accepted);
  const glob = "**/*.md !**/node_modules/**";
  verify([], glob, 1);
  write("rejected.md", rejected);
  const detail =
    "Put necessary guidance in visible prose. Remove dead instructions and workaround notes.";
  const message = `Remove hidden workaround and dead-path notes [${detail}]`;
  const notes = [3, 5, 7]
    .map((n) => `rejected.md:${n} error ${hidden} ${message}\n`)
    .join("");
  const unused =
    'rejected.md:10:1 error MD053/link-image-reference-definitions Link and image reference definitions should be needed [Unused link or image reference definition: "//"] [Context: "[//]: # (Hidden note)"]\n';
  verify([], glob, 2, notes + unused);
  assert.deepEqual(readFileSync(file("accepted.md")), Buffer.from(accepted));
  assert.deepEqual(readFileSync(file("rejected.md")), Buffer.from(rejected));
});
