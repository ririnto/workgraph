import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from "node:fs";
import {
  cp,
  mkdir,
  mkdtemp,
  rename,
  rm,
  symlink,
  writeFile
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { text } from "node:stream/consumers";
import { test } from "node:test";
import type { TestContext } from "node:test";

/**
 * @param value Parsed JSON value.
 * @returns Whether the value is an object.
 */
const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/**
 * @param value Parsed JSON value.
 * @returns Whether the value is an array.
 */
const isArray = (value: unknown): value is unknown[] => Array.isArray(value);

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

await test("Git hooks run their repository scripts and propagate their status", async () => {
  const directory = await mkdtemp(path.join(tmpdir(), "workgraph-hooks-"));
  try {
    const env = fixtureGitEnv();
    execFileSync("git", ["init", "--quiet", "--template="], {
      cwd: directory,
      env
    });
    await mkdir(path.join(directory, ".git", "hooks"));
    const hooks = ["pre-commit", "pre-push"];
    await writeFile(
      path.join(directory, "package.json"),
      JSON.stringify({
        scripts: Object.fromEntries(
          hooks.map((hook) => [
            hook,
            `printf '${hook} %s\\n' "$HOOK_STATUS" > hook-output; exit "$HOOK_STATUS"`
          ])
        )
      })
    );
    await Promise.all(
      hooks.map(async (hook) => {
        await cp(
          path.resolve(import.meta.dirname, "../.husky", hook),
          path.join(directory, ".git", "hooks", hook)
        );
      })
    );
    for (const hook of hooks) {
      for (const status of [0, 17]) {
        const result = spawnSync("git", ["hook", "run", hook], {
          cwd: directory,
          encoding: "utf-8",
          env: { ...env, HOOK_STATUS: String(status) }
        });
        assert.ifError(result.error);
        assert.equal(result.status, status, result.stderr);
        assert.equal(
          readFileSync(path.join(directory, "hook-output"), "utf-8"),
          `${hook} ${status}\n`
        );
      }
    }
  } finally {
    await rm(directory, { force: true, recursive: true });
  }
});

await test("the script suffix check reports indexed and untracked JavaScript in scripts", async (t) => {
  const directory = await mkdtemp(
    path.join(tmpdir(), "workgraph-script-suffix-")
  );
  t.after(async () => {
    await rm(directory, { force: true, recursive: true });
  });
  const env = fixtureGitEnv();
  execFileSync("git", ["init", "--quiet", "--template="], {
    cwd: directory,
    env
  });
  await mkdir(path.join(directory, "scripts/nested"), { recursive: true });
  await writeFile(path.join(directory, ".gitignore"), "/scripts/ignored.js\n");
  const invalid = [
    "legacy.mjs",
    "scripts/nested/indexed.js",
    "scripts/untracked.js"
  ];
  await Promise.all(
    [...invalid, "example.js", "scripts/ignored.js", "scripts/valid.ts"].map(
      async (filename) => {
        await writeFile(path.join(directory, filename), "export {};\n");
      }
    )
  );
  execFileSync("git", ["add", "scripts/nested/indexed.js"], {
    cwd: directory,
    env
  });
  const result = spawnSync(
    process.execPath,
    [
      path.resolve(
        import.meta.dirname,
        "../scripts/check-typescript-scripts.ts"
      )
    ],
    { cwd: directory, encoding: "utf-8", env }
  );
  assert.ifError(result.error);
  assert.equal(result.status, 1);
  assert.deepEqual(
    result.stderr.trimEnd().split("\n").toSorted(),
    invalid.map(
      (filename) =>
        `${JSON.stringify(filename)}: use a TypeScript script or record the reason in scripts/typescript-script-allowlist.json.`
    )
  );
});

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
      "scripts/check-go-workspace.ts": "check:go",
      "scripts/check-shell-policy.ts": "check:shell",
      "skills/development/assets/gradle/gradle/libs.versions.toml":
        "check:kotlin",
      "skills/development/assets/gradle/.editorconfig": "check:kotlin",
      "skills/development/assets/nodejs/oxlint.config.ts":
        "check:node-consumer",
      "skills/development/assets/nodejs/plugins/comments.ts":
        "check:node-consumer",
      "skills/development/assets/typescript/tsconfig.json":
        "check:node-consumer",
      "notes.txt": ""
    };
    const directory = await mkdtemp(path.join(tmpdir(), "workgraph-staged-"));
    t.after(async () => {
      await rm(directory, { force: true, recursive: true });
    });
    const gitEnv = {
      ...fixtureGitEnv(),
      GIT_DIR: path.join(directory, ".git"),
      GIT_WORK_TREE: directory,
      PATH: `${directory}${path.delimiter}${process.env.PATH ?? ""}`
    };
    const fixture: { cwd: string; encoding: "utf-8"; env: NodeJS.ProcessEnv } =
      {
        cwd: directory,
        encoding: "utf-8",
        env: gitEnv
      };
    execFileSync("git", ["init", "--template=", "-q"], fixture);
    const blob = execFileSync("git", ["hash-object", "-w", "--stdin"], {
      ...fixture,
      input: "fixture\n"
    }).trim();
    await writeFile(
      path.join(directory, "pnpm"),
      '#!/bin/sh\nprintf "%s\\n" "$@"\nexit 19\n',
      { mode: 0o755 }
    );
    const script = path.resolve(
      import.meta.dirname,
      "../scripts/pre-commit-scope.ts"
    );
    const scoped = new Set(Object.values(cases).filter(Boolean));
    await Promise.all(
      Object.entries(cases).map(async ([file, expected], index) => {
        await t.test(file, async () => {
          const env = {
            ...gitEnv,
            GIT_INDEX_FILE: path.join(directory, `index-${index}`)
          };
          execFileSync(
            "git",
            ["update-index", "--add", "--cacheinfo", `100644,${blob},${file}`],
            { ...fixture, env }
          );
          const child = spawn(process.execPath, [script], {
            cwd: directory,
            env,
            stdio: ["ignore", "pipe", "pipe"]
          });
          const [, stdout, stderr] = await Promise.all([
            once(child, "close"),
            text(child.stdout),
            text(child.stderr)
          ]);
          assert.equal(child.exitCode, 19, stderr);
          assert.deepEqual(
            stdout.split("\n").filter((argument) => scoped.has(argument)),
            expected ? [expected] : []
          );
        });
      })
    );
  }
);

/**
 * @param t Test that owns the fixture.
 * @param files Paths and contents to track.
 * @returns Options for checks in the fixture.
 */
const createTrackedFixture = (
  t: TestContext,
  files: Record<string, string>
): { cwd: string; env: NodeJS.ProcessEnv; encoding: "utf-8" } => {
  const cwd = mkdtempSync(path.join(tmpdir(), "workgraph-native-check-"));
  t.after(() => {
    rmSync(cwd, { force: true, recursive: true });
  });
  const options: { cwd: string; env: NodeJS.ProcessEnv; encoding: "utf-8" } = {
    cwd,
    env: fixtureGitEnv(),
    encoding: "utf-8"
  };
  execFileSync("git", ["init", "--quiet", "--template="], options);
  for (const [file, source] of Object.entries(files)) {
    const target = path.join(cwd, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, source);
  }
  execFileSync("git", ["add", "--", ...Object.keys(files)], options);
  return options;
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
    path.resolve(import.meta.dirname, "../scripts/check-shell-policy.ts")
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
    path.resolve(import.meta.dirname, "../scripts/check-go-workspace.ts")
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

const createUltraciteFixture = async (
  t: TestContext,
  publicApiFiles: readonly string[] = []
): Promise<string> => {
  const root = path.resolve(import.meta.dirname, "..");
  const directory = await mkdtemp(path.join(tmpdir(), "ultracite-fixture-"));
  t.after(async () => {
    await rm(directory, { force: true, recursive: true });
  });
  await Promise.all(
    [
      "oxlint.config.ts",
      "oxfmt.config.ts",
      "plugins",
      "skills/development/assets/nodejs/plugins"
    ].map(async (entry) => {
      await cp(path.join(root, entry), path.join(directory, entry), {
        recursive: true
      });
    })
  );
  if (publicApiFiles.length > 0) {
    const config = path.join(directory, "oxlint.config.ts");
    await rename(config, path.join(directory, "workgraph.oxlint.config.ts"));
    await writeFile(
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
  await symlink(
    path.join(root, "node_modules"),
    path.join(directory, "node_modules")
  );
  return directory;
};

/**
 * @param directory Fixture checkout.
 * @param files Paths to check.
 * @returns Lint diagnostics and exit status.
 */
const runUltraciteFixture = async (
  directory: string,
  files: string[]
): Promise<{ diagnostics: unknown[]; status: number | null }> => {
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
  const [, stdout, stderr] = await Promise.all([
    once(child, "close"),
    text(child.stdout),
    text(child.stderr)
  ]);
  assert.notEqual(child.exitCode, null, stderr);
  const start = stdout.search(/\{\s*"diagnostics"\s*:/u);
  assert.notEqual(start, -1, stdout + stderr);
  const output: unknown = JSON.parse(
    stdout.slice(start, stdout.lastIndexOf("}") + 1)
  );
  assert.ok(isObject(output));
  assert.ok(isArray(output.diagnostics));
  return { diagnostics: output.diagnostics, status: child.exitCode };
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
  const directory = await createUltraciteFixture(t);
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
  await Promise.all(
    Object.entries({ ...accepted, ...rejected }).map(
      async ([file, contents]) => {
        await writeFile(path.join(directory, file), contents);
      }
    )
  );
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

const diagnosticsForFiles = (
  diagnostics: unknown[],
  files: readonly string[]
) =>
  diagnostics.flatMap((entry) => {
    assert.ok(isObject(entry));
    assert.ok(typeof entry.filename === "string");
    return files.includes(entry.filename) ? [entry] : [];
  });

await test("Ultracite checks function spacing and adjacent node:test registrations", async (t) => {
  const { rejected } = await (defaultResults ??= defaultDiagnostics(t));
  const rules = new Set([
    "test-style(no-blank-lines-in-functions)",
    "test-style(sibling-test-spacing)"
  ]);
  for (const { file, expected } of [
    { file: "matching.test.mjs", expected: [...rules] },
    { file: "nonmatching.test.mjs", expected: [] }
  ]) {
    assert.deepEqual(
      diagnosticsForFiles(rejected.diagnostics, [file])
        .flatMap((entry) =>
          typeof entry.code === "string" && rules.has(entry.code)
            ? [entry.code]
            : []
        )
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
    diagnosticsForFiles(accepted.diagnostics, ["source.ts"]),
    []
  );
  assert.equal(rejected.status, 1);
  assert.deepEqual(
    diagnosticsForFiles(rejected.diagnostics, ["malformed.ts"]).flatMap(
      (entry) =>
        entry.code === "tsdoc(require-export-tsdoc)" ? [entry.message] : []
    ),
    [
      'Use multiline TSDoc with opening and closing delimiters on separate lines for exported variable "state".'
    ]
  );
});

await test("TSDoc reports exposed TypeScript members once and excludes documented, private, and JavaScript members", async (t) => {
  const directory = await createUltraciteFixture(t, ["source.ts", "source.js"]);
  await writeFile(
    path.join(directory, "source.ts"),
    `export class Store {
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
`
  );
  await writeFile(
    path.join(directory, "source.js"),
    "export class JavaScript { read() { return 1; } }\n"
  );
  const { diagnostics, status } = await runUltraciteFixture(directory, [
    "source.ts",
    "source.js"
  ]);
  assert.equal(status, 1);
  const messages = diagnostics.flatMap((entry) => {
    assert.ok(isObject(entry));
    assert.ok(typeof entry.code === "string");
    assert.ok(typeof entry.message === "string");
    return entry.code === "tsdoc(require-export-tsdoc)" ? [entry.message] : [];
  });
  assert.deepEqual(messages.toSorted(), [
    'Missing TSDoc for exported public API class "Store".',
    'Missing TSDoc for exported public API export list "Again".',
    'Missing TSDoc for exported public API export list "Direct".',
    'Missing TSDoc for exported public API export list "Public".',
    'Missing TSDoc for exported public API method "constructor".',
    'Missing TSDoc for exported public API method "read".',
    'Missing TSDoc for exported public API method "run".',
    'Missing TSDoc for exported public API property "enabled".',
    'Missing TSDoc for exported public API property "status".',
    'Missing TSDoc for exported public API property "status".'
  ]);
});

const classFixtures = {
  "variable-expression.ts": `/**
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
  "default-documented.ts": `/**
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
  "default-undocumented.ts": `/**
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
  "missing.ts": `class Store {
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
  "documented.ts": `class Store {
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
  "unexported.ts": `class Internal {
  private readonly value = 1;

  run() {
    return this.value;
  }
}

new Internal().run();
`,
  "bound-expression.ts": `const Store = class {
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
  "direct-expression.ts": `/**
 * Expose the store.
 */
export = class {
  private readonly value = 1;

  run() {
    return this.value;
  }
};
`,
  "undocumented-assignment.ts": `const value = 1;

export = value;
`
};

const classDiagnostics = async (t: TestContext) => {
  const directory = await createUltraciteFixture(t, ["*.ts"]);
  await Promise.all(
    Object.entries(classFixtures).map(async ([filename, source]) => {
      await writeFile(path.join(directory, filename), source);
    })
  );
  const [{ diagnostics, status }, documented] = await runUltracitePair(
    directory,
    Object.keys(classFixtures),
    ["default-documented.ts"]
  );
  assert.equal(status, 1);
  return {
    documented,
    messages: diagnostics.flatMap((entry) => {
      assert.ok(isObject(entry));
      assert.ok(typeof entry.filename === "string");
      assert.ok(typeof entry.message === "string");
      return entry.code === "tsdoc(require-export-tsdoc)"
        ? [{ file: entry.filename, message: entry.message }]
        : [];
    })
  };
};

let classResults: ReturnType<typeof classDiagnostics> | undefined;

await test("TSDoc checks members of directly exported variable class expressions", async (t) => {
  const { messages } = await (classResults ??= classDiagnostics(t));
  assert.deepEqual(
    messages
      .filter(({ file }) => file === "variable-expression.ts")
      .map(({ message }) => message)
      .toSorted(),
    [
      'Missing TSDoc for exported public API method "constructor".',
      'Missing TSDoc for exported public API method "protectedMissing".',
      'Missing TSDoc for exported public API method "publicMissing".',
      'Use multiline TSDoc with opening and closing delimiters on separate lines for exported method "invalid".'
    ]
  );
});

await test("TSDoc checks members of directly default-exported class expressions", async (t) => {
  const { documented, messages } = await (classResults ??= classDiagnostics(t));
  assert.deepEqual(documented, {
    diagnostics: [],
    status: 0
  });
  assert.deepEqual(
    messages
      .filter(({ file }) => file === "default-undocumented.ts")
      .map(({ message }) => message)
      .toSorted(),
    [
      'Missing TSDoc for exported public API method "constructor".',
      'Missing TSDoc for exported public API method "run".',
      'Missing TSDoc for exported public API property "status".',
      'Use multiline TSDoc with opening and closing delimiters on separate lines for exported method "read".'
    ]
  );
});

await test("TSDoc checks class members exposed by TypeScript export assignments", async (t) => {
  const { messages } = await (classResults ??= classDiagnostics(t));
  assert.deepEqual(
    messages
      .filter(
        ({ file }) =>
          file !== "variable-expression.ts" &&
          file !== "default-undocumented.ts"
      )
      .map(({ file, message }) => `${file}: ${message}`)
      .toSorted(),
    [
      'bound-expression.ts: Missing TSDoc for exported public API method "constructor".',
      'bound-expression.ts: Missing TSDoc for exported public API property "status".',
      'bound-expression.ts: Use multiline TSDoc with opening and closing delimiters on separate lines for exported method "read".',
      'direct-expression.ts: Missing TSDoc for exported public API method "run".',
      'missing.ts: Missing TSDoc for exported public API method "read".',
      'undocumented-assignment.ts: Missing TSDoc for exported public API export assignment "=".'
    ]
  );
});

await test("comment lint reports loose body and module comments once and honors language matching", async (t) => {
  const { accepted, rejected, matchingFiles, nonmatchingFiles } =
    await (defaultResults ??= defaultDiagnostics(t));
  assert.equal(accepted.status, 0);
  assert.deepEqual(diagnosticsForFiles(accepted.diagnostics, ["clean.ts"]), []);
  assert.equal(rejected.status, 1);
  const reportedFiles = diagnosticsForFiles(rejected.diagnostics, [
    ...matchingFiles,
    ...nonmatchingFiles
  ]).flatMap((entry) => {
    assert.ok(isObject(entry));
    if (entry.code !== "comments(no-body-comments)") {
      return [];
    }
    assert.equal(
      entry.message,
      "Delete comments that restate code. Remove dead code and fix workarounds. Use declaration docs for contracts the code cannot express."
    );
    return [entry.filename];
  });
  assert.deepEqual(
    reportedFiles.toSorted((a, b) => String(a).localeCompare(String(b))),
    matchingFiles
      .flatMap((file) => [file, file, file, file, file])
      .toSorted((a, b) => a.localeCompare(b))
  );
});

await test("root lint accepts concise JSDoc and rejects empty blocks and unexplained suppressions", async (t) => {
  const { accepted, rejected } = await (defaultResults ??=
    defaultDiagnostics(t));
  assert.equal(accepted.status, 0);
  assert.deepEqual(
    diagnosticsForFiles(accepted.diagnostics, ["labels.js"]),
    []
  );
  assert.equal(rejected.status, 1);
  assert.deepEqual(
    diagnosticsForFiles(rejected.diagnostics, ["blank.js", "suppression.ts"])
      .map((entry) => {
        assert.ok(isObject(entry));
        assert.ok(typeof entry.code === "string");
        return entry.code;
      })
      .toSorted((a, b) => a.localeCompare(b)),
    ["jsdoc(no-blank-blocks)", "typescript(ban-ts-comment)"]
  );
});

await test("bundled pnpm samples accept their frozen lockfiles", async (t) => {
  const root = path.resolve(
    import.meta.dirname,
    "../skills/development/assets"
  );
  const directory = await mkdtemp(
    path.join(tmpdir(), "workgraph-sample-lock-")
  );
  t.after(async () => {
    await rm(directory, { force: true, recursive: true });
  });
  for (const sample of ["markdown", "nodejs"]) {
    const cwd = path.join(directory, sample);
    mkdirSync(cwd);
    for (const file of [
      "package.json",
      "pnpm-workspace.yaml",
      "pnpm-lock.yaml"
    ]) {
      writeFileSync(
        path.join(cwd, file),
        readFileSync(path.join(root, sample, file))
      );
    }
    const result = spawnSync(
      "pnpm",
      ["install", "--lockfile-only", "--frozen-lockfile"],
      { cwd, encoding: "utf-8", timeout: 120_000 }
    );
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stdout + result.stderr);
  }
});
