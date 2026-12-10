import { readFileSync, realpathSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { resolveModule } from "markdownlint-cli2/markdownlint";
import markdownlintHelpers from "markdownlint-cli2/markdownlint/helpers";
import parseJsonc from "markdownlint-cli2/parsers/jsonc";
import { ResolverFactory } from "oxc-resolver";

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

const resolveLocalMarkdownlintModule = (specifier: string, dirs: string[]) => {
  const url = resolveMarkdownlintModule(specifier, dirs);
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
  return { relative, url };
};

const oxlintResolver = new ResolverFactory({
  conditionNames: ["module-sync", "node", "import"]
});

const resolveOxlintPlugin = (specifier: string) => {
  const failure = {
    error: `${JSON.stringify(specifier)}: jsPlugins could not resolve a repository file or an installed module; use an exact file path inside the checkout.`
  };
  try {
    const { path: candidate } = oxlintResolver.sync(root, specifier);
    if (
      candidate === undefined ||
      !path.isAbsolute(candidate) ||
      statSync(candidate, { throwIfNoEntry: false })?.isFile() !== true
    ) {
      return failure;
    }
    const file = realpathSync(candidate);
    if (file.split(path.sep).includes("node_modules")) {
      return null;
    }
    const relative = path.relative(root, file);
    if (relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
      return failure;
    }
    return { relative, url: pathToFileURL(file) };
  } catch {
    return failure;
  }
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
        return key === "jsPlugins"
          ? "jsPlugins must name a module; use an exact file path inside the checkout."
          : null;
      }
      const local =
        key === "customRules"
          ? resolveLocalMarkdownlintModule(specifier, dirs)
          : resolveOxlintPlugin(specifier);
      if (local === null) {
        return null;
      }
      if ("error" in local) {
        return local.error;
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
