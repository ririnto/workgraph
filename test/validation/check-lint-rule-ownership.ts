import { readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import parseJsonc from "markdownlint-cli2/parsers/jsonc";

const loadDefault = async (file: string): Promise<unknown> => {
  const module: unknown = await import(pathToFileURL(file).href);
  return typeof module === "object" && module !== null && "default" in module
    ? module.default
    : undefined;
};

const root = realpathSync(process.cwd());
const checks = [
  [
    "customRules",
    parseJsonc(readFileSync(".markdownlint-cli2.jsonc", "utf-8"))
  ],
  ["jsPlugins", await loadDefault(path.join(root, "oxlint.config.ts"))]
] as const;

const results = await Promise.all(
  checks.flatMap(([key, config]) => {
    if (typeof config !== "object" || config === null) {
      throw new TypeError(`Expected a configuration object for ${key}.`);
    }
    const configured: unknown =
      Object.getOwnPropertyDescriptor(config, key)?.value ?? [];
    if (!Array.isArray(configured)) {
      throw new TypeError(`${key} must be an array.`);
    }
    return (configured as unknown[]).map(async (entry) => {
      const specifier =
        key === "jsPlugins" &&
        typeof entry === "object" &&
        entry !== null &&
        "specifier" in entry
          ? entry.specifier
          : entry;
      if (typeof specifier !== "string") {
        return null;
      }
      const candidate = path.resolve(root, specifier);
      if (statSync(candidate, { throwIfNoEntry: false })?.isFile() !== true) {
        return null;
      }
      const file = realpathSync(candidate);
      const relative = path.relative(root, file);
      if (
        relative.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relative) ||
        relative.split(path.sep).includes("node_modules")
      ) {
        return null;
      }
      const loaded = await loadDefault(file);
      let count = 0;
      if (typeof loaded === "object" && loaded !== null) {
        if (key === "customRules") {
          count = Array.isArray(loaded) ? loaded.length : 1;
        } else if (
          "rules" in loaded &&
          typeof loaded.rules === "object" &&
          loaded.rules !== null
        ) {
          count = Object.keys(loaded.rules).length;
        }
      }
      return count === 1
        ? null
        : `${relative}: ${key} must provide one rule per local file (found ${count}).`;
    });
  })
);
for (const error of results) {
  if (error !== null) {
    process.stderr.write(`${error}\n`);
    process.exitCode = 1;
  }
}
