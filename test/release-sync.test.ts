import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import {
  marketplacePaths,
  nativeManifestPaths,
  portableManifestPath
} from "../release/plugin-release.ts";
import {
  copyRepositoryFiles,
  fixtureDirectory,
  runNode
} from "./fixtures/cli.ts";

const command = "release/sync-plugin-version.ts";
const pluginManifests = [
  portableManifestPath,
  ...Object.values(nativeManifestPaths)
];
const marketplaces = Object.values(marketplacePaths);
const manifests = [...pluginManifests, ...marketplaces];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const readManifest = (file: string) => {
  const parsed: unknown = JSON.parse(readFileSync(file, "utf-8"));
  assert.ok(isRecord(parsed));
  return parsed;
};
const entries = (manifest: Record<string, unknown>) => {
  assert.ok(Array.isArray(manifest.plugins));
  const plugins: unknown[] = manifest.plugins;
  assert.ok(plugins.every(isRecord));
  return plugins;
};
const fixtureFiles = [
  ...manifests,
  command,
  "release/plugin-release.ts",
  "package.json"
];
const version = "2026.12.30-123";

await Promise.all(
  manifests.map(async (invalid) => {
    await test(`release sync leaves every manifest untouched when ${invalid} is invalid`, async (t) => {
      const root = fixtureDirectory(t, "workgraph-sync-");
      copyRepositoryFiles(root, fixtureFiles);
      writeFileSync(path.join(root, invalid), "{invalid JSON");
      const before = manifests.map((file) =>
        readFileSync(path.join(root, file))
      );
      const result = await runNode([path.join(root, command), version]);
      assert.equal(result.status, 1, result.stderr);
      assert.deepEqual(
        manifests.map((file) => readFileSync(path.join(root, file))),
        before
      );
    });
  })
);

await test("release sync updates only Workgraph target versions in every host catalog", async (t) => {
  const root = fixtureDirectory(t, "workgraph-sync-");
  copyRepositoryFiles(root, fixtureFiles);
  for (const file of marketplaces) {
    const location = path.join(root, file);
    const catalog = readManifest(location);
    entries(catalog).push({
      name: "other-plugin",
      version: "1.2.3",
      description: "Unrelated entry"
    });
    writeFileSync(location, JSON.stringify(catalog));
  }
  const original = manifests.map((file) => readManifest(path.join(root, file)));
  const result = await runNode([path.join(root, command), version]);
  assert.equal(result.status, 0, result.stderr);
  const expected = original.map((manifest, index) => {
    if (index < pluginManifests.length) {
      return { ...manifest, version };
    }
    return {
      ...manifest,
      plugins: entries(manifest).map((entry) =>
        entry.name === "workgraph" ? { ...entry, version } : entry
      )
    };
  });
  assert.deepEqual(
    manifests.map((file) => readManifest(path.join(root, file))),
    expected
  );
});
