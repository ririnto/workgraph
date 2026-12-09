import type { Context, ESTree, Plugin, Rule } from "@oxlint/plugins";

import { siblingGaps } from "./shared.ts";

const siblingTestSpacingRule = {
  create(context: Context) {
    const inspect = (node: ESTree.Node): void => {
      for (const gap of siblingGaps(node, context)) {
        if (
          /^\s*$/u.test(context.sourceCode.text.slice(gap.start, gap.end)) &&
          context.sourceCode.text
            .slice(gap.start, gap.end)
            .split(/\r\n|[\n\r\u2028\u2029]/u).length !== 3
        ) {
          context.report({ messageId: "siblingSpacing", node });
        }
      }
    };
    return { BlockStatement: inspect, Program: inspect };
  },
  meta: {
    docs: {
      description:
        "Require one blank line between proven sibling test registrations."
    },
    messages: {
      siblingSpacing:
        "Separate sibling tests and lifecycle registrations with one blank line."
    },
    type: "problem"
  }
} satisfies Rule;

const plugin = {
  meta: { name: "test-style-spacing" },
  rules: { "sibling-test-spacing": siblingTestSpacingRule }
} satisfies Plugin;

/**
 * Require one blank line between proven sibling test registrations.
 */
export default plugin;
