import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { text } from "node:stream/consumers";
import { test } from "node:test";
import type { TestContext } from "node:test";

const repo = path.resolve(import.meta.dirname, "..");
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
    mkdtempSync(path.join(tmpdir(), "workgraph skills "))
  );
  t.after(() => {
    rmSync(temporary, { recursive: true, force: true });
  });
  const rootLength = Math.max(311, temporary.length + 202);
  const root = longPath
    ? path.join(
        temporary,
        "a".repeat(100),
        "b".repeat(rootLength - temporary.length - 102)
      )
    : temporary;
  for (const filename of [
    script,
    ".claude-plugin/plugin.json",
    ".codex-plugin/plugin.json",
    "hooks/claude-hooks.json",
    "hooks/codex-hooks.json",
    ...files.map((file) => `skills/${file}`)
  ]) {
    const target = path.join(root, filename);
    mkdirSync(path.dirname(target), { recursive: true });
    copyFileSync(path.join(repo, filename), target);
  }
  if (longPath) {
    assert.equal(realpathSync(root).length, rootLength);
  }
  return root;
};

const runHook = (root: string, ...args: string[]) =>
  spawnSync(process.execPath, [path.join(root, script), ...args], {
    cwd: tmpdir(),
    encoding: "utf-8",
    timeout: 5000
  });

interface Output {
  status: number | null;
  stdout: string;
  stderr: string;
}

const assertResult = (result: Output, status: number, stderr = "") => {
  assert.equal(result.status, status, result.stderr);
  assert.equal(result.stderr, stderr);
  if (status !== 0) {
    assert.equal(result.stdout, "");
  }
};

const assertContext = (
  result: Output,
  root: string,
  role: Role,
  host: Host,
  expected: { body?: string; guidance?: string } = {}
) => {
  assertResult(result, 0);
  const [event, name] = role;
  const source = realpathSync(path.join(root, "skills", skill(role)));
  const hostSource = realpathSync(
    path.join(root, "skills", reference(role, host))
  );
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
  return context.length;
};

const one = (entries: unknown) => {
  assert.ok(Array.isArray(entries) && entries.length === 1);
  const values: unknown[] = entries;
  return object(values[0]);
};

const configuredRunner = (root: string, host: Host) => {
  const manifest = object(
    JSON.parse(
      readFileSync(path.join(root, `.${host}-plugin/plugin.json`), "utf-8")
    )
  );
  assert.ok(typeof manifest.hooks === "string");
  const filename = path.resolve(root, manifest.hooks);
  if (host === "codex") {
    assert.ok(typeof manifest.skills === "string");
    assert.equal(
      realpathSync(path.resolve(root, manifest.skills)),
      realpathSync(path.join(root, "skills"))
    );
    assert.equal(
      realpathSync(filename),
      realpathSync(path.join(root, "hooks/codex-hooks.json"))
    );
  }
  const hooks = object(
    object(JSON.parse(readFileSync(filename, "utf-8"))).hooks
  );
  assert.deepEqual(
    new Set(Object.keys(hooks)),
    new Set(roles.map(([event]) => event))
  );
  return ([event]: Role) => {
    const entry = one(hooks[event]);
    const hook = one(entry.hooks);
    const variable = host === "claude" ? "CLAUDE_PLUGIN_ROOT" : "PLUGIN_ROOT";
    assert.equal(entry.matcher, undefined);
    assert.equal(hook.type, "command");
    assert.equal(hook.async, undefined);
    if (host === "codex") {
      assert.equal(hook.timeout, 30);
      assert.equal(hook.additionalContextLimit, 0);
    }
    assert.equal(
      hook.command,
      `node "\${${variable}}/${script}" ${event} ${host}`
    );
    return spawnSync(hook.command, {
      cwd: tmpdir(),
      encoding: "utf-8",
      timeout: 5000,
      shell: true,
      env: {
        ...process.env,
        PATH: path.dirname(process.execPath),
        [variable]: root
      }
    });
  };
};

const writeSkill = (root: string, file: string, content: string) => {
  writeFileSync(path.join(root, "skills", file), content);
};

await test("Claude contexts stay inline with long plugin paths and LF or CRLF", (t) => {
  const root = fixture(t, instructions, true);
  for (const role of roles) {
    const content = readFileSync(
      path.join(root, "skills", skill(role)),
      "utf-8"
    );
    const guide = readFileSync(
      path.join(root, "skills", reference(role, "claude")),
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
      );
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

await test("configured Claude hooks load relocated skills and references with LF or CRLF", (t) => {
  const root = fixture(t);
  const run = configuredRunner(root, "claude");
  for (const role of roles) {
    for (const newline of newlines) {
      const body = `\n# Relocated ${role[0]}\n\nUse the copied skill.\n\n---\n\nKeep body separators.\n`;
      const header = `---\nname: ${role[1]}\ndescription: |\n  Keep --- in metadata.\n  Keep inline dashes ---\n---\n`;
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
      assertContext(run(role), root, role, "claude", {
        body: body.replaceAll("\n", newline)
      });
      assertContext(runHook(root, role[0], "codex"), root, role, "codex");
    }
  }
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

await test("source metadata resolves symlinked instructions to their real paths", (t) => {
  const root = fixture(t);
  for (const file of instructions) {
    const target = path.join(root, "skills", file);
    const source = file.includes("/references/")
      ? path.join(root, "host sources", `${file}.source`)
      : `${target}.source`;
    mkdirSync(path.dirname(source), { recursive: true });
    copyFileSync(target, source);
    rmSync(target);
    symlinkSync(source, target);
  }
  for (const role of roles) {
    for (const host of hosts) {
      assertContext(runHook(root, role[0], host), root, role, host);
    }
  }
});

await test("configured Codex hooks load complete relocated skill files without a context limit", (t) => {
  const root = fixture(t);
  const run = configuredRunner(root, "codex");
  for (const role of roles) {
    assertContext(run(role), root, role, "codex");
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
    assertResult(runHook(repo, ...args), 2, `inject-context: ${message}\n`);
  }
});

const empty = "empty instructions or missing required skill frontmatter";
const fileError = (file: string, detail: string) =>
  `inject-context: cannot load instruction file ${file}: ${detail}\n`;

const assertUnavailable = (
  t: TestContext,
  [event]: Role,
  host: Host,
  file: string
) => {
  const root = fixture(t);
  const target = path.join(root, "skills", file);
  rmSync(target);
  assertResult(
    runHook(root, event, host),
    1,
    fileError(file, `ENOENT: no such file or directory, lstat '${target}'`)
  );
  writeFileSync(target, " \n\t\n");
  assertResult(runHook(root, event, host), 1, fileError(file, empty));
  rmSync(target);
  mkdirSync(target);
  assertResult(
    runHook(root, event, host),
    1,
    fileError(file, "EISDIR: illegal operation on a directory, read")
  );
};

await Promise.all(
  roles.map(async (role) => {
    await test(`${role[0]} ${skill(role)}: missing, empty, or unreadable instructions produce no partial output`, (t) => {
      assertUnavailable(t, role, "claude", skill(role));
    });
  })
);

await test("invalid frontmatter or empty prose produces no partial output on either host", async (t) => {
  const root = fixture(t);
  const file = skill(roles[0]);
  const header = "---\nname: main-agent-contract\n";
  const sources = [
    "# No frontmatter\n\nRole instructions.",
    "---\n---\n# Empty frontmatter\n",
    "---\n \t\n---\n# Whitespace frontmatter\n",
    header,
    `${header}--- trailing text\n# Role\n`,
    `${header}---`,
    `${header}---\n \t\n`
  ].values();
  const checkNext = async (): Promise<void> => {
    const { done, value: source } = sources.next();
    if (done === true) {
      return;
    }
    writeSkill(root, file, source);
    const results = await Promise.allSettled(
      hosts.map(async (host) => {
        const child = spawn(
          process.execPath,
          [path.join(root, script), "SessionStart", host],
          {
            cwd: tmpdir(),
            stdio: ["ignore", "pipe", "pipe"],
            timeout: 5000
          }
        );
        const [, stdout, stderr] = await Promise.all([
          once(child, "close"),
          text(child.stdout),
          text(child.stderr)
        ]);
        assertResult(
          { status: child.exitCode, stdout, stderr },
          1,
          fileError(file, empty)
        );
      })
    );
    for (const result of results) {
      if (result.status === "rejected") {
        throw result.reason;
      }
    }
    await checkNext();
  };
  await checkNext();
});

await Promise.all(
  roles.flatMap((role) =>
    hosts.map(async (host) => {
      await test(`${role[1]} ${host}: missing, empty, or unreadable host reference produces no partial output`, (t) => {
        assertUnavailable(t, role, host, reference(role, host));
      });
    })
  )
);
