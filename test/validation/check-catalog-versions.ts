import { existsSync, readFileSync, realpathSync } from "node:fs";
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
 * @returns Diagnostics.
 */
export const validateCatalogVersions = (manifest: unknown): string[] => {
  if (!isMapping(manifest)) {
    return ["package.json must contain an object."];
  }
  const errors: string[] = [];
  for (const section of sections) {
    const dependencies = manifest[section];
    if (dependencies !== undefined && isMapping(dependencies)) {
      for (const [name, value] of Object.entries(dependencies)) {
        if (value !== "catalog:") {
          errors.push(
            `package.json ${section}.${name} must use "catalog:" so versions stay in pnpm-workspace.yaml.`
          );
        }
      }
    } else if (dependencies !== undefined) {
      errors.push(`package.json ${section} must contain an object.`);
    }
  }
  return errors;
};

const run = () => {
  const manifest: unknown = JSON.parse(
    readFileSync(
      fileURLToPath(new URL("../../package.json", import.meta.url)),
      "utf-8"
    )
  );
  const errors = validateCatalogVersions(manifest);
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
