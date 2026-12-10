import { readFileSync, realpathSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { resolveModule } from "markdownlint-cli2/markdownlint";
import markdownlintHelpers from "markdownlint-cli2/markdownlint/helpers";
import parseJsonc from "markdownlint-cli2/parsers/jsonc";

const loadDefault = async (url: URL): Promise<unknown> => {
  const module: unknown = await import(url.href);
  return typeof module === "object" && module !== null && "default" in module
    ? module.default
    : undefined;
};

const root = realpathSync(process.cwd());
const resolveMarkdownlintModule = (specifier: string, dirs: string[]) => {
  const id = markdownlintHelpers.expandTildePath(specifier, os);
  try {
    return pathToFileURL(resolveModule(id, dirs));
  } catch {
    return !path.isAbsolute(id) && URL.canParse(id)
      ? new URL(id)
      : pathToFileURL(path.resolve(root, id));
  }
};

const resolveLocalModule = (
  key: "customRules" | "jsPlugins",
  specifier: string,
  dirs: string[]
) => {
  const url =
    key === "customRules"
      ? resolveMarkdownlintModule(specifier, dirs)
      : pathToFileURL(path.resolve(root, specifier));
  if (url.protocol !== "file:") {
    return null;
  }
  const candidate = fileURLToPath(url);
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
  return { relative, url: key === "customRules" ? url : pathToFileURL(file) };
};

const configEntries = (config: unknown, key: string): unknown[] => {
  if (typeof config !== "object" || config === null) {
    throw new TypeError(`Expected a configuration object for ${key}.`);
  }
  const configured: unknown =
    (Object.hasOwn(config, key) ? Reflect.get(config, key) : null) ?? [];
  if (!Array.isArray(configured)) {
    throw new TypeError(`${key} must be an array.`);
  }
  return configured;
};

const oxlintPlugins = (
  config: unknown,
  seen = new Set<unknown>()
): unknown[] => {
  if (seen.has(config)) {
    return [];
  }
  seen.add(config);
  return [
    ...configEntries(config, "jsPlugins"),
    ...configEntries(config, "overrides").flatMap((override) =>
      configEntries(override, "jsPlugins")
    ),
    ...configEntries(config, "extends").flatMap((extended) =>
      oxlintPlugins(extended, seen)
    )
  ];
};

const checks = [
  [
    "customRules",
    parseJsonc(readFileSync(".markdownlint-cli2.jsonc", "utf-8"))
  ],
  [
    "jsPlugins",
    await loadDefault(pathToFileURL(path.join(root, "oxlint.config.ts")))
  ]
] as const;

const results = await Promise.all(
  checks.flatMap(([key, config]) => {
    const configured =
      key === "jsPlugins" ? oxlintPlugins(config) : configEntries(config, key);
    const modulePaths =
      key === "customRules" ? configEntries(config, "modulePaths") : [];
    if (!modulePaths.every((dir) => typeof dir === "string")) {
      throw new TypeError("modulePaths must be an array of strings.");
    }
    const dirs = [
      root,
      ...modulePaths.map((dir) =>
        path.resolve(root, markdownlintHelpers.expandTildePath(dir, os))
      )
    ];
    return configured.map(async (entry) => {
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
      const local = resolveLocalModule(key, specifier, dirs);
      if (local === null) {
        return null;
      }
      const loaded = await loadDefault(local.url);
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
        : `${local.relative}: ${key} must provide one rule per local file (found ${count}).`;
    });
  })
);
for (const error of results) {
  if (error !== null) {
    process.stderr.write(`${error}\n`);
    process.exitCode = 1;
  }
}
