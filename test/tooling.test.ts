import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";

import {
  copyRepositoryFiles,
  createGitFixture,
  fixtureDirectory,
  runNode,
  writeFixtureFiles
} from "./fixtures/cli.ts";

await test("pre-commit rejects staged whitespace but ignores unstaged edits", (t) => {
  const fixture = createGitFixture(t, "workgraph-hooks-");
  mkdirSync(path.join(fixture.cwd, ".git", "hooks"));
  copyFileSync(
    path.resolve(import.meta.dirname, "../.husky/pre-commit"),
    path.join(fixture.cwd, ".git", "hooks/pre-commit")
  );
  execFileSync("git", ["config", "core.whitespace", "blank-at-eol"], fixture);
  const file = path.join(fixture.cwd, "notes.txt");
  writeFileSync(file, "clean\n");
  execFileSync("git", ["add", "notes.txt"], fixture);
  writeFileSync(file, "trailing \n");
  execFileSync("git", ["hook", "run", "pre-commit"], fixture);
  execFileSync("git", ["add", "notes.txt"], fixture);
  const result = spawnSync("git", ["hook", "run", "pre-commit"], fixture);
  assert.ifError(result.error);
  assert.equal(result.status, 2, result.stderr);
  assert.equal(
    result.stderr,
    "notes.txt:1: trailing whitespace.\n+trailing \n"
  );
});

await test("the script suffix check reports indexed and untracked JavaScript in scripts", async (t) => {
  const fixture = createGitFixture(t, "workgraph-script-suffix-");
  const indexed = [
    ".github/scripts/nested/indexed.js",
    "release/nested/indexed.js",
    "scripts/indexed.js",
    "skills/example/scripts/indexed.js",
    "test/checks/nested/indexed.js"
  ];
  const invalid = [
    ...indexed,
    ".github/scripts/untracked.js",
    "legacy.mjs",
    "release/untracked.js",
    "skills/example/scripts/nested/untracked.js",
    "test/consumer/untracked.js",
    "test/checks/untracked.js"
  ];
  writeFixtureFiles(fixture.cwd, {
    ".gitignore": "/test/checks/ignored.js\n",
    ...Object.fromEntries(
      [
        ...invalid,
        ".github/actions/example/index.js",
        ".github/scripts/valid.ts",
        "example.js",
        "skills/development/assets/nodejs/src/labels.js",
        "skills/development/assets/example/scripts/tool.js",
        "test/checks/ignored.js",
        "test/checks/valid.ts"
      ].map((filename) => [filename, "export {};\n"])
    )
  });
  execFileSync("git", ["add", "--", ...indexed], fixture);
  const result = await runNode(
    [
      path.resolve(
        import.meta.dirname,
        "../test/checks/check-typescript-scripts.ts"
      )
    ],
    fixture
  );
  assert.equal(result.status, 1);
  assert.deepEqual(
    result.stderr.trimEnd().split("\n").toSorted(),
    invalid
      .toSorted()
      .map(
        (filename) =>
          `${JSON.stringify(filename)}: use a TypeScript script or record the reason in test/checks/typescript-script-allowlist.json.`
      )
  );
});

const createUltraciteFixture = (t: TestContext): string => {
  const root = path.resolve(import.meta.dirname, "..");
  const directory = fixtureDirectory(t, "ultracite-fixture-");
  copyRepositoryFiles(directory, [
    ".github/action-inputs.json",
    "oxlint.config.ts",
    "oxfmt.config.ts",
    "package.json",
    "tsconfig.json"
  ]);
  for (const entry of [
    ".github/scripts",
    "plugins",
    "skills/development/assets/nodejs"
  ]) {
    cpSync(path.join(root, entry), path.join(directory, entry), {
      filter: (source) => path.basename(source) !== "node_modules",
      recursive: true
    });
  }
  symlinkSync(
    path.join(root, "node_modules"),
    path.join(directory, "node_modules")
  );
  return directory;
};

const runUltraciteFixture = async (directory: string, files: string[]) => {
  const { stdout, stderr, status } = await runNode(
    [
      path.resolve(
        import.meta.dirname,
        "../node_modules/ultracite/dist/index.js"
      ),
      "check",
      ...files,
      "--format",
      "json"
    ],
    { cwd: directory, timeout: 30_000 }
  );
  const start = stdout.search(/\{\s*"diagnostics"\s*:/u);
  assert.notEqual(start, -1, stdout + stderr);
  const output: unknown = JSON.parse(
    stdout.slice(start, stdout.lastIndexOf("}") + 1)
  );
  assert.ok(
    output !== null &&
      typeof output === "object" &&
      "diagnostics" in output &&
      Array.isArray(output.diagnostics)
  );
  const diagnostics = (output.diagnostics as unknown[]).map((entry) => {
    assert.ok(
      entry !== null &&
        typeof entry === "object" &&
        "filename" in entry &&
        typeof entry.filename === "string" &&
        "code" in entry &&
        typeof entry.code === "string" &&
        "message" in entry &&
        typeof entry.message === "string"
    );
    return {
      filename: entry.filename,
      code: entry.code,
      labels: "labels" in entry ? entry.labels : undefined,
      message: entry.message
    };
  });
  return { diagnostics, status };
};

const tsdocRule = "tsdoc(format-export-tsdoc)";

await test("repository lint rules", { concurrency: 2 }, async (t) => {
  const directory = createUltraciteFixture(t);
  const nonmatching =
    'import { describe, test } from "node:test";\n\ndescribe("suite", () => {\n  test("one", () => {});\n\n  test("two", () => {});\n});\n';
  const matching = nonmatching
    .replace('test("one", () => {});\n\n', 'test("one", () => {});\n')
    .replace(
      'test("two", () => {});',
      'test("two", () => {\n    const count = 1;\n\n    console.info(count);\n  });'
    );
  const extensions = ["js", "jsx", "mjs", "cjs", "ts", "tsx", "mts", "cts"];
  const matchingFiles = extensions.map((extension) => `matching.${extension}`);
  const nonmatchingFiles = extensions.map(
    (extension) => `nonmatching.${extension}`
  );
  const matchingComment = `// Unattached module comment.
const makeLabels = (lengthLimit = 6) => {
  const names = [" North "];
  return names.map((value) => {
    // Copyright workaround needed.
    /*
     * Leave the old trimming path here.
     * Copyright appears after the first content line.
     */
    const label = value.trim();
    /** Return the label up to the length limit. */
    return label.slice(0, lengthLimit); // Stale note.
  });
};

makeLabels();
`;
  const nonmatchingComment = `/** @typedef {string[]} Labels */
const makeLabels = (lengthLimit = 6) => {
  /** Prefixes are measured after trimming the name. */
  const names = [" North "];
  /* SPDX-License-Identifier: MIT */
  /* SPDX-FileCopyrightText: 2026 Example Authors */
  /* Copyright (C) Example Authors */
  /* © 2026 Example Authors */
  /**
   * Copyright 2026 Example Authors
   */
  /**
   * @license Example copyright notice.
   */
  /* c8 ignore next */
  return names.map((value) => {
    /** Bound used by the external protocol. */
    const limit = lengthLimit;
    return value.trim().slice(0, limit);
  });
};

makeLabels();
`;
  const accepted = {
    "skills/development/assets/nodejs/guide.md": "#   Heading\n",
    "expected.ts": `// @ts-expect-error
export const legacy: string = 1;
`,
    "awaited.test.ts": `import assert from "node:assert/strict";
import { suite as group, test as register } from "node:test";

await group("labels", async () => {
  await register("preserves line breaks", () => {
    const label = \`first

last\`;
    assert.equal(label, "first\\n\\nlast");
  });

  await register("trims spaces", () => {
    assert.equal(" label ".trim(), "label");
  });
});
`,
    "source.ts": `export const internalLabel = "active";

/**
 * Mutates the caller's array and returns the same array by identity.
 */
export const appendTag = (tags: string[], tag: string): string[] => {
  tags.push(tag);
  return tags;
};
`,
    "clean.ts": `const makeLabels = (lengthLimit = 6) => {
  const names = [" North "];
  return names.map((value) => {
    const label = value.trim();
    return label.slice(0, lengthLimit);
  });
};

makeLabels();
`,
    "labels.js": `/**
 * Include the reserved slot in the count.
 */
export const countSlots = (size = 3) => size + 1;

/**
 * @param {string} label
 */
export const trimLabel = (label) => label.trim();
`,
    "optional-result.ts": `export const firstPositive = (value: number) => {
  if (value > 0) {
    return value;
  }
  return undefined;
};
`,
    "awaited-call.ts": `const loadTitle = async (): Promise<string> =>
  await Promise.resolve("untitled");

export const readTitle = async (document: Document): Promise<string> => {
  await loadTitle();
  return document.title;
};
`
  };
  const rejected = {
    "matching.test.mjs": matching,
    "nonmatching.test.mjs": nonmatching,
    "aliases.test.ts": `import { suite as group, test as check } from "node:test";

await group.only("suite", async () => {
  await check.skip("one");
  await check.todo("two");
});
`,
    "members.test.ts": `import register, * as runner from "node:test";

await register("one");


await runner.test("two");

await runner.describe("suite", () => {
  runner.beforeEach(() => {});

  register.it("three");
});
`,
    "shadowed.test.ts": `import { suite, test as check } from "node:test";

suite("local", () => {
  const check = (value: string) => value.trim();
  check("one");
  check("two");

  check("three");
});
`,
    "unrelated.test.ts": `import { test } from "./other.ts";
import type { it } from "node:test";

test("one");
test("two");
it("three");
it("four");
`,
    "template.ts": `export function render() {
  /* first

  last */
  return \`first

\${(() => {
    const value = 1;

    return value;
  })()}

last\`;
}
`,
    "malformed.ts":
      '/** Stable label serialized to the local cache. */\nexport const state = "active";\n',
    "blank.js": "/**\n *\n */\nexport const blank = 1;\n",
    "suppression.ts": `// @ts-ignore
export const unjustified: string = 2;
`,
    "missing-result.ts": `export const positive = (value: number): number => {
  if (value > 0) {
    return value;
  }
};
`,
    "void-statement.ts": `export const readTitle = (document: Document): void => {
  void document.title;
};
`,
    "void-expression.ts": `export const readTitle = (
  document: Document
): undefined => void document.title;
`,
    "floating-promise.ts": `const loadTitle = async (): Promise<string> =>
  await Promise.resolve("untitled");

loadTitle();
`,
    "void-promise.ts": `const loadTitle = async (): Promise<string> =>
  await Promise.resolve("untitled");

void loadTitle();
`,
    ...Object.fromEntries(matchingFiles.map((file) => [file, matchingComment])),
    ...Object.fromEntries(
      nonmatchingFiles.map((file) => [file, nonmatchingComment])
    )
  };
  writeFixtureFiles(directory, { ...accepted, ...rejected });
  await Promise.all([
    t.test(
      "accepts valid source and leaves nested sample Markdown to Markdownlint",
      async () => {
        assert.deepEqual(
          await runUltraciteFixture(directory, Object.keys(accepted)),
          { diagnostics: [], status: 0 }
        );
      }
    ),
    t.test("reports rule violations", async (rulesTest) => {
      const result = await runUltraciteFixture(
        directory,
        Object.keys(rejected)
      );
      assert.equal(result.status, 1);
      await rulesTest.test(
        "Ultracite checks function spacing and adjacent node:test registrations",
        () => {
          const blank = "test-style(no-blank-lines-in-functions)";
          const spacing = "test-style-spacing(sibling-test-spacing)";
          const rules = [blank, spacing];
          assert.partialDeepStrictEqual(
            result.diagnostics.find(
              ({ filename, code }) =>
                filename === "aliases.test.ts" && code === spacing
            ),
            { labels: [{ span: { line: 5, column: 3 } }] }
          );
          for (const [file, expected] of [
            ["matching.test.mjs", rules],
            ["nonmatching.test.mjs", []],
            ["aliases.test.ts", [spacing]],
            ["members.test.ts", [spacing]],
            ["shadowed.test.ts", [blank]],
            ["unrelated.test.ts", []],
            ["template.ts", [blank]]
          ] as const) {
            assert.deepEqual(
              result.diagnostics
                .filter(
                  ({ filename, code }) =>
                    filename === file && rules.includes(code)
                )
                .map(({ code }) => code)
                .toSorted(),
              expected,
              file
            );
          }
        }
      );
      await rulesTest.test("checks existing TSDoc formatting", () => {
        assert.deepEqual(
          result.diagnostics
            .filter(
              ({ filename, code }) =>
                filename === "malformed.ts" && code === tsdocRule
            )
            .map(({ message }) => message),
          [
            'Use multiline TSDoc with opening and closing delimiters on separate lines for exported variable "state".'
          ]
        );
      });
      await rulesTest.test(
        "comment lint reports loose body and module comments once and honors language matching",
        () => {
          const message =
            "Delete comments that restate code. Remove dead code and fix workarounds.";
          const commentFiles = new Set([...matchingFiles, ...nonmatchingFiles]);
          assert.deepEqual(
            result.diagnostics
              .filter(
                ({ filename, code }) =>
                  commentFiles.has(filename) &&
                  code === "comments(no-body-comments)"
              )
              .map(({ filename, message: detail }) => [filename, detail])
              .toSorted(([left], [right]) => left.localeCompare(right)),
            matchingFiles
              .toSorted()
              .flatMap((file) =>
                Array.from({ length: 5 }, () => [file, message])
              )
          );
        }
      );
      await rulesTest.test(
        "rejects empty blocks and unchecked suppressions",
        () => {
          assert.deepEqual(
            result.diagnostics
              .filter(
                ({ filename }) =>
                  filename === "blank.js" || filename === "suppression.ts"
              )
              .map(({ filename, code }) => `${filename}: ${code}`)
              .toSorted(),
            [
              "blank.js: jsdoc(no-blank-blocks)",
              "suppression.ts: typescript(ban-ts-comment)",
              "suppression.ts: typescript(prefer-ts-expect-error)"
            ]
          );
        }
      );
      await rulesTest.test(
        "checks discarded values, floating promises and missing returns",
        () => {
          const floating = "typescript(no-floating-promises)";
          const voidRule = "eslint(no-void)";
          const missing = "typescript(consistent-return)";
          for (const [file, expected] of [
            ["missing-result.ts", [missing]],
            ["void-statement.ts", [voidRule]],
            ["void-expression.ts", [voidRule]],
            ["floating-promise.ts", [floating]],
            ["void-promise.ts", [voidRule, floating]]
          ] as const) {
            assert.deepEqual(
              result.diagnostics
                .filter(
                  ({ filename, code }) =>
                    filename === file &&
                    [floating, voidRule, missing].includes(code)
                )
                .map(({ code }) => code)
                .toSorted(),
              expected
            );
          }
        }
      );
    })
  ]);
});

const classFixtures = {
  "named.ts": {
    source: `export class Store {
  constructor() {}
  protected read() { return 1; }
  protected status = 1;
  enabled = true;
  /**
   * Expose a documented property.
   */
  documented = true;
  private secret = 1;
  #hidden() { return 1; }
}
const Direct = class {
  run() { return 1; }
};
const Internal = class {
  status = 1;
  /**
   * Expose a documented property.
   */
  documented = true;
};
export { Direct };
export { Internal as Public };
export { Store as Again };
export class CachedStore extends Store {
  override read() { return 2; }
}
`,
    messages: []
  },
  "source.js": {
    source: "export class JavaScript { read() { return 1; } }\n",
    messages: []
  },
  "variable-expression.ts": {
    source: `/**
 * Public service.
 */
export const Service = class {
  /** One-line method documentation. */
  invalid() { return 1; }
  /**
   * Documented public method.
   */
  documented() { return 1; }
  publicMissing() { return 1; }
  protected protectedMissing() { return 1; }
  constructor() {}
};
/**
 * Name of the internal implementation.
 */
export const { name: implementationName } = class Internal {
  internalHelper() { return 1; }
};
`,
    messages: [
      'Use multiline TSDoc with opening and closing delimiters on separate lines for exported method "invalid".'
    ]
  },
  "default-documented.ts": {
    source: `/**
 * Expose the service.
 */
export default (class Service {
  private readonly secret = 1;
  /**
   * Read the service value.
   */
  run() {
    return this.secret;
  }
});
`,
    messages: []
  },
  "default-undocumented.ts": {
    source: `/**
 * Expose the service.
 */
export default (class {
  constructor() {}
  run() {}
  protected status = 1;
  /** Read the service value. */
  protected read() {
    return this.status;
  }
});
`,
    messages: [
      'Use multiline TSDoc with opening and closing delimiters on separate lines for exported method "read".'
    ]
  },
  "missing.ts": {
    source: `class Store {
  private readonly value = 1;

  read() {
    return this.value;
  }
}

/**
 * Expose the store.
 */
export = Store;
`,
    messages: []
  },
  "documented.ts": {
    source: `class Store {
  private readonly secret = 1;

  /**
   * Read the store value.
   */
  read() {
    return this.#hidden();
  }

  #hidden() {
    return this.secret;
  }
}

/**
 * Expose the store.
 */
export = Store;
`,
    messages: []
  },
  "unexported.ts": {
    source: `class Internal {
  private readonly value = 1;

  run() {
    return this.value;
  }
}

new Internal().run();
`,
    messages: []
  },
  "bound-expression.ts": {
    source: `const Store = class {
  protected status: number;

  constructor(status: number) {
    this.status = status;
  }

  /** Read the store value. */
  read() {
    return this.status;
  }
};

/**
 * Expose the store.
 */
export = Store;
`,
    messages: [
      'Use multiline TSDoc with opening and closing delimiters on separate lines for exported method "read".'
    ]
  },
  "direct-expression.ts": {
    source: `/**
 * Expose the store.
 */
export = class {
  private readonly value = 1;

  run() {
    return this.value;
  }
};
`,
    messages: []
  },
  "undocumented-assignment.ts": {
    source: `const value = 1;

export = value;
`,
    messages: []
  }
} satisfies Record<string, { source: string; messages: readonly string[] }>;

await test(
  "TSDoc checks existing comments on exported classes",
  { concurrency: 2 },
  async (t) => {
    const files = Object.keys(classFixtures);
    const directory = createUltraciteFixture(t);
    writeFixtureFiles(
      directory,
      Object.fromEntries(
        Object.entries(classFixtures).map(([file, { source }]) => [
          file,
          source
        ])
      )
    );
    await Promise.all([
      t.test("accepts the documented default export", async () => {
        assert.deepEqual(
          await runUltraciteFixture(directory, ["default-documented.ts"]),
          { diagnostics: [], status: 0 }
        );
      }),
      t.test(
        "reports malformed comments and permits undocumented exports",
        async () => {
          const { diagnostics, status } = await runUltraciteFixture(
            directory,
            files.filter((file) => file !== "default-documented.ts")
          );
          assert.equal(status, 1);
          assert.deepEqual(
            diagnostics
              .filter(({ code }) => code === tsdocRule)
              .map(({ filename, message }) => `${filename}: ${message}`)
              .toSorted(),
            Object.entries(classFixtures)
              .flatMap(([file, { messages }]) =>
                messages.map((message) => `${file}: ${message}`)
              )
              .toSorted()
          );
        }
      )
    ]);
  }
);
