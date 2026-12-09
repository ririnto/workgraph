import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import type { TestContext } from "node:test";

import {
  assertCommand,
  copyRepositoryFiles,
  fixtureDirectory,
  runNode,
  runNodeAsync
} from "../test/fixtures/cli.ts";

const script = "hooks/inject-context.ts";
const roles = [
  ["SessionStart", "main-agent-contract"],
  ["SubagentStart", "subagent-context"]
] as const;
type Role = (typeof roles)[number];

const hosts = ["claude", "codex"] as const;
type Host = (typeof hosts)[number];

const reference = ([, role]: Role, host: Host) =>
  `${role}/references/${host === "claude" ? "claude-code" : "codex"}.md`;
const skillPath = (root: string, file: string) =>
  path.join(root, "skills", file);
const skill = ([, role]: Role) => `${role}/SKILL.md`;
const instructions = roles.flatMap((role) => [
  skill(role),
  ...hosts.map((host) => reference(role, host))
]);
const newlines = ["\n", "\r\n"];

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const object = (value: unknown): Record<string, unknown> => {
  assert.ok(isObject(value));
  return value;
};

const fixture = (t: TestContext, files = instructions, longPath = false) => {
  const temporary = realpathSync(
    fixtureDirectory(t, "workgraph skills $value's ")
  );
  const root = longPath
    ? path.join(
        temporary,
        "a".repeat(100),
        "b".repeat(Math.max(100, 209 - temporary.length))
      )
    : temporary;
  copyRepositoryFiles(root, [
    script,
    ".claude-plugin/plugin.json",
    ".codex-plugin/plugin.json",
    "hooks/claude-hooks.json",
    "hooks/codex-hooks.json",
    ...files.map((file) => `skills/${file}`)
  ]);
  if (longPath) {
    assert.ok(realpathSync(root).length >= 311);
  }
  return root;
};

const runHook = (root: string, ...args: string[]) =>
  runNode([path.join(root, script), ...args]);

const assertContext = (
  result: ReturnType<typeof runNode>,
  root: string,
  role: Role,
  host: Host,
  expected: { body?: string; guidance?: string } = {}
) => {
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  const [event, name] = role;
  const source = realpathSync(skillPath(root, skill(role)));
  const hostSource = realpathSync(skillPath(root, reference(role, host)));
  const content = readFileSync(source, "utf-8");
  const guidance = readFileSync(hostSource, "utf-8");
  const claude = host === "claude";
  const directory = path.dirname(source);
  const body =
    expected.body ?? content.split("\n---\n").slice(1).join("\n---\n");
  const fragment = claude
    ? `Base directory for this skill: ${directory}\n\n${body.trimStart()}`
    : `<skill>\n<name>workgraph:${name}</name>\n<path>${source}</path>\n${content}\n</skill>`;
  const formattedGuidance = claude
    ? (expected.guidance ??
      guidance
        .replaceAll("\r", "")
        .split("\n")
        .map((line, i) => `${i + 1}\t${line}`)
        .join("\n"))
    : guidance;
  const context = [
    fragment,
    `Workgraph instructions loaded from ${claude ? path.basename(source) : source}.\nThe active execution host is ${claude ? "Claude Code" : "Codex"}.\n${claude ? "The complete skill body is already loaded above, without YAML frontmatter." : "The complete skill file is already loaded above, including YAML frontmatter."}`,
    `Workgraph ${host} guidance loaded from ${claude ? path.relative(directory, hostSource) : hostSource}.\nThe complete reference content is already loaded below.`,
    formattedGuidance
  ].join("\n\n");
  assert.deepEqual(JSON.parse(result.stdout), {
    hookSpecificOutput: { additionalContext: context, hookEventName: event }
  });
  return context;
};

const first = (entries: unknown) => {
  assert.ok(Array.isArray(entries));
  return object(entries[0]);
};

const configuredRunner = (root: string, host: Host) => {
  const manifest = object(
    JSON.parse(
      readFileSync(path.join(root, `.${host}-plugin/plugin.json`), "utf-8")
    )
  );
  assert.ok(typeof manifest.hooks === "string");
  const filename = path.resolve(root, manifest.hooks);
  const hooks = object(
    object(JSON.parse(readFileSync(filename, "utf-8"))).hooks
  );
  return ([event]: Role) => {
    const hook = first(first(hooks[event]).hooks);
    assert.ok(typeof hook.command === "string");
    const options = {
      cwd: tmpdir(),
      encoding: "utf-8",
      timeout: 5000,
      env: { ...process.env, PATH: path.dirname(process.execPath) }
    } as const;
    if (host === "codex") {
      return spawnSync(hook.command, {
        ...options,
        shell: true,
        env: { ...options.env, PLUGIN_ROOT: root }
      });
    }
    assert.ok(Array.isArray(hook.args));
    return spawnSync(
      hook.command,
      hook.args.map((arg: unknown) => {
        assert.ok(typeof arg === "string");
        return arg.replaceAll("${CLAUDE_PLUGIN_ROOT}", () => root);
      }),
      options
    );
  };
};

const writeSkill = (root: string, file: string, content: string) => {
  writeFileSync(skillPath(root, file), content);
};

await test("Claude contexts stay inline with long plugin paths and LF or CRLF", (t) => {
  const root = fixture(t, instructions, true);
  for (const role of roles) {
    const content = readFileSync(skillPath(root, skill(role)), "utf-8");
    const guide = readFileSync(
      skillPath(root, reference(role, "claude")),
      "utf-8"
    );
    for (const newline of newlines) {
      writeSkill(root, skill(role), content.replaceAll("\n", newline));
      writeSkill(
        root,
        reference(role, "claude"),
        guide.replaceAll("\n", newline)
      );
      const body = content
        .slice(content.indexOf("\n---\n") + 5)
        .replaceAll("\n", newline);
      const length = assertContext(
        runHook(root, role[0], "claude"),
        root,
        role,
        "claude",
        { body }
      ).length;
      t.diagnostic(
        `${role[0]} ${newline === "\n" ? "LF" : "CRLF"}: ${length} characters at canonical root length ${root.length}`
      );
      assert.ok(
        length <= 9750,
        `Claude ${role[0]} lacks inline context headroom (${length} characters)`
      );
    }
  }
});

await test("configured hooks load exact relocated skills and selected references with LF or CRLF", (t) => {
  const root = fixture(t);
  const runners = hosts.map(
    (host) => [host, configuredRunner(root, host)] as const
  );
  for (const role of roles) {
    const body = `\n# Relocated ${role[0]}\n\nUse the copied skill.\n\n---\n\nKeep body separators.\n`;
    const header = `---\nname: ${role[1]}\ndescription: |\n  Keep --- in metadata.\n  Keep inline dashes ---\n---\n`;
    for (const newline of newlines) {
      writeSkill(root, skill(role), (header + body).replaceAll("\n", newline));
      for (const host of hosts) {
        writeSkill(
          root,
          reference(role, host),
          `\n# Only ${host}\n\nUse ${host} guidance.\n`.replaceAll(
            "\n",
            newline
          )
        );
      }
      for (const [host, run] of runners) {
        assertContext(run(role), root, role, host, {
          body: body.replaceAll("\n", newline)
        });
      }
      assertContext(runHook(root, role[0], "codex"), root, role, "codex");
    }
  }
});

await test("Codex emits the complete context at the byte limit and nothing above it", (t) => {
  const root = fixture(t);
  const [role] = roles;
  const run = configuredRunner(root, "codex");
  const file = reference(role, "codex");
  const guidance = "한".repeat(1000);
  writeSkill(root, file, guidance);
  const remaining =
    12_288 - Buffer.byteLength(assertContext(run(role), root, role, "codex"));
  const atLimit = guidance + "a".repeat(remaining);
  writeSkill(root, file, atLimit);
  assertContext(run(role), root, role, "codex");
  writeSkill(root, file, `${atLimit}!`);
  assertCommand(
    run(role),
    "",
    "inject-context: Codex main-agent-contract context exceeds 12288 UTF-8 bytes\n"
  );
});

await test("native Skill and Read fragments preserve host-specific BOM, CRLF, and terminal whitespace", (t) => {
  const root = fixture(t);
  const body = "# Exact role\r\nKeep terminal spaces. \t\r\n\r\n";
  const rawGuidance =
    "\uFEFF# Guidance\r\n\r\nKeep spaces. \t\r\nTerminal lone CR.\r\n\r";
  const guidance =
    "1\t# Guidance\n2\t\n3\tKeep spaces. \t\n4\tTerminal lone CR.\n5\t";
  for (const role of roles) {
    writeSkill(
      root,
      skill(role),
      `\uFEFF---\r\nname: ${role[1]}\r\n---\r\n\r\n \t\r\n  ${body}`
    );
    for (const host of hosts) {
      writeSkill(root, reference(role, host), rawGuidance);
      assertContext(runHook(root, role[0], host), root, role, host, {
        body,
        guidance
      });
    }
  }
});

await test("configured Codex loads regular files and source metadata resolves symlinked instructions", (t) => {
  const root = fixture(t);
  const runCodex = configuredRunner(root, "codex");
  for (const role of roles) {
    assertContext(runCodex(role), root, role, "codex");
  }
  for (const file of instructions) {
    const target = skillPath(root, file);
    const source = file.includes("/references/")
      ? path.join(root, "host sources", `${file}.source`)
      : `${target}.source`;
    mkdirSync(path.dirname(source), { recursive: true });
    renameSync(target, source);
    symlinkSync(source, target);
  }
  for (const role of roles) {
    for (const host of hosts) {
      assertContext(runHook(root, role[0], host), root, role, host);
    }
    assertContext(runCodex(role), root, role, "codex");
  }
});

await test("Codex delimiter lines preserve raw files and remove Claude body prefixes", (t) => {
  const root = fixture(t);
  for (const role of roles) {
    for (const newline of newlines) {
      const body =
        "  Remaining metadata text.\n---\n\n# Role\nKeep body spaces. \t\n".replaceAll(
          "\n",
          newline
        );
      const header =
        ` \t--- \t\nname: ${role[1]}\ndescription: |\n  First metadata line.\n  --- \t\n`.replaceAll(
          "\n",
          newline
        );
      writeSkill(root, skill(role), header + body);
      for (const host of hosts) {
        assertContext(runHook(root, role[0], host), root, role, host, { body });
      }
    }
  }
});

await test("each role and host loads without other skills or the unselected host reference", (t) => {
  for (const role of roles) {
    for (const host of hosts) {
      const root = fixture(t, [skill(role), reference(role, host)]);
      assertContext(runHook(root, role[0], host), root, role, host);
    }
  }
});

await test("invalid or legacy arguments produce no context", () => {
  const arity = "expected exactly one hook event and one host";
  const cases: [string[], string][] = [
    [[], arity],
    [["SessionStart"], arity],
    [["unknown", "claude"], "unsupported hook event: unknown"],
    [["SessionStart", "unknown"], "unsupported host: unknown"],
    [["SessionStart", "Claude"], "unsupported host: Claude"],
    [["claude", "SessionStart"], "unsupported hook event: claude"],
    [["SessionStart", "claude", "extra"], arity]
  ];
  for (const [args, message] of cases) {
    const result = runHook(path.resolve(import.meta.dirname, ".."), ...args);
    assert.ifError(result.error);
    assert.equal(result.status, 2, result.stderr);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, `inject-context: ${message}\n`);
  }
});

const empty = "empty instructions or missing required skill frontmatter";

await test("missing, empty, or unreadable role and host files emit exact errors with no partial output", (t) => {
  const root = fixture(t);
  const files = roles.flatMap((role) => [
    [role, "claude", skill(role)] as const,
    ...hosts.map((host) => [role, host, reference(role, host)] as const)
  ]);
  for (const [[event], host, file] of files) {
    const target = skillPath(root, file);
    const original = readFileSync(target);
    rmSync(target);
    for (const [content, detail] of [
      [null, `ENOENT: no such file or directory, lstat '${target}'`],
      [" \n\t\n", empty],
      ["directory", "EISDIR: illegal operation on a directory, read"]
    ]) {
      if (content === "directory") {
        rmSync(target);
        mkdirSync(target);
      } else if (content !== null) {
        writeFileSync(target, content);
      }
      assertCommand(
        runHook(root, event, host),
        "",
        `inject-context: cannot load instruction file ${file}: ${detail}\n`
      );
    }
    rmSync(target, { recursive: true });
    writeFileSync(target, original);
  }
});

await test(
  "invalid frontmatter or empty prose produces no partial output on either host",
  { concurrency: 2 },
  async (t) => {
    const [role] = roles;
    const [event] = role;
    const file = skill(role);
    const header = "---\nname: main-agent-contract\n";
    const cases = {
      absent: "# No frontmatter\n\nRole instructions.",
      empty: "---\n---\n# Empty frontmatter\n",
      whitespace: "---\n \t\n---\n# Whitespace frontmatter\n",
      unclosed: header,
      "malformed closer": `${header}--- trailing text\n# Role\n`,
      "empty body": `${header}---`,
      "whitespace body": `${header}---\n \t\n`
    };
    await Promise.all(
      Object.entries(cases).map(async ([name, content]) => {
        await t.test(name, async (subtest) => {
          const root = fixture(subtest);
          writeSkill(root, file, content);
          const results = await Promise.allSettled(
            hosts.map(async (host) => {
              const result = await runNodeAsync([
                path.join(root, script),
                event,
                host
              ]);
              assertCommand(
                { ...result, error: undefined },
                "",
                `inject-context: cannot load instruction file ${file}: ${empty}\n`
              );
            })
          );
          for (const result of results) {
            if (result.status === "rejected") {
              throw result.reason;
            }
          }
        });
      })
    );
  }
);
