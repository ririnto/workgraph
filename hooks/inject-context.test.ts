import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import type { SpawnSyncReturns } from "node:child_process";
import { once } from "node:events";
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { text as streamText } from "node:stream/consumers";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { fileURLToPath } from "node:url";

/**
 * @param value Parsed JSON value.
 * @returns Whether the value is an object.
 */
const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/**
 * @param text JSON document.
 * @returns Parsed object.
 */
const parseObject = (text: string): Record<string, unknown> => {
  const value: unknown = JSON.parse(text);
  assert.ok(isObject(value));
  return value;
};

const script = fileURLToPath(new URL("inject-context.ts", import.meta.url));
const skills = fileURLToPath(new URL("../skills/", import.meta.url));
const roles: [string, string][] = [
  ["SessionStart", "main-agent-contract"],
  ["SubagentStart", "subagent-context"]
];
const hosts = ["claude", "codex"];
const hostReferenceFiles: Record<string, string> = {
  claude: "claude-code.md",
  codex: "codex.md"
};
const roleFiles = roles.flatMap(([, name]) => [
  `${name}/SKILL.md`,
  ...hosts.map((host) => `${name}/references/${hostReferenceFiles[host]}`)
]);
/**
 * @param args Hook arguments.
 * @param scriptPath Hook script path.
 * @returns Hook exit status and output.
 */
const runHook = (
  args: string[],
  scriptPath: string = script
): SpawnSyncReturns<string> =>
  spawnSync(process.execPath, [scriptPath, ...args], {
    cwd: tmpdir(),
    encoding: "utf-8",
    timeout: 5000
  });

/**
 * @param command Hook command.
 * @param env Hook environment overrides.
 * @returns Hook exit status and output.
 */
const runConfiguredHook = (
  command: string,
  env: NodeJS.ProcessEnv
): SpawnSyncReturns<string> =>
  spawnSync(command, {
    cwd: tmpdir(),
    encoding: "utf-8",
    env: { ...process.env, PATH: path.dirname(process.execPath), ...env },
    shell: true,
    timeout: 5000
  });

/**
 * @param t Test lifecycle.
 * @returns Root of the relocated plugin.
 */
const copyPlugin = (t: TestContext): string => {
  const root = mkdtempSync(path.join(tmpdir(), "workgraph skills "));
  t.after(() => {
    rmSync(root, { force: true, recursive: true });
  });
  mkdirSync(path.join(root, "hooks"));
  copyFileSync(script, path.join(root, "hooks", "inject-context.ts"));
  for (const filename of [
    ".claude-plugin/plugin.json",
    ".codex-plugin/plugin.json",
    "hooks/claude-hooks.json",
    "hooks/codex-hooks.json",
    ...roleFiles.map((file) => `skills/${file}`)
  ]) {
    const destination = path.join(root, filename);
    mkdirSync(path.dirname(destination), { recursive: true });
    copyFileSync(new URL(`../${filename}`, import.meta.url), destination);
  }
  return root;
};

/**
 * @param output Hook output.
 * @param event Hook event.
 * @param host Execution host.
 * @param rootSkills Skill root.
 * @param body Expected body.
 */
const assertOutput = (
  output: unknown,
  event: string,
  host: string,
  rootSkills: string = skills,
  body = ""
) => {
  assert.ok(isObject(output));
  assert.ok(isObject(output.hookSpecificOutput));
  assert.ok(typeof output.hookSpecificOutput.additionalContext === "string");
  const name =
    event === "SessionStart" ? "main-agent-contract" : "subagent-context";
  const source = realpathSync(path.join(rootSkills, name, "SKILL.md"));
  const reference = realpathSync(
    path.join(rootSkills, name, "references", hostReferenceFiles[host])
  );
  const content = readFileSync(source, "utf-8");
  const guidance = readFileSync(reference, "utf-8");
  const { additionalContext: context, hookEventName } =
    output.hookSpecificOutput;
  assert.equal(hookEventName, event);
  const [roleContext, referenceContext, extra] = context.split(
    `\n\nWorkgraph ${host} guidance loaded from `
  );
  assert.equal(extra, undefined);
  const [skillFragment, skillNotice, extraNotice] = roleContext.split(
    "\n\nWorkgraph instructions loaded from "
  );
  assert.equal(extraNotice, undefined);
  assert.equal(
    skillNotice,
    `${host === "claude" ? path.basename(source) : source}.\nThe active execution host is ${host === "claude" ? "Claude Code" : "Codex"}.\n${host === "claude" ? "The complete skill body is already loaded above, without YAML frontmatter." : "The complete skill file is already loaded above, including YAML frontmatter."}`
  );
  const [location, referenceBody] = referenceContext.split(
    ".\nThe complete reference content is already loaded below.\n\n"
  );
  if (host === "claude") {
    const match =
      /^Base directory for this skill: (?<directory>[^\n]+)\n\n(?<deliveredBody>[\s\S]*)$/u.exec(
        skillFragment
      );
    assert.ok(match?.groups);
    const { directory, deliveredBody } = match.groups;
    assert.equal(directory, path.dirname(source));
    assert.equal(path.resolve(directory, location), reference);
    assert.equal(
      deliveredBody,
      (body || content.split("\n---\n").slice(1).join("\n---\n")).trimStart()
    );
    const lines = referenceBody.split("\n");
    assert.deepEqual(
      lines.map((line) => line.slice(0, line.indexOf("\t"))),
      lines.map((_, index) => String(index + 1))
    );
    assert.equal(
      lines.map((line) => line.slice(line.indexOf("\t") + 1)).join("\n"),
      guidance.replaceAll("\r", "")
    );
  } else {
    assert.equal(location, reference);
    assert.equal(referenceBody, guidance);
    assert.equal(
      skillFragment,
      `<skill>\n<name>workgraph:${name}</name>\n<path>${source}</path>\n${content}\n</skill>`
    );
  }
};

/**
 * @param result Hook process result.
 * @param file Skill file.
 * @param detail Expected error.
 */
const assertFileFailure = (
  result: SpawnSyncReturns<string>,
  file: string,
  detail: string
) => {
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stdout, "");
  assert.equal(
    result.stderr,
    `inject-context: cannot load instruction file ${file}: ${detail}\n`
  );
};

/**
 * @param target Missing file path.
 * @returns Expected filesystem diagnostic.
 */
const missingFileDetail = (target: string): string =>
  `ENOENT: no such file or directory, lstat '${path.join(realpathSync(path.dirname(target)), path.basename(target))}'`;
const emptyFileDetail =
  "empty instructions or missing required skill frontmatter";
const directoryDetail = "EISDIR: illegal operation on a directory, read";

await test("Claude contexts stay inline with long plugin paths and LF or CRLF", (t) => {
  const parent = realpathSync(copyPlugin(t));
  const rootLength = Math.max(311, parent.length + 202);
  const root = path.join(
    parent,
    "a".repeat(100),
    "b".repeat(rootLength - parent.length - 102)
  );
  mkdirSync(path.join(root, "hooks"), { recursive: true });
  assert.equal(realpathSync(root).length, rootLength);
  copyFileSync(script, path.join(root, "hooks", "inject-context.ts"));
  cpSync(path.join(parent, "skills"), path.join(root, "skills"), {
    recursive: true
  });
  for (const newline of ["\n", "\r\n"]) {
    for (const [event, name] of roles) {
      const content = readFileSync(
        path.join(skills, name, "SKILL.md"),
        "utf-8"
      );
      writeFileSync(
        path.join(root, "skills", name, "SKILL.md"),
        content.replaceAll("\n", newline)
      );
      writeFileSync(
        path.join(root, "skills", name, "references", "claude-code.md"),
        readFileSync(
          path.join(skills, name, "references", "claude-code.md"),
          "utf-8"
        ).replaceAll("\n", newline)
      );
      const result = runHook(
        [event, "claude"],
        path.join(root, "hooks", "inject-context.ts")
      );
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stderr, "");
      const output = parseObject(result.stdout);
      assert.ok(isObject(output.hookSpecificOutput));
      assert.ok(
        typeof output.hookSpecificOutput.additionalContext === "string"
      );
      assertOutput(
        output,
        event,
        "claude",
        path.join(root, "skills"),
        content.slice(content.indexOf("\n---\n") + 5).replaceAll("\n", newline)
      );
      const contextLength = output.hookSpecificOutput.additionalContext.length;
      t.diagnostic(
        `${event} ${newline === "\n" ? "LF" : "CRLF"}: ${contextLength} characters at canonical root length ${rootLength}`
      );
      assert.ok(
        contextLength <= 9750,
        `Claude ${event} lacks inline context headroom (${contextLength} characters)`
      );
    }
  }
});

await test("configured Claude hooks load relocated skills and references with LF or CRLF", (t) => {
  const root = copyPlugin(t);
  const descriptor = parseObject(
    readFileSync(path.join(root, ".claude-plugin/plugin.json"), "utf-8")
  );
  assert.ok(typeof descriptor.hooks === "string");
  const config = parseObject(
    readFileSync(path.resolve(root, descriptor.hooks), "utf-8")
  );
  assert.ok(isObject(config.hooks));
  assert.deepEqual(
    new Set(Object.keys(config.hooks)),
    new Set(["SessionStart", "SubagentStart"])
  );
  for (const [event, name] of roles) {
    const entries: unknown = config.hooks[event];
    assert.ok(Array.isArray(entries));
    assert.equal(entries.length, 1);
    const checkedEntries: unknown[] = entries;
    const [entry] = checkedEntries;
    assert.ok(isObject(entry));
    assert.equal(entry.matcher, undefined);
    assert.ok(Array.isArray(entry.hooks));
    assert.equal(entry.hooks.length, 1);
    const checkedHooks: unknown[] = entry.hooks;
    const [hook] = checkedHooks;
    assert.ok(isObject(hook));
    assert.ok(typeof hook.command === "string");
    assert.equal(hook.type, "command");
    assert.equal(hook.async, undefined);
    assert.equal(
      hook.command,
      `node "\${CLAUDE_PLUGIN_ROOT}/hooks/inject-context.ts" ${event} claude`
    );
    for (const newline of ["\n", "\r\n"]) {
      const body =
        `\n# Relocated ${event}\n\nUse the copied skill.\n\n---\n\nKeep body separators.\n`.replaceAll(
          "\n",
          newline
        );
      writeFileSync(
        path.join(root, "skills", name, "SKILL.md"),
        `---\nname: ${name}\ndescription: |\n  Keep --- in metadata.\n  Keep inline dashes ---\n---\n`.replaceAll(
          "\n",
          newline
        ) + body
      );
      for (const host of hosts) {
        writeFileSync(
          path.join(
            root,
            "skills",
            name,
            "references",
            hostReferenceFiles[host]
          ),
          `\n# Only ${host}\n\nUse ${host} guidance.\n`.replaceAll(
            "\n",
            newline
          )
        );
      }
      const result = runConfiguredHook(hook.command, {
        CLAUDE_PLUGIN_ROOT: root
      });
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stderr, "");
      assertOutput(
        JSON.parse(result.stdout),
        event,
        "claude",
        path.join(root, "skills"),
        body
      );
      const codex = runHook(
        [event, "codex"],
        path.join(root, "hooks", "inject-context.ts")
      );
      assert.equal(codex.status, 0, codex.stderr);
      assertOutput(
        JSON.parse(codex.stdout),
        event,
        "codex",
        path.join(root, "skills"),
        body
      );
    }
  }
});

await test("native Skill and Read fragments preserve host-specific BOM, CRLF, and terminal whitespace", (t) => {
  const root = copyPlugin(t);
  const body = "# Exact role\r\nKeep terminal spaces. \t\r\n\r\n";
  const guidance =
    "\uFEFF# Guidance\r\n\r\nKeep spaces. \t\r\nTerminal lone CR.\r\n\r";
  for (const [event, name] of roles) {
    const raw = `\uFEFF---\r\nname: ${name}\r\n---\r\n\r\n \t\r\n  ${body}`;
    writeFileSync(path.join(root, "skills", name, "SKILL.md"), raw);
    for (const host of hosts) {
      writeFileSync(
        path.join(root, "skills", name, "references", hostReferenceFiles[host]),
        guidance
      );
      const source = realpathSync(path.join(root, "skills", name, "SKILL.md"));
      const result = runHook(
        [event, host],
        path.join(root, "hooks", "inject-context.ts")
      );
      assert.equal(result.status, 0, result.stderr);
      const fragment =
        host === "claude"
          ? `Base directory for this skill: ${path.dirname(source)}\n\n${body}`
          : `<skill>\n<name>workgraph:${name}</name>\n<path>${source}</path>\n${raw}\n</skill>`;
      const referenceSource = realpathSync(
        path.join(root, "skills", name, "references", hostReferenceFiles[host])
      );
      const reference = `\n\nWorkgraph ${host} guidance loaded from ${host === "claude" ? path.relative(path.dirname(source), referenceSource) : referenceSource}.\nThe complete reference content is already loaded below.\n\n${host === "claude" ? "1\t# Guidance\n2\t\n3\tKeep spaces. \t\n4\tTerminal lone CR.\n5\t" : guidance}`;
      assert.deepEqual(JSON.parse(result.stdout), {
        hookSpecificOutput: {
          additionalContext: `${fragment}\n\nWorkgraph instructions loaded from ${host === "claude" ? path.basename(source) : source}.\nThe active execution host is ${host === "claude" ? "Claude Code" : "Codex"}.\n${host === "claude" ? "The complete skill body is already loaded above, without YAML frontmatter." : "The complete skill file is already loaded above, including YAML frontmatter."}${reference}`,
          hookEventName: event
        }
      });
    }
  }
});

await test("source metadata resolves symlinked instructions to their real paths", (t) => {
  const root = copyPlugin(t);
  for (const file of roleFiles) {
    const target = path.join(root, "skills", file);
    const source = file.includes("/references/")
      ? path.join(root, "host sources", `${file}.source`)
      : `${target}.source`;
    mkdirSync(path.dirname(source), { recursive: true });
    copyFileSync(target, source);
    rmSync(target);
    symlinkSync(source, target);
  }
  for (const [event] of roles) {
    for (const host of hosts) {
      const result = runHook(
        [event, host],
        path.join(root, "hooks", "inject-context.ts")
      );
      assert.equal(result.status, 0, result.stderr);
      assert.equal(result.stderr, "");
      assertOutput(
        JSON.parse(result.stdout),
        event,
        host,
        path.join(root, "skills")
      );
    }
  }
});

await test("configured Codex hooks load complete relocated skill files without a context limit", (t) => {
  const root = copyPlugin(t);
  const descriptor = parseObject(
    readFileSync(path.join(root, ".codex-plugin/plugin.json"), "utf-8")
  );
  assert.ok(typeof descriptor.skills === "string");
  assert.ok(typeof descriptor.hooks === "string");
  const selectedSkills = path.resolve(root, descriptor.skills);
  const selectedHooks = path.resolve(root, descriptor.hooks);
  assert.equal(
    realpathSync(selectedSkills),
    realpathSync(path.join(root, "skills"))
  );
  assert.equal(
    realpathSync(selectedHooks),
    realpathSync(path.join(root, "hooks", "codex-hooks.json"))
  );
  const config = parseObject(readFileSync(selectedHooks, "utf-8"));
  assert.ok(isObject(config.hooks));
  assert.deepEqual(
    new Set(Object.keys(config.hooks)),
    new Set(["SessionStart", "SubagentStart"])
  );
  for (const [event] of roles) {
    const entries: unknown = config.hooks[event];
    assert.ok(Array.isArray(entries));
    assert.equal(entries.length, 1);
    const checkedEntries: unknown[] = entries;
    const [entry] = checkedEntries;
    assert.ok(isObject(entry));
    assert.equal(entry.matcher, undefined);
    assert.ok(Array.isArray(entry.hooks));
    assert.equal(entry.hooks.length, 1);
    const checkedHooks: unknown[] = entry.hooks;
    const [hook] = checkedHooks;
    assert.ok(isObject(hook));
    assert.ok(typeof hook.command === "string");
    assert.equal(hook.type, "command");
    assert.equal(hook.async, undefined);
    assert.equal(hook.timeout, 30);
    assert.equal(hook.additionalContextLimit, 0);
    assert.equal(
      hook.command,
      `node "\${PLUGIN_ROOT}/hooks/inject-context.ts" ${event} codex`
    );
    const result = runConfiguredHook(hook.command, {
      PLUGIN_ROOT: root
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    assertOutput(JSON.parse(result.stdout), event, "codex", selectedSkills);
  }
});

await test("Codex delimiter lines preserve raw files and remove Claude body prefixes", (t) => {
  const root = copyPlugin(t);
  for (const [event, name] of roles) {
    for (const newline of ["\n", "\r\n"]) {
      const body =
        `  Remaining metadata text.\n---\n\n# Role\nKeep body spaces. \t\n`.replaceAll(
          "\n",
          newline
        );
      writeFileSync(
        path.join(root, "skills", name, "SKILL.md"),
        ` \t--- \t\nname: ${name}\ndescription: |\n  First metadata line.\n  --- \t\n`.replaceAll(
          "\n",
          newline
        ) + body
      );
      for (const host of hosts) {
        const result = runHook(
          [event, host],
          path.join(root, "hooks", "inject-context.ts")
        );
        assert.equal(result.status, 0, result.stderr);
        assert.equal(result.stderr, "");
        assertOutput(
          JSON.parse(result.stdout),
          event,
          host,
          path.join(root, "skills"),
          body
        );
      }
    }
  }
});

await test("each role and host loads without other skills or the unselected host reference", (t) => {
  for (const [event, name] of roles) {
    for (const host of hosts) {
      const root = copyPlugin(t);
      for (const other of readdirSync(path.join(root, "skills"))) {
        if (other !== name) {
          rmSync(path.join(root, "skills", other), { recursive: true });
        }
      }
      rmSync(
        path.join(
          root,
          "skills",
          name,
          "references",
          hostReferenceFiles[host === "claude" ? "codex" : "claude"]
        )
      );
      const result = runHook(
        [event, host],
        path.join(root, "hooks", "inject-context.ts")
      );
      assert.equal(result.status, 0, result.stderr);
      assertOutput(
        JSON.parse(result.stdout),
        event,
        host,
        path.join(root, "skills")
      );
    }
  }
});

await test("invalid or legacy arguments produce no context", () => {
  const cases: [string[], string][] = [
    [[], "expected exactly one hook event and one host"],
    [["SessionStart"], "expected exactly one hook event and one host"],
    [["unknown", "claude"], "unsupported hook event: unknown"],
    [["SessionStart", "unknown"], "unsupported host: unknown"],
    [["SessionStart", "Claude"], "unsupported host: Claude"],
    [["claude", "SessionStart"], "unsupported hook event: claude"],
    [
      ["SessionStart", "claude", "extra"],
      "expected exactly one hook event and one host"
    ]
  ];
  for (const [args, message] of cases) {
    const result = runHook(args);
    assert.equal(result.status, 2, JSON.stringify(args));
    assert.equal(result.stdout, "");
    assert.equal(result.stderr, `inject-context: ${message}\n`);
  }
});

await Promise.all(
  roles.map(async ([event, name]) => {
    const file = `${name}/SKILL.md`;
    await test(`${event} ${file}: missing, empty, or unreadable instructions produce no partial output`, (t) => {
      const root = copyPlugin(t);
      const target = path.join(root, "skills", file);
      const copiedScript = path.join(root, "hooks", "inject-context.ts");
      rmSync(target);
      assertFileFailure(
        runHook([event, "claude"], copiedScript),
        file,
        missingFileDetail(target)
      );
      writeFileSync(target, " \n\t\n");
      assertFileFailure(
        runHook([event, "claude"], copiedScript),
        file,
        emptyFileDetail
      );
      rmSync(target);
      mkdirSync(target);
      assertFileFailure(
        runHook([event, "claude"], copiedScript),
        file,
        directoryDetail
      );
    });
  })
);

await test("invalid frontmatter or empty prose produces no partial output on either host", async (t) => {
  const root = copyPlugin(t);
  const file = "main-agent-contract/SKILL.md";
  const copiedScript = path.join(root, "hooks", "inject-context.ts");
  const sources = [
    "# No frontmatter\n\nRole instructions.",
    "---\n---\n# Empty frontmatter\n",
    "---\n \t\n---\n# Whitespace frontmatter\n",
    "---\nname: main-agent-contract\n",
    "---\nname: main-agent-contract\n--- trailing text\n# Role\n",
    "---\nname: main-agent-contract\n---",
    "---\nname: main-agent-contract\n---\n \t\n"
  ].values();
  const checkNext = async (): Promise<void> => {
    const { done, value: source } = sources.next();
    if (done !== true) {
      writeFileSync(path.join(root, "skills", file), source);
      const results = await Promise.allSettled(
        hosts.map(async (host) => {
          const child = spawn(
            process.execPath,
            [copiedScript, "SessionStart", host],
            { cwd: tmpdir(), stdio: ["ignore", "pipe", "pipe"], timeout: 5000 }
          );
          const [completion, stdout, stderr]: [unknown[], string, string] =
            await Promise.all([
              once(child, "close"),
              streamText(child.stdout),
              streamText(child.stderr)
            ]);
          assert.equal(completion[0], 1, stderr);
          assert.equal(stdout, "");
          assert.equal(
            stderr,
            `inject-context: cannot load instruction file ${file}: ${emptyFileDetail}\n`
          );
        })
      );
      for (const result of results) {
        if (result.status === "rejected") {
          throw result.reason;
        }
      }
      await checkNext();
    }
  };
  await checkNext();
});

await Promise.all(
  roles.flatMap(([event, name]) =>
    hosts.map(async (host) => {
      await test(`${name} ${host}: missing, empty, or unreadable host reference produces no partial output`, (t) => {
        const root = copyPlugin(t);
        const file = `${name}/references/${hostReferenceFiles[host]}`;
        const target = path.join(root, "skills", file);
        const copiedScript = path.join(root, "hooks", "inject-context.ts");
        rmSync(target);
        assertFileFailure(
          runHook([event, host], copiedScript),
          file,
          missingFileDetail(target)
        );
        writeFileSync(target, " \n\t\n");
        assertFileFailure(
          runHook([event, host], copiedScript),
          file,
          emptyFileDetail
        );
        rmSync(target);
        mkdirSync(target);
        assertFileFailure(
          runHook([event, host], copiedScript),
          file,
          directoryDetail
        );
      });
    })
  )
);
