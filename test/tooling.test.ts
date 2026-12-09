import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import type { ChildProcessByStdio } from "node:child_process";
import { once } from "node:events";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import path from "node:path";
import type { Readable } from "node:stream";
import { text } from "node:stream/consumers";
import { test } from "node:test";
import type { TestContext } from "node:test";

import { copyRepositoryFiles, fixtureDirectory } from "./fixtures/cli.ts";

const fixtureGitEnv = (): NodeJS.ProcessEnv => {
  const gitVariables = new Set(
    execFileSync("git", ["rev-parse", "--local-env-vars"], {
      cwd: import.meta.dirname,
      encoding: "utf-8"
    })
      .trim()
      .split("\n")
  );
  return Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !gitVariables.has(name))
  );
};

const createGitFixture = (t: TestContext, prefix: string) => {
  const fixture = {
    cwd: fixtureDirectory(t, prefix),
    env: fixtureGitEnv(),
    encoding: "utf-8"
  } as const;
  execFileSync("git", ["init", "--quiet", "--template="], fixture);
  return fixture;
};

const writeFixtureFiles = (
  cwd: string,
  files: Readonly<Record<string, string>>
) => {
  for (const [file, source] of Object.entries(files)) {
    const target = path.join(cwd, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, source);
  }
};

await test("Git hooks run their repository scripts and propagate their status", (t) => {
  const fixture = createGitFixture(t, "workgraph-hooks-");
  const hooks = ["pre-commit", "pre-push"];
  mkdirSync(path.join(fixture.cwd, ".git", "hooks"));
  writeFileSync(
    path.join(fixture.cwd, "package.json"),
    JSON.stringify({
      scripts: Object.fromEntries(
        hooks.map((hook) => [
          hook,
          `printf '${hook} %s\\n' "$HOOK_STATUS" > hook-output; exit "$HOOK_STATUS"`
        ])
      )
    })
  );
  for (const hook of hooks) {
    copyFileSync(
      path.resolve(import.meta.dirname, "../.husky", hook),
      path.join(fixture.cwd, ".git", "hooks", hook)
    );
  }
  for (const hook of hooks) {
    for (const status of [0, 17]) {
      const result = spawnSync("git", ["hook", "run", hook], {
        ...fixture,
        env: { ...fixture.env, HOOK_STATUS: String(status) }
      });
      assert.ifError(result.error);
      assert.equal(result.status, status, result.stderr);
      assert.equal(
        readFileSync(path.join(fixture.cwd, "hook-output"), "utf-8"),
        `${hook} ${status}\n`
      );
    }
  }
});

await test("the script suffix check reports indexed and untracked JavaScript in scripts", (t) => {
  const fixture = createGitFixture(t, "workgraph-script-suffix-");
  const invalid = [
    "legacy.mjs",
    "test/validation/nested/indexed.js",
    "test/validation/untracked.js"
  ];
  writeFixtureFiles(fixture.cwd, {
    ".gitignore": "/test/validation/ignored.js\n",
    ...Object.fromEntries(
      [
        ...invalid,
        "example.js",
        "test/validation/ignored.js",
        "test/validation/valid.ts"
      ].map((filename) => [filename, "export {};\n"])
    )
  });
  execFileSync("git", ["add", "test/validation/nested/indexed.js"], fixture);
  const result = spawnSync(
    process.execPath,
    [
      path.resolve(
        import.meta.dirname,
        "../test/validation/check-typescript-scripts.ts"
      )
    ],
    fixture
  );
  assert.ifError(result.error);
  assert.equal(result.status, 1);
  assert.deepEqual(
    result.stderr.trimEnd().split("\n").toSorted(),
    invalid.map(
      (filename) =>
        `${JSON.stringify(filename)}: use a TypeScript script or record the reason in test/validation/typescript-script-allowlist.json.`
    )
  );
});

const childOutput = async (
  child: ChildProcessByStdio<null, Readable, Readable>
) => {
  const closed = Promise.withResolvers<undefined>();
  child.once("close", () => {
    closed.resolve(undefined);
  });
  try {
    const [, stdout, stderr] = await Promise.all([
      once(child, "close"),
      text(child.stdout),
      text(child.stderr)
    ]);
    return { stdout, stderr, status: child.exitCode };
  } finally {
    await closed.promise;
  }
};

await test(
  "pre-commit dispatches checks for staged-only tool configuration",
  { concurrency: 3 },
  async (t) => {
    const cases = {
      "skills/development/assets/golang/.golangci.yaml": "check:go",
      "skills/development/assets/golang/go.mod": "check:go",
      "skills/development/assets/golang/cmd/golangci-lint/plugins.go":
        "check:go",
      "go.work": "check:go",
      "test/validation/check-go-workspace.ts": "check:go",
      "test/validation/check-shell-policy.ts": "check:shell",
      "skills/development/assets/gradle/gradle/libs.versions.toml":
        "check:kotlin",
      "skills/development/assets/gradle/.editorconfig": "check:kotlin",
      "skills/development/assets/nodejs/oxlint.config.sample.ts":
        "check:node-consumer",
      "skills/development/assets/nodejs/plugins/comments.ts":
        "check:node-consumer",
      "skills/development/assets/typescript/tsconfig.json":
        "check:node-consumer",
      "notes.txt": ""
    };
    const fixture = createGitFixture(t, "workgraph-staged-");
    const { cwd } = fixture;
    const gitEnv = {
      ...fixture.env,
      GIT_DIR: path.join(cwd, ".git"),
      GIT_WORK_TREE: cwd,
      PATH: `${cwd}${path.delimiter}${fixture.env.PATH ?? ""}`
    };
    const blob = execFileSync("git", ["hash-object", "-w", "--stdin"], {
      ...fixture,
      env: gitEnv,
      input: "fixture\n"
    }).trim();
    writeFileSync(
      path.join(cwd, "pnpm"),
      '#!/bin/sh\nprintf "%s\\n" "$@"\nexit 19\n',
      { mode: 0o755 }
    );
    const script = path.resolve(
      import.meta.dirname,
      "../test/validation/pre-commit-scope.ts"
    );
    const scoped = new Set(Object.values(cases).filter(Boolean));
    await Promise.all(
      Object.entries(cases).map(async ([file, expected], index) => {
        await t.test(file, async () => {
          const env = {
            ...gitEnv,
            GIT_INDEX_FILE: path.join(cwd, `index-${index}`)
          };
          execFileSync(
            "git",
            ["update-index", "--add", "--cacheinfo", `100644,${blob},${file}`],
            { ...fixture, env }
          );
          const child = spawn(process.execPath, [script], {
            cwd,
            env,
            stdio: ["ignore", "pipe", "pipe"]
          });
          const { stdout, stderr, status } = await childOutput(child);
          assert.equal(status, 19, stderr);
          assert.deepEqual(
            stdout.split("\n").filter((argument) => scoped.has(argument)),
            expected ? [expected] : []
          );
        });
      })
    );
  }
);

const createTrackedFixture = (
  t: TestContext,
  files: Readonly<Record<string, string>>
) => {
  const fixture = createGitFixture(t, "workgraph-native-check-");
  writeFixtureFiles(fixture.cwd, files);
  execFileSync("git", ["add", "--", ...Object.keys(files)], fixture);
  return fixture;
};

/**
 * @param stderr Diagnostics from the check process.
 * @returns The path and rule of each diagnostic.
 */
const ruleDiagnostics = (stderr: string): { file: string; rule: string }[] =>
  stderr
    .trimEnd()
    .split("\n")
    .map((line) => {
      const fields = /^(?<file>.+?)(?::\d+:\d+)? \[(?<rule>R\d+)\] /u.exec(
        line
      )?.groups;
      assert.ok(fields?.file !== undefined && fields.rule !== undefined, line);
      return { file: fields.file, rule: fields.rule };
    });

await test("shell policy reports discarded diagnostics and portable guard violations", (t) => {
  execFileSync("go", ["tool", "shfmt", "--version"], {
    cwd: path.resolve(import.meta.dirname, ".."),
    env: { ...process.env, GOWORK: "off" },
    stdio: "inherit"
  });
  const filename = "hook sample.sh";
  const control = [
    "#!/usr/bin/env bash",
    'value="$1"',
    'printf "%s\\n" "literal > /dev/null"',
    "cat </dev/null",
    "curl -o /dev/null https://example.invalid",
    'if [ -z "$value" ]; then exit 1; fi',
    '[[ "$value" == a* ]] && echo pattern',
    '[[ "$value" =~ ^a ]] && echo regex',
    "[[ $value == a* ]] && echo pattern",
    "[[ $value =~ ^a ]] && echo regex",
    'test -n "$value" || echo empty && echo done',
    'test -n "$value" || exit 1 && echo done',
    '! test -n "$value" || exit 1',
    'test -n "$value" || exit 1 &',
    'test -n "$value" || exit 1 2>guard.log',
    'for item in "$@"; do',
    '  if [ -z "$item" ]; then exit 1; fi',
    "done"
  ];
  const defect = [
    "echo hello > /dev/null",
    'echo hello 2>>"/dev"/null',
    '[[ -n "$value" ]]',
    '[ "$value" != "" ] || exit 1',
    'case "$value" in',
    '  *) test -n "$value" || exit 2 ;;',
    "esac",
    '(test -n "$value" || exit 3)',
    "[[ -n $value ]]",
    `[[ -z \${value} ]]`,
    "[[ -f $value ]]",
    "test -n $value || exit 4",
    `[ \${value} != $expected ] || exit 5`
  ];
  const fixture = createTrackedFixture(t, {
    [filename]: `${control.join("\n")}\n`,
    "test/fixtures/excluded.sh": "#!/bin/sh\necho fixture > /dev/null\n"
  });
  const args = [
    path.resolve(
      import.meta.dirname,
      "../test/validation/check-shell-policy.ts"
    )
  ];
  const clean = spawnSync(process.execPath, args, fixture);
  assert.ifError(clean.error);
  assert.equal(clean.status, 0, clean.stderr);
  assert.equal(clean.stderr, "");
  const source = `${[...control, ...defect].join("\n")}\n`;
  const file = path.join(fixture.cwd, filename);
  writeFileSync(file, source);
  const rejected = spawnSync(process.execPath, args, fixture);
  assert.ifError(rejected.error);
  assert.equal(rejected.status, 1, rejected.stderr);
  assert.deepEqual(ruleDiagnostics(rejected.stderr), [
    { file: filename, rule: "R31" },
    { file: filename, rule: "R31" },
    { file: filename, rule: "R33" },
    { file: filename, rule: "R33" },
    { file: filename, rule: "R33" },
    { file: filename, rule: "R33" },
    { file: filename, rule: "R33" },
    { file: filename, rule: "R33" },
    { file: filename, rule: "R33" },
    { file: filename, rule: "R33" },
    { file: filename, rule: "R33" }
  ]);
  assert.equal(readFileSync(file, "utf-8"), source);
});

await test("Go workspace policy requires tracked modules and ignores fixture modules", (t) => {
  const fixture = createTrackedFixture(t, {
    "go.mod": "module example.invalid/root\n\ngo 1.24\n",
    "test/fixtures/excluded/go.mod":
      "module example.invalid/excluded\n\ngo 1.24\n"
  });
  const args = [
    path.resolve(
      import.meta.dirname,
      "../test/validation/check-go-workspace.ts"
    )
  ];
  writeFileSync(
    path.join(fixture.cwd, "go"),
    "#!/bin/sh\nprintf 'go invoked\\n' >> go-invocations\nexit 99\n",
    { mode: 0o700 }
  );
  const withoutWorkspace = {
    ...fixture,
    env: {
      ...fixture.env,
      PATH: `${fixture.cwd}${path.delimiter}${fixture.env.PATH ?? ""}`
    }
  };
  const single = spawnSync(process.execPath, args, withoutWorkspace);
  assert.ifError(single.error);
  assert.equal(single.status, 0, single.stderr);
  assert.equal(single.stderr, "");
  mkdirSync(path.join(fixture.cwd, "asset"));
  writeFileSync(
    path.join(fixture.cwd, "asset/go.mod"),
    "module example.invalid/asset\n\ngo 1.24\n"
  );
  execFileSync("git", ["add", "--", "asset/go.mod"], fixture);
  const workspace = path.join(fixture.cwd, "go.work");
  writeFileSync(workspace, "go 1.24\n\nuse (\n\t.\n\t./asset\n)\n");
  const missing = spawnSync(process.execPath, args, withoutWorkspace);
  assert.ifError(missing.error);
  assert.equal(missing.status, 1, missing.stderr);
  assert.deepEqual(ruleDiagnostics(missing.stderr), [
    { file: "asset/go.mod", rule: "R40" },
    { file: "go.mod", rule: "R40" }
  ]);
  assert.equal(existsSync(path.join(fixture.cwd, "go-invocations")), false);
  execFileSync("git", ["add", "--", "go.work"], fixture);
  const clean = spawnSync(process.execPath, args, fixture);
  assert.ifError(clean.error);
  assert.equal(clean.status, 0, clean.stderr);
  assert.equal(clean.stderr, "");
  const incomplete = "go 1.24\n\nuse (\n\t.\n\t./obsolete\n)\n";
  writeFileSync(workspace, incomplete);
  const rejected = spawnSync(process.execPath, args, fixture);
  assert.ifError(rejected.error);
  assert.equal(rejected.status, 1, rejected.stderr);
  assert.deepEqual(ruleDiagnostics(rejected.stderr), [
    { file: "asset/go.mod", rule: "R40" },
    { file: "obsolete/go.mod", rule: "R40" }
  ]);
  assert.equal(readFileSync(workspace, "utf-8"), incomplete);
});

const createUltraciteFixture = (
  t: TestContext,
  publicApiFiles: readonly string[] = []
): string => {
  const root = path.resolve(import.meta.dirname, "..");
  const directory = fixtureDirectory(t, "ultracite-fixture-");
  copyRepositoryFiles(directory, ["oxlint.config.ts", "oxfmt.config.ts"]);
  for (const entry of ["plugins", "skills/development/assets/nodejs/plugins"]) {
    cpSync(path.join(root, entry), path.join(directory, entry), {
      recursive: true
    });
  }
  if (publicApiFiles.length > 0) {
    const config = path.join(directory, "oxlint.config.ts");
    renameSync(config, path.join(directory, "workgraph.oxlint.config.ts"));
    writeFileSync(
      config,
      `import workgraph from "./workgraph.oxlint.config.ts";

export default {
  ...workgraph,
  overrides: [
    ...workgraph.overrides,
    {
      files: ${JSON.stringify(publicApiFiles)},
      rules: { "tsdoc/require-export-tsdoc": ["error", "required"] }
    }
  ]
};
`
    );
  }
  symlinkSync(
    path.join(root, "node_modules"),
    path.join(directory, "node_modules")
  );
  return directory;
};

const runUltraciteFixture = async (directory: string, files: string[]) => {
  const child = spawn(
    process.execPath,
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
    { cwd: directory, stdio: ["ignore", "pipe", "pipe"], timeout: 30_000 }
  );
  const { stdout, stderr, status } = await childOutput(child);
  assert.notEqual(status, null, stderr);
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
      message: entry.message
    };
  });
  return { diagnostics, status };
};

const runUltracitePair = async (
  directory: string,
  first: string[],
  second: string[]
) => {
  const [left, right] = await Promise.allSettled([
    runUltraciteFixture(directory, first),
    runUltraciteFixture(directory, second)
  ]);
  if (left.status === "rejected") {
    throw left.reason;
  }
  if (right.status === "rejected") {
    throw right.reason;
  }
  return [left.value, right.value] as const;
};

const defaultDiagnostics = async (t: TestContext) => {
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
`
  };
  const rejected = {
    "matching.test.mjs": matching,
    "nonmatching.test.mjs": nonmatching,
    "malformed.ts":
      '/** Stable label serialized to the local cache. */\nexport const state = "active";\n',
    "blank.js": "/**\n *\n */\nexport const blank = 1;\n",
    "suppression.ts": `// @ts-expect-error: The fixture verifies the legacy numeric payload.
export const legacy: string = 1;

// @ts-expect-error
export const unjustified: string = 2;
`,
    ...Object.fromEntries(matchingFiles.map((file) => [file, matchingComment])),
    ...Object.fromEntries(
      nonmatchingFiles.map((file) => [file, nonmatchingComment])
    )
  };
  writeFixtureFiles(directory, { ...accepted, ...rejected });
  const [acceptedResult, rejectedResult] = await runUltracitePair(
    directory,
    Object.keys(accepted),
    Object.keys(rejected)
  );
  return {
    accepted: acceptedResult,
    rejected: rejectedResult,
    matchingFiles,
    nonmatchingFiles
  };
};

let defaultResults: ReturnType<typeof defaultDiagnostics> | undefined;

const tsdocRule = "tsdoc(require-export-tsdoc)";

await test("Ultracite checks function spacing and adjacent node:test registrations", async (t) => {
  const { rejected } = await (defaultResults ??= defaultDiagnostics(t));
  const rules = [
    "test-style(no-blank-lines-in-functions)",
    "test-style-spacing(sibling-test-spacing)"
  ];
  for (const [file, expected] of [
    ["matching.test.mjs", rules],
    ["nonmatching.test.mjs", []]
  ] as const) {
    assert.deepEqual(
      rejected.diagnostics
        .filter(
          ({ filename, code }) => filename === file && rules.includes(code)
        )
        .map(({ code }) => code)
        .toSorted(),
      expected
    );
  }
});

await test("Workgraph permits bare internal exports and checks existing TSDoc formatting", async (t) => {
  const { accepted, rejected } = await (defaultResults ??=
    defaultDiagnostics(t));
  assert.equal(accepted.status, 0);
  assert.deepEqual(
    accepted.diagnostics.filter(({ filename }) => filename === "source.ts"),
    []
  );
  assert.equal(rejected.status, 1);
  assert.deepEqual(
    rejected.diagnostics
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

await test("TSDoc reports exposed TypeScript members once and excludes documented, private, and JavaScript members", async (t) => {
  const directory = createUltraciteFixture(t, ["source.ts", "source.js"]);
  writeFixtureFiles(directory, {
    "source.ts": `export class Store {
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
`,
    "source.js": "export class JavaScript { read() { return 1; } }\n"
  });
  const { diagnostics, status } = await runUltraciteFixture(directory, [
    "source.ts",
    "source.js"
  ]);
  assert.equal(status, 1);
  assert.deepEqual(
    diagnostics
      .filter(({ code }) => code === tsdocRule)
      .map(({ filename, message }) => `${filename}: ${message}`)
      .toSorted(),
    [
      'source.ts: Missing TSDoc for exported public API class "Store".',
      'source.ts: Missing TSDoc for exported public API export list "Again".',
      'source.ts: Missing TSDoc for exported public API export list "Direct".',
      'source.ts: Missing TSDoc for exported public API export list "Public".',
      'source.ts: Missing TSDoc for exported public API method "constructor".',
      'source.ts: Missing TSDoc for exported public API method "read".',
      'source.ts: Missing TSDoc for exported public API method "run".',
      'source.ts: Missing TSDoc for exported public API property "enabled".',
      'source.ts: Missing TSDoc for exported public API property "status".',
      'source.ts: Missing TSDoc for exported public API property "status".'
    ]
  );
});

const classFixtures = {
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
      'Missing TSDoc for exported public API method "constructor".',
      'Missing TSDoc for exported public API method "protectedMissing".',
      'Missing TSDoc for exported public API method "publicMissing".',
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
      'Missing TSDoc for exported public API method "constructor".',
      'Missing TSDoc for exported public API method "run".',
      'Missing TSDoc for exported public API property "status".',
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
    messages: ['Missing TSDoc for exported public API method "read".']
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
      'Missing TSDoc for exported public API method "constructor".',
      'Missing TSDoc for exported public API property "status".',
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
    messages: ['Missing TSDoc for exported public API method "run".']
  },
  "undocumented-assignment.ts": {
    source: `const value = 1;

export = value;
`,
    messages: ['Missing TSDoc for exported public API export assignment "=".']
  }
} satisfies Record<string, { source: string; messages: readonly string[] }>;

const classDiagnostics = async (t: TestContext) => {
  const directory = createUltraciteFixture(t, ["*.ts"]);
  writeFixtureFiles(
    directory,
    Object.fromEntries(
      Object.entries(classFixtures).map(([file, { source }]) => [file, source])
    )
  );
  const [{ diagnostics, status }, documented] = await runUltracitePair(
    directory,
    Object.keys(classFixtures),
    ["default-documented.ts"]
  );
  assert.equal(status, 1);
  return {
    documented,
    messages: diagnostics.filter(({ code }) => code === tsdocRule)
  };
};

let classResults: ReturnType<typeof classDiagnostics> | undefined;

await test("TSDoc checks members of directly exported variable class expressions", async (t) => {
  const { messages } = await (classResults ??= classDiagnostics(t));
  assert.deepEqual(
    messages
      .filter(({ filename }) => filename === "variable-expression.ts")
      .map(({ message }) => message)
      .toSorted(),
    classFixtures["variable-expression.ts"].messages
  );
});

await test("TSDoc checks members of directly default-exported class expressions", async (t) => {
  const { documented, messages } = await (classResults ??= classDiagnostics(t));
  assert.deepEqual(documented, { diagnostics: [], status: 0 });
  assert.deepEqual(
    messages
      .filter(({ filename }) => filename === "default-undocumented.ts")
      .map(({ message }) => message)
      .toSorted(),
    classFixtures["default-undocumented.ts"].messages
  );
});

await test("TSDoc checks class members exposed by TypeScript export assignments", async (t) => {
  const { messages } = await (classResults ??= classDiagnostics(t));
  const otherCases = Object.entries(classFixtures).filter(
    ([file]) =>
      file !== "variable-expression.ts" && file !== "default-undocumented.ts"
  );
  assert.deepEqual(
    messages
      .filter(
        ({ filename }) =>
          filename !== "variable-expression.ts" &&
          filename !== "default-undocumented.ts"
      )
      .map(({ filename, message }) => `${filename}: ${message}`)
      .toSorted(),
    otherCases
      .flatMap(([file, { messages: expected }]) =>
        expected.map((message) => `${file}: ${message}`)
      )
      .toSorted()
  );
});

await test("comment lint reports loose body and module comments once and honors language matching", async (t) => {
  const { accepted, rejected, matchingFiles, nonmatchingFiles } =
    await (defaultResults ??= defaultDiagnostics(t));
  assert.equal(accepted.status, 0);
  assert.deepEqual(
    accepted.diagnostics.filter(({ filename }) => filename === "clean.ts"),
    []
  );
  assert.equal(rejected.status, 1);
  const message =
    "Delete comments that restate code. Remove dead code and fix workarounds. Use declaration docs for contracts the code cannot express.";
  const commentFiles = new Set([...matchingFiles, ...nonmatchingFiles]);
  assert.deepEqual(
    rejected.diagnostics
      .filter(
        ({ filename, code }) =>
          commentFiles.has(filename) && code === "comments(no-body-comments)"
      )
      .map(({ filename, message: detail }) => [filename, detail])
      .toSorted(([left], [right]) => left.localeCompare(right)),
    matchingFiles
      .toSorted()
      .flatMap((file) => Array.from({ length: 5 }, () => [file, message]))
  );
});

await test("root lint accepts concise JSDoc and rejects empty blocks and unexplained suppressions", async (t) => {
  const { accepted, rejected } = await (defaultResults ??=
    defaultDiagnostics(t));
  assert.equal(accepted.status, 0);
  assert.deepEqual(
    accepted.diagnostics.filter(({ filename }) => filename === "labels.js"),
    []
  );
  assert.equal(rejected.status, 1);
  assert.deepEqual(
    rejected.diagnostics
      .filter(
        ({ filename }) =>
          filename === "blank.js" || filename === "suppression.ts"
      )
      .map(({ filename, code }) => `${filename}: ${code}`)
      .toSorted(),
    [
      "blank.js: jsdoc(no-blank-blocks)",
      "suppression.ts: typescript(ban-ts-comment)"
    ]
  );
});

await test("bundled pnpm samples accept their frozen lockfiles", (t) => {
  const directory = fixtureDirectory(t, "workgraph-sample-lock-");
  for (const sample of ["markdown", "nodejs"]) {
    const cwd = path.join(directory, sample);
    copyRepositoryFiles(
      cwd,
      ["package.json", "pnpm-workspace.yaml", "pnpm-lock.yaml"],
      `skills/development/assets/${sample}`
    );
    const result = spawnSync(
      "pnpm",
      ["install", "--lockfile-only", "--frozen-lockfile"],
      { cwd, encoding: "utf-8", timeout: 120_000 }
    );
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stdout + result.stderr);
  }
});
