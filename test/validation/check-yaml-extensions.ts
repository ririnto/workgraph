import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";

const isAllowlist = (value: unknown): value is Record<string, string> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.entries(value).every(
    ([file, reason]) =>
      file.endsWith(".yml") &&
      typeof reason === "string" &&
      reason.trim() !== ""
  );

/**
 * Report maintained YAML files that use the wrong extension.
 * @param files Repository-relative YAML paths.
 * @param allowed Paths whose consumers require `.yml`.
 * @returns Diagnostics.
 */
export const validateYamlExtensions = (
  files: readonly string[],
  allowed: Record<string, string>
): string[] => {
  const errors: string[] = [];
  for (const file of files) {
    if (file.endsWith(".yml") && !Object.hasOwn(allowed, file)) {
      errors.push(
        `${file}: use .yaml for maintained YAML, or record the consumer's required filename in test/validation/yaml-extension-allowlist.json.`
      );
    }
  }
  return errors;
};

const run = () => {
  const allowlist: unknown = JSON.parse(
    readFileSync(
      new URL("yaml-extension-allowlist.json", import.meta.url),
      "utf-8"
    )
  );
  if (!isAllowlist(allowlist)) {
    throw new Error(
      "Expected a YAML extension allowlist of .yml paths with nonempty reasons."
    );
  }
  const files = execFileSync(
    "git",
    [
      "ls-files",
      "--cached",
      "--others",
      "--exclude-standard",
      "-z",
      "--",
      "*.yml",
      "*.yaml"
    ],
    { encoding: "utf-8" }
  );
  const errors = validateYamlExtensions(
    [...new Set(files.split("\0").filter(Boolean))].toSorted(),
    allowlist
  );
  if (errors.length > 0) {
    for (const error of errors) {
      process.stderr.write(`${error}\n`);
    }
    process.exitCode = 1;
  } else {
    process.stdout.write("Validated maintained YAML extensions.\n");
  }
};

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  realpathSync(import.meta.filename) === realpathSync(process.argv[1])
) {
  run();
}
