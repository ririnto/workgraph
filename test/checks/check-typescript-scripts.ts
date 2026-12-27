import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const scriptPath = (file: string) =>
  file.endsWith(".cjs") ||
  file.endsWith(".mjs") ||
  (file.endsWith(".js") &&
    /^(?:\.github\/scripts|scripts|release|test\/(?:consumer|checks)|skills\/[^/]+\/scripts)\//u.test(
      file
    ));

const allowlist: unknown = JSON.parse(
  readFileSync(
    new URL("typescript-script-allowlist.json", import.meta.url),
    "utf-8"
  )
);
if (
  typeof allowlist !== "object" ||
  allowlist === null ||
  Array.isArray(allowlist) ||
  Object.entries(allowlist).some(
    ([file, reason]) =>
      !scriptPath(file) || typeof reason !== "string" || reason.trim() === ""
  )
) {
  throw new Error(
    "Expected an allowlist of script paths with nonempty reasons."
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
    "*.cjs",
    "*.mjs",
    "*.js"
  ],
  { encoding: "utf-8" }
);
for (const file of new Set(files.split("\0"))) {
  if (scriptPath(file) && !Object.hasOwn(allowlist, file)) {
    process.stderr.write(
      `${JSON.stringify(file)}: use a TypeScript script or record the reason in test/checks/typescript-script-allowlist.json.\n`
    );
    process.exitCode = 1;
  }
}
