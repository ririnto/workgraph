import { execFileSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync,
  realpathSync,
  statSync
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  marketplacePaths,
  nativeManifestPaths,
  portableManifestPath,
  checkReleaseVersion
} from "../../release/plugin-release.ts";

const namePattern = /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/u;
const metadataFields = [
  "name",
  "version",
  "description",
  "author",
  "homepage",
  "repository",
  "license",
  "keywords"
];
const nativeFields = new Set(["$schema", ...metadataFields, "skills"]);
const portableFields = new Set(["$schema", ...metadataFields]);

/**
 * @param value - Input value.
 * @returns Whether the value is a JSON object.
 */
const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

/**
 * @param value - Input value.
 * @returns Whether the value is an array.
 */
const isArray = (value: unknown): value is unknown[] => Array.isArray(value);

/**
 * @param codexVersion - Codex version.
 * @param claudeVersion - Claude version.
 * @param cursorVersion - Cursor version.
 * @param copilotVersion - Copilot version.
 */
export const checkPluginVersions = (
  codexVersion: unknown,
  claudeVersion: unknown,
  cursorVersion: unknown,
  copilotVersion: unknown
) => {
  const versions: [string, unknown][] = [
    ["Codex", codexVersion],
    ["Claude", claudeVersion],
    ["Cursor", cursorVersion],
    ["Copilot", copilotVersion]
  ];
  for (const [host, version] of versions) {
    checkReleaseVersion(version, host);
  }
  if (new Set(versions.map(([, version]) => version)).size !== 1) {
    throw new Error("Native plugin versions must match across all hosts.");
  }
};

/**
 * @param marketplaces - Catalog manifests.
 * @param packageManifest - Private package manifest.
 */
const checkVersionPlacement = (
  marketplaces: [string, Record<string, unknown>][],
  packageManifest: Record<string, unknown>
) => {
  const manifests: [string, Record<string, unknown>][] = [
    ...marketplaces,
    ["Private package", packageManifest]
  ];
  for (const [name, manifest] of manifests) {
    if (
      Object.hasOwn(manifest, "version") ||
      (isObject(manifest.metadata) &&
        Object.hasOwn(manifest.metadata, "version")) ||
      (manifest === packageManifest &&
        isArray(manifest.plugins) &&
        manifest.plugins.some(
          (plugin) => isObject(plugin) && Object.hasOwn(plugin, "version")
        ))
    ) {
      throw new Error(`${name} manifest must omit the version field.`);
    }
  }
};

/**
 * @param root - Plugin root.
 * @param value - Declared path.
 * @param label - Diagnostic label.
 * @param kind - Expected path kind.
 * @returns Canonical path inside the package.
 */
const bundledPath = (
  root: string,
  value: unknown,
  label: string,
  kind: "file" | "directory"
): string => {
  if (
    typeof value !== "string" ||
    !value.startsWith("./") ||
    value.includes("\\") ||
    value.split("/").includes("..")
  ) {
    throw new Error(
      `${label} must use a ./-prefixed package path without traversal.`
    );
  }
  const resolved = realpathSync(path.resolve(root, value));
  const relative = path.relative(root, resolved);
  if (
    relative === ".." ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    throw new Error(`${label} must resolve inside the plugin root.`);
  }
  const stat = statSync(resolved);
  if (
    (kind === "file" && !stat.isFile()) ||
    (kind === "directory" && !stat.isDirectory())
  ) {
    throw new Error(`${label} must resolve to a ${kind}.`);
  }
  return resolved;
};

/**
 * @param root - Plugin root.
 * @param filename - Manifest path.
 * @returns Parsed manifest.
 */
const readManifest = (
  root: string,
  filename: string
): Record<string, unknown> => {
  const manifest: unknown = JSON.parse(
    readFileSync(bundledPath(root, `./${filename}`, filename, "file"), "utf-8")
  );
  if (!isObject(manifest)) {
    throw new Error(`${filename} must contain a JSON object.`);
  }
  return manifest;
};

const checkManifestFormat = (
  manifest: Record<string, unknown>,
  host: string
) => {
  if (host === "Portable") {
    if (
      manifest.$schema !==
        "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json" ||
      Object.keys(manifest).some((key) => !portableFields.has(key))
    ) {
      throw new Error(
        "Portable manifest must use Agent Plugins 1.0.0 metadata without host components."
      );
    }
    return;
  }
  if (host !== "Claude" && Object.hasOwn(manifest, "$schema")) {
    throw new Error(`${host} native manifest must omit the schema field.`);
  }
  if (Object.keys(manifest).some((key) => !nativeFields.has(key))) {
    throw new Error(
      `${host} manifest must contain only supported native fields.`
    );
  }
};

const checkManifestMetadata = (
  manifest: Record<string, unknown>,
  host: string
) => {
  checkManifestFormat(manifest, host);
  if (
    typeof manifest.name !== "string" ||
    !namePattern.test(manifest.name) ||
    manifest.name.length > 64 ||
    manifest.name.includes("--") ||
    manifest.name.includes("..")
  ) {
    throw new Error(`${host} manifest must contain a valid plugin name.`);
  }
  for (const field of ["description", "homepage", "repository", "license"]) {
    const value = manifest[field];
    if (typeof value !== "string" || !value.trim()) {
      throw new Error(`${host} ${field} must be a nonempty string.`);
    }
  }
  if (
    !isObject(manifest.author) ||
    typeof manifest.author.name !== "string" ||
    !manifest.author.name.trim() ||
    Object.entries(manifest.author).some(
      ([key, value]) =>
        !["name", "email", "url"].includes(key) || typeof value !== "string"
    )
  ) {
    throw new Error(`${host} author must contain valid author metadata.`);
  }
  if (
    !Array.isArray(manifest.keywords) ||
    manifest.keywords.some((keyword) => typeof keyword !== "string")
  ) {
    throw new Error(`${host} keywords must be an array of strings.`);
  }
};

/**
 * @param root - Plugin root.
 * @param name - Catalog label.
 * @param marketplace - Catalog data.
 * @param codex - Native manifest.
 */
const checkMarketplace = (
  root: string,
  name: string,
  marketplace: Record<string, unknown>,
  codex: Record<string, unknown>
) => {
  if (
    marketplace.name !== codex.name ||
    !isArray(marketplace.plugins) ||
    marketplace.plugins.length !== 1
  ) {
    throw new Error(
      `${name} must list Workgraph once under the matching marketplace name.`
    );
  }
  const [plugin] = marketplace.plugins;
  if (!isObject(plugin) || plugin.name !== codex.name) {
    throw new Error(
      `${name} must list Workgraph once under the matching marketplace name.`
    );
  }
  if (Object.hasOwn(plugin, "hooks")) {
    throw new Error(`${name} must not register plugin hooks.`);
  }
  const isOpenAI = name === "OpenAI marketplace";
  let { source } = plugin;
  if (isOpenAI) {
    if (!isObject(source) || source.source !== "local") {
      throw new Error("OpenAI marketplace must use a local plugin source.");
    }
    ({ path: source } = source);
  }
  if (bundledPath(root, source, `${name} source`, "directory") !== root) {
    throw new Error(`${name} source must select the canonical plugin root.`);
  }
  if (
    !isOpenAI &&
    (!isObject(marketplace.owner) ||
      !isObject(codex.author) ||
      marketplace.owner.name !== codex.author.name)
  ) {
    throw new Error(`${name} owner must match the plugin author.`);
  }
  if (
    isOpenAI &&
    (!isObject(plugin.policy) ||
      plugin.policy.installation !== "AVAILABLE" ||
      plugin.policy.authentication !== "ON_INSTALL")
  ) {
    throw new Error(
      "OpenAI marketplace must preserve user-controlled installation policy."
    );
  }
  if (plugin.version !== codex.version) {
    throw new Error(
      `${name} plugin version must match the native manifest version.`
    );
  }
};

const checkBundledSkills = (root: string) => {
  const skillsRoot = bundledPath(
    root,
    "./skills",
    "Shared skills",
    "directory"
  );
  const skills = readdirSync(skillsRoot).filter((name) =>
    existsSync(path.join(skillsRoot, name, "SKILL.md"))
  );
  for (const name of [
    "development",
    "memory-maintenance",
    "codex-scoped-cleanup"
  ]) {
    if (!skills.includes(name)) {
      throw new Error(`Missing bundled skill: ${name}.`);
    }
  }
  for (const skill of skills) {
    const file = `./skills/${skill}/SKILL.md`;
    bundledPath(root, file, file, "file");
  }
};

const run = () => {
  const root = realpathSync(fileURLToPath(new URL("../../", import.meta.url)));
  for (const filename of [
    "hooks.json",
    "hooks/hooks.json",
    ".cursor/hooks.json"
  ]) {
    if (lstatSync(path.join(root, filename), { throwIfNoEntry: false })) {
      throw new Error(
        `Remove ${filename}. Workgraph ships skills without plugin hooks.`
      );
    }
  }
  const portable = readManifest(root, portableManifestPath);
  const codex = readManifest(root, nativeManifestPaths.codex);
  const claude = readManifest(root, nativeManifestPaths.claude);
  const cursor = readManifest(root, nativeManifestPaths.cursor);
  const copilot = readManifest(root, nativeManifestPaths.copilot);
  const manifests: [string, Record<string, unknown>][] = [
    ["Codex", codex],
    ["Claude", claude],
    ["Cursor", cursor],
    ["Copilot", copilot]
  ];
  const packageManifest = readManifest(root, "package.json");
  const marketplaces: [string, Record<string, unknown>][] = [
    ["Claude marketplace", readManifest(root, marketplacePaths.claude)],
    ["OpenAI marketplace", readManifest(root, marketplacePaths.openai)],
    ["Cursor marketplace", readManifest(root, marketplacePaths.cursor)]
  ];
  checkPluginVersions(
    codex.version,
    claude.version,
    cursor.version,
    copilot.version
  );
  for (const [host, manifest] of manifests) {
    checkManifestMetadata(manifest, host);
    if (codex.name !== manifest.name) {
      throw new Error(`Codex and ${host} name metadata must match.`);
    }
    if (
      bundledPath(
        root,
        host === "Claude" ? (manifest.skills ?? "./skills/") : manifest.skills,
        `${host} skills`,
        "directory"
      ) !== path.join(root, "skills")
    ) {
      throw new Error(
        `${host} skills must select the shared skills directory.`
      );
    }
  }
  checkManifestMetadata(portable, "Portable");
  if (portable.name !== codex.name || portable.version !== codex.version) {
    throw new Error(
      "Portable plugin identity and version must match the native manifests."
    );
  }
  if (packageManifest.name !== codex.name) {
    throw new Error("Private package name must match the native plugin.");
  }
  checkBundledSkills(root);
  checkVersionPlacement(marketplaces, packageManifest);
  for (const [name, marketplace] of marketplaces) {
    checkMarketplace(root, name, marketplace, codex);
  }
  const [base] = process.argv.slice(2);
  if (base) {
    const options = { cwd: root, encoding: "utf-8" } as const;
    const releasePaths = [
      "skills",
      portableManifestPath,
      ...Object.values(nativeManifestPaths),
      ...Object.values(marketplacePaths)
    ];
    if (
      execFileSync(
        "git",
        ["diff", "--name-only", "--no-renames", base, "--", ...releasePaths],
        options
      ) ||
      execFileSync(
        "git",
        [
          "ls-files",
          "--others",
          "--exclude-standard",
          "-z",
          "--",
          ...releasePaths
        ],
        options
      )
    ) {
      const manifest: unknown = JSON.parse(
        execFileSync(
          "git",
          ["show", `${base}:${nativeManifestPaths.codex}`],
          options
        )
      );
      const previous = checkReleaseVersion(
        isObject(manifest) ? manifest.version : undefined,
        "Base"
      );
      const current = checkReleaseVersion(codex.version, "Codex");
      if (
        current.day < previous.day ||
        (current.day === previous.day && current.sequence <= previous.sequence)
      ) {
        throw new Error(
          "Plugin source changes require a newer release version than the base."
        );
      }
    }
  }
  process.stdout.write(
    "Validated portable and native manifests, release versions, bundled paths, and three marketplace catalogs.\n"
  );
};

if (import.meta.main) {
  try {
    run();
  } catch (error) {
    process.stderr.write(
      `Plugin version validation failed: ${error instanceof Error ? error.message : String(error)}\n`
    );
    process.exitCode = 1;
  }
}
