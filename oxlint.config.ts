import { defineConfig } from "oxlint";
import core from "ultracite/oxlint/core";

/**
 * Extend the official preset with local lint rules.
 */
export default defineConfig({
  env: core.env,
  extends: [core],
  ignorePatterns: core.ignorePatterns ?? [],
  jsPlugins: [
    "./plugins/tsdoc-plugin.ts",
    "./plugins/test-style/no-blank-lines-in-functions.ts",
    "./plugins/test-style/sibling-test-spacing.ts",
    "./skills/development/assets/nodejs/plugins/comments.ts"
  ],
  options: { typeAware: true, typeCheck: true },
  overrides: [
    {
      files: ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
      rules: {
        "comments/no-body-comments": ["error", true]
      }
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
    "oxc/no-accumulating-spread": "deny",
    "promise/no-return-in-finally": "error",
    "test-style/no-blank-lines-in-functions": "deny",
    "test-style-spacing/sibling-test-spacing": "deny",
    "tsdoc/format-export-tsdoc": "error",
    "typescript/ban-ts-comment": ["error", { "ts-expect-error": false }],
    "typescript/consistent-type-imports": [
      "error",
      { fixStyle: "separate-type-imports", prefer: "type-imports" }
    ],
    "typescript/no-floating-promises": ["error", { ignoreVoid: false }],
    "typescript/no-require-imports": "error",
    "unicorn/no-useless-iterator-to-array": "error",
    "unicorn/no-useless-undefined": "off"
  }
});
