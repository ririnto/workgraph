import { buffer } from "node:stream/consumers";

const groups = [
  ["checkedHead", "mergedHead"],
  ["checkedTree", "mergedTree"],
  ["mergeCommit", "remoteMain", "localMain"]
];
const resources = ["branch", "worktree"];
const fields = new Set([
  ...groups.flat(),
  ...resources,
  "checks",
  "heldActions"
]);
const objectId = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const readInput = async (): Promise<unknown> => {
  if (process.argv.length !== 2 || process.stdin.isTTY) {
    return null;
  }
  try {
    return JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        await buffer(process.stdin)
      )
    );
  } catch {
    return null;
  }
};

const input = await readInput();
if (isObject(input)) {
  const contradictory: string[] = [];
  const invalid: string[] = [];
  const blocked: string[] = [];
  const incomplete: string[] = [];

  for (const key of Object.keys(input)) {
    if (!fields.has(key)) {
      invalid.push(`Unknown field ${key}.`);
    }
  }
  for (const field of fields) {
    if (!Object.hasOwn(input, field)) {
      incomplete.push(`Missing ${field}.`);
    }
  }

  const widths = new Set<number>();
  const identifiers: string[] = [];
  for (const group of groups) {
    const ids = new Map<string, string>();
    for (const field of group) {
      const value = input[field];
      if (typeof value === "string" && objectId.test(value)) {
        ids.set(field, value);
        widths.add(value.length);
        identifiers.push(field);
      } else if (value !== undefined) {
        invalid.push(
          `${field} must be a full lowercase hexadecimal object ID.`
        );
      }
    }
    if (new Set(ids.values()).size > 1) {
      contradictory.push(`${[...ids.keys()].join(", ")} must match.`);
    }
  }
  if (widths.size > 1) {
    contradictory.push(
      `${identifiers.join(", ")} must use the same ID length.`
    );
  }

  const { checks, heldActions } = input;
  if (isObject(checks)) {
    if (Object.keys(checks).length === 0) {
      incomplete.push("checks must include at least one result.");
    }
    for (const [name, result] of Object.entries(checks)) {
      if (name.trim() === "") {
        invalid.push("Check names in checks cannot be blank.");
      }
      if (result === "blocked") {
        blocked.push(`checks.${name} is blocked.`);
      } else if (result === "pending" || result === "failed") {
        incomplete.push(
          `checks.${name} ${result === "failed" ? "failed" : "is pending"}.`
        );
      } else if (result !== "passed") {
        invalid.push(`checks.${name} has an invalid result.`);
      }
    }
  } else if (checks !== undefined) {
    invalid.push("checks must be an object.");
  }

  for (const field of resources) {
    const resource = input[field];
    if (!isObject(resource)) {
      if (resource !== undefined) {
        invalid.push(`${field} must be an object.`);
      }
      continue;
    }
    for (const key of Object.keys(resource)) {
      if (key !== "owner" && key !== "state") {
        invalid.push(`Unknown field ${field}.${key}.`);
      }
    }
    const { owner, state } = resource;
    const validOwner =
      owner === "task" || owner === "other" || owner === "none";
    const validState =
      state === "retained" || state === "removed" || state === "unused";
    if (owner === undefined) {
      incomplete.push(`Missing ${field}.owner.`);
    } else if (!validOwner) {
      invalid.push(`${field}.owner must be task, other or none.`);
    }
    if (state === undefined) {
      incomplete.push(`Missing ${field}.state.`);
    } else if (!validState) {
      invalid.push(`${field}.state must be removed, retained or unused.`);
    }
    if (owner === "task" && state === "retained") {
      incomplete.push(`${field} is retained.`);
    } else if (
      validOwner &&
      validState &&
      state !== { task: "removed", other: "retained", none: "unused" }[owner]
    ) {
      contradictory.push(
        `${field}.owner and ${field}.state contradict each other.`
      );
    }
  }

  if (Array.isArray(heldActions)) {
    for (const [index, action] of heldActions.entries()) {
      if (typeof action === "string" && action.trim() !== "") {
        blocked.push(`heldActions[${index}] ${action}`);
      } else {
        invalid.push(`heldActions[${index}] must be a nonblank string.`);
      }
    }
  } else if (heldActions !== undefined) {
    invalid.push("heldActions must be an array.");
  }

  const findings = { contradictory, invalid, blocked, incomplete };
  const status =
    Object.entries(findings).find(([, items]) => items.length > 0)?.[0] ??
    "consistent";
  process.stdout.write(
    `${JSON.stringify({ scope: "delivery-evidence", status, issues: Object.values(findings).flat() })}\n`
  );
  process.exitCode = status === "consistent" ? 0 : 1;
} else {
  process.stderr.write("Expected one handoff JSON object on stdin.\n");
  process.exitCode = 2;
}
