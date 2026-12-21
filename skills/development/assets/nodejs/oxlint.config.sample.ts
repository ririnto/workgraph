import { fileURLToPath } from "node:url";

import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

export default defineConfig({
  extends: [core],
  options: { typeAware: true, typeCheck: true },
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
    "eslint/no-useless-assignment": "error",
    "eslint/no-void": ["error", { allowAsStatement: false }],
    "import/no-dynamic-require": "error",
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
    "promise/no-return-in-finally": "error",
    "typescript/ban-ts-comment": ["error", { "ts-expect-error": false }],
    "typescript/no-floating-promises": ["error", { ignoreVoid: false }],
    "typescript/no-require-imports": "error",
    "unicorn/no-useless-iterator-to-array": "error",
    "unicorn/no-useless-undefined": "off"
  }
});
