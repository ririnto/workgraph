import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  readFileSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { applyFixes } from "markdownlint";
import type { LintError, Rule } from "markdownlint";
import { lint } from "markdownlint/sync";

import noRelativeSkillLinks from "../rules/no-relative-skill-links.ts";
import comments from "../skills/development/assets/markdown/rules/comments.ts";
import noBoxDrawing from "../skills/development/assets/markdown/rules/no-box-drawing.ts";
import noEmDash from "../skills/development/assets/markdown/rules/no-em-dash.ts";
import proseFormat from "../skills/development/assets/markdown/rules/prose-format.ts";
import tableSeparators from "../skills/development/assets/markdown/rules/table-separators.ts";
import {
  assertCommand,
  copyRepositoryFiles,
  fixtureDirectory,
  runNode
} from "./fixtures/cli.ts";
import { consumerCommand } from "./fixtures/consumer.ts";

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
    ["docs/numeric.md", "[Outside](../other/SKILL&#46;md)\n", [1]],
    ["docs/named.md", "[Outside][x]\n\n[x]: <../other/SKILL&period;md>\n", [3]],
    ["docs/published.md", "[Published](https&colon;//example.com/SKILL.md)\n"],
    ["docs/literal.md", "[Literal](../other/SKILL\\&period;md)\n"],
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
const sample = "skills/development/assets/markdown";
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
    verify: async (
      args: string[],
      finding: string,
      files: number,
      errors = ""
    ) => {
      const issues = errors.split("\n").filter(Boolean).length;
      const linting = `Linting: ${files} file${files === 1 ? "" : "s"}`;
      const result = issues === 1 ? "1 issue" : `${issues} issues`;
      const summary = `Summary: ${result} in ${issues ? "1 file" : "0 files"}`;
      const output = await runNode([cli, ...args], { cwd });
      assertCommand(
        { ...output, stdout: output.stdout.split("\n").slice(1).join("\n") },
        `Finding: ${finding}\n${linting}\n${summary}\n`,
        errors
      );
    }
  };
};

await test("copied CLI rules preserve exact diagnostics and bytes", async (t) => {
  const cwd = fixtureDirectory(t, "workgraph-markdown-");
  const { file, write, verify } = cliFixture(cwd);
  copyRepositoryFiles(cwd, [".gitignore"]);
  cpSync(path.join(root, "rules"), file("rules"), { recursive: true });
  copyRepositoryFiles(cwd, ["rules/prose-format.ts"], sample);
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
  const message =
    "error docs/prose-format Prose sentences must be separated by source lines";
  const sentence = "Put each sentence on its own source line.";
  const clause = "Do not join prose with semicolons.";
  const details = [1, 3, 5, 7, 9, 12, 14, 16].map(
    (n) =>
      `invalid.md:${n} ${message} [${n === 7 || n === 16 ? clause : sentence}]\n`
  );
  await verify(
    ["--fix", "valid.md", "suppressed.md", "invalid.md"],
    "valid.md suppressed.md invalid.md",
    3,
    details.join("")
  );
  assert.deepEqual(readFileSync(file("invalid.md")), readFileSync(invalid));
  copyRepositoryFiles(cwd, [config]);
  cpSync(path.join(root, sample, "rules"), file(`${sample}/rules`), {
    recursive: true
  });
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
  await verify(["--no-globs", "fixture.md", "--fix"], "fixture.md", 1, errors);
  assert.deepEqual(readFileSync(file("fixture.md")), Buffer.from(boxInput));
});

await test("copied Markdown project loads all rules and ignores dependencies", (t) => {
  const cwd = fixtureDirectory(t, "workgraph-comments-");
  cpSync(path.join(root, sample), cwd, {
    filter: (source) => path.basename(source) !== "node_modules",
    recursive: true
  });
  consumerCommand("pnpm", { cwd, timeout: 120_000 })([
    "install",
    "--frozen-lockfile"
  ]);
  const check = () =>
    spawnSync("pnpm", ["--silent", "check"], {
      cwd,
      encoding: "utf-8",
      timeout: 30_000
    });
  const ignored = "# Dependency\n\n<!-- Ignore this dependency file. -->\n";
  writeFileSync(path.join(cwd, "node_modules/ignored.md"), ignored);
  const passing = path.join(cwd, "accepted.md");
  writeFileSync(passing, accepted);
  const clean = check();
  assert.ifError(clean.error);
  assert.equal(clean.status, 0, clean.stdout + clean.stderr);
  const failing = path.join(cwd, "rejected.md");
  writeFileSync(failing, rejected);
  const detail =
    "Put necessary guidance in visible prose. Remove dead instructions and workaround notes.";
  const message = `Remove hidden workaround and dead-path notes [${detail}]`;
  const notes = [3, 5, 7]
    .map((n) => `rejected.md:${n} error ${hidden} ${message}\n`)
    .join("");
  const unused =
    'rejected.md:10:1 error MD053/link-image-reference-definitions Link and image reference definitions should be needed [Unused link or image reference definition: "//"] [Context: "[//]: # (Hidden note)"]\n';
  const result = check();
  assert.ifError(result.error);
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.equal(result.stderr, notes + unused);
  assert.equal(readFileSync(passing, "utf-8"), accepted);
  assert.equal(readFileSync(failing, "utf-8"), rejected);
  const markers =
    "# Example\n\nStart the service. Check its status.\n\n\u2500 child\n";
  writeFileSync(failing, markers);
  const markerResult = check();
  assert.ifError(markerResult.error);
  assert.equal(
    markerResult.status,
    1,
    markerResult.stdout + markerResult.stderr
  );
  assert.equal(
    markerResult.stderr,
    "rejected.md:3 error docs/prose-format Prose sentences must be separated by source lines [Put each sentence on its own source line.]\n" +
      `rejected.md:5:1 error ${boxRule} Unicode box drawing characters are not allowed in Markdown [${boxDetail}] [Context: "\u2500 child"]\n`
  );
  assert.equal(readFileSync(failing, "utf-8"), markers);
});
