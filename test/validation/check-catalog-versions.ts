import { existsSync, globSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const sections = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies"
] as const;

/**
 * @param value Input value.
 * @returns Whether the value is a mapping.
 */
const isMapping = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Report dependency entries that bypass the pnpm catalog.
 * @param manifest Parsed `package.json`.
 * @param source Repository-relative manifest path.
 * @returns Diagnostics.
 */
export const validateCatalogVersions = (
  manifest: unknown,
  source: string
): string[] => {
  if (!isMapping(manifest)) {
    return [`${source} must contain an object.`];
  }
  const errors: string[] = [];
  for (const section of sections) {
    const dependencies = manifest[section];
    if (dependencies !== undefined && isMapping(dependencies)) {
      for (const [name, value] of Object.entries(dependencies)) {
        if (value !== "catalog:") {
          errors.push(
            `${source} ${section}.${name} must use "catalog:" so versions stay in pnpm-workspace.yaml.`
          );
        }
      }
    } else if (dependencies !== undefined) {
      errors.push(`${source} ${section} must contain an object.`);
    }
  }
  return errors;
};

const run = () => {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const errors = [
    "package.json",
    ...globSync("skills/*/assets/*/package.json", { cwd: root }).toSorted()
  ].flatMap((source) =>
    validateCatalogVersions(
      JSON.parse(readFileSync(path.join(root, source), "utf-8")),
      source
    )
  );
  if (errors.length > 0) {
    for (const error of errors) {
      process.stderr.write(`${error}\n`);
    }
    process.exitCode = 1;
  } else {
    process.stdout.write("Validated dependency catalog versions.\n");
  }
};

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  realpathSync(import.meta.filename) === realpathSync(process.argv[1])
) {
  run();
}
