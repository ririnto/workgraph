import path from "node:path";

import type { Rule } from "markdownlint";

const hostCommand =
  /\b(?:claude|codex|copilot|cursor)\s+(?:plugin\b|--\w|-\w)/iu;
const tierGuidance =
  /\b(?:lowest|higher|cheapest)\s+sufficient\s+model\b|\bmodel\s+tier\b/iu;

/**
 * Keep common role bodies host-neutral and host references host-pure.
 * The rule reads source lines so diagnostics name the exact line.
 */
export default {
  description:
    "Common role bodies stay host-neutral and host references stay host-pure",
  function: ({ name, lines }, onError) => {
    const file = path.relative(process.cwd(), name);
    const isRole =
      path.matchesGlob(file, "skills/main-agent-contract/SKILL.md") ||
      path.matchesGlob(file, "skills/subagent-context/SKILL.md");
    const isClaude = path.matchesGlob(
      file,
      "skills/*/references/claude-code.md"
    );
    const isCodex = path.matchesGlob(file, "skills/*/references/codex.md");
    if (isRole || isClaude || isCodex) {
      for (const [index, line] of lines.entries()) {
        const lineNumber = index + 1;
        if (isRole && hostCommand.test(line)) {
          onError({
            detail: "Keep host commands in the selected host reference.",
            lineNumber
          });
        }
        if (isRole && tierGuidance.test(line)) {
          onError({
            detail: "Keep model tier selection in the active host's guidance.",
            lineNumber
          });
        }
        if (isClaude && /\bCodex\b/u.test(line)) {
          onError({
            detail: "Claude guidance must not mention Codex.",
            lineNumber
          });
        }
        if (isCodex && /\bClaude\b/u.test(line)) {
          onError({
            detail: "Codex guidance must not mention Claude.",
            lineNumber
          });
        }
      }
    }
  },
  names: ["docs/instruction-boundaries"],
  parser: "none",
  tags: ["docs", "skills"]
} satisfies Rule;
