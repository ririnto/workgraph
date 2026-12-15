import { fileURLToPath } from "node:url";

import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

/**
 * Apply source-scoped lint rules with the project's TypeScript graph.
 */
export default defineConfig({
  extends: [core],
  options: { typeAware: true },
  jsPlugins: [
    fileURLToPath(new URL("plugins/comments.ts", import.meta.url)),
    "eslint-plugin-regexp"
  ],
  overrides: [
    {
      files: ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
      rules: { "comments/no-body-comments": "error" }
    },
    {
      files: ["src/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
      rules: { "regexp/prefer-result-array-groups": "error" }
    }
  ],
  rules: {
    "jsdoc/require-param-description": "off",
    "jsdoc/require-param-name": "off",
    "jsdoc/require-property": "off",
    "jsdoc/require-property-description": "off",
    "jsdoc/require-property-name": "off",
    "jsdoc/require-property-type": "off",
    "jsdoc/require-returns-description": "off",
    "jsdoc/require-throws-description": "off",
    "jsdoc/require-throws-type": "off",
    "jsdoc/require-yields": "off",
    "jsdoc/require-yields-description": "off",
    "jsdoc/require-yields-type": "off",
    "typescript/ban-ts-comment": ["error", { "ts-expect-error": false }]
  }
});
