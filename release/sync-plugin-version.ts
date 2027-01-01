import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  marketplacePaths,
  nativeManifestPaths,
  portableManifestPath,
  checkReleaseVersion
} from "./plugin-release.ts";

/**
 * @param value - Parsed JSON value.
 * @returns Whether the value is a mapping.
 */
const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

try {
  const [version] = process.argv.slice(2);
  if (process.argv.length !== 3) {
    throw new Error("Expected one plugin version: yyyy.M.d-seq.");
  }
  checkReleaseVersion(version, "Workgraph");
  const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
  const manifests = new Set<string>([
    portableManifestPath,
    ...Object.values(nativeManifestPaths)
  ]);
  const updates = [...manifests, ...Object.values(marketplacePaths)].map(
    (filename) => {
      const file = path.join(root, filename);
      if (realpathSync(file) !== file) {
        throw new Error(`${filename} must not resolve through a symlink.`);
      }
      const data: unknown = JSON.parse(readFileSync(file, "utf-8"));
      if (!isObject(data)) {
        throw new Error(`${filename} must be a JSON object.`);
      }
      let entries: unknown[] = [];
      if (manifests.has(filename)) {
        entries = [data];
      } else if (Array.isArray(data.plugins)) {
        entries = data.plugins;
      }
      const targets = entries.filter(
        (entry) => isObject(entry) && entry.name === "workgraph"
      );
      const [target] = targets;
      if (
        targets.length !== 1 ||
        !isObject(target) ||
        typeof target.version !== "string"
      ) {
        throw new Error(`${filename} must contain one Workgraph version.`);
      }
      target.version = version;
      return { file, text: `${JSON.stringify(data, null, 2)}\n` };
    }
  );
  for (const { file, text } of updates) {
    writeFileSync(file, text);
  }
  process.stdout.write(`Synchronized ${updates.length} Workgraph versions.\n`);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
