import { existsSync, readFileSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const roleSkills = ["main-agent-contract", "subagent-context"] as const;
const hostCommand =
  /\b(?:claude|codex|copilot|cursor)\s+(?:plugin\b|--\w|-\w)/iu;
const tierGuidance =
  /\b(?:lowest|higher|cheapest)\s+sufficient\s+model\b|\bmodel\s+tier\b/iu;

/**
 * Report the first match of a pattern with its source line.
 * @param file Repository-relative path.
 * @param content File content.
 * @param pattern Boundary pattern.
 * @param message Diagnostic text.
 * @param errors Diagnostic sink.
 */
const report = (
  file: string,
  content: string,
  pattern: RegExp,
  message: string,
  errors: string[]
): void => {
  const match = pattern.exec(content);
  if (match !== null) {
    const line = content.slice(0, match.index).split("\n").length;
    errors.push(`${file}:${line}: ${message}`);
  }
};

/**
 * Keep common role bodies host-neutral and host references host-pure.
 * @param sources Repository-relative path to content.
 * @returns Diagnostics.
 */
export const validateInstructionBoundaries = (
  sources: Readonly<Record<string, string>>
): string[] => {
  const errors: string[] = [];
  for (const [file, content] of Object.entries(sources)) {
    if (file.endsWith("/references/claude-code.md")) {
      report(
        file,
        content,
        /\bCodex\b/u,
        "Claude guidance must not mention Codex.",
        errors
      );
    }
    if (file.endsWith("/references/codex.md")) {
      report(
        file,
        content,
        /\bClaude\b/u,
        "Codex guidance must not mention Claude.",
        errors
      );
    }
    if (roleSkills.some((role) => file === `skills/${role}/SKILL.md`)) {
      report(
        file,
        content,
        hostCommand,
        "keep host commands in the selected host reference.",
        errors
      );
      report(
        file,
        content,
        tierGuidance,
        "keep model tier selection in the active host's guidance.",
        errors
      );
    }
  }
  return errors;
};

const run = () => {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const files = [
    "skills/main-agent-contract/SKILL.md",
    "skills/main-agent-contract/references/claude-code.md",
    "skills/main-agent-contract/references/codex.md",
    "skills/subagent-context/SKILL.md",
    "skills/subagent-context/references/claude-code.md",
    "skills/subagent-context/references/codex.md"
  ];
  const sources = Object.fromEntries(
    files.map((file) => [
      file,
      readFileSync(new URL(file, `file://${root}`), "utf-8")
    ])
  );
  const errors = validateInstructionBoundaries(sources);
  if (errors.length > 0) {
    for (const error of errors) {
      process.stderr.write(`${error}\n`);
    }
    process.exitCode = 1;
  } else {
    process.stdout.write("Validated instruction host boundaries.\n");
  }
};

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  realpathSync(import.meta.filename) === realpathSync(process.argv[1])
) {
  run();
}
