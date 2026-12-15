import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

interface Position {
  Offset: number;
  Line: number;
  Col: number;
}
/** The fields used from shfmt's JSON syntax tree. */
interface Syntax {
  Type?: string;
  Pos?: Position;
  End?: Position;
  OpPos?: Position;
  Word?: Syntax;
  Args?: Syntax[];
  Parts?: Syntax[];
  Value?: string;
  Dollar?: boolean;
  Redirs?: Syntax[];
  Cmd?: Syntax;
  Stmts?: Syntax[];
  Cond?: Syntax | Syntax[];
  Then?: Syntax[];
  Do?: Syntax[];
  Negated?: boolean;
  Background?: boolean;
}

const simpleParameter = String.raw`\$(?:[a-zA-Z_]\w*|\{[a-zA-Z_]\w*\})`;
const word = String.raw`(?:[\w./-]+|${simpleParameter}|'[^'\n]*'|"(?:[^"\\$\x60\n]*|${simpleParameter})")`;
const unaryTest = String.raw`(?:-n|-z|-f)\s+${word}`;
const doubleBracket = new RegExp(String.raw`^\[\[\s+${unaryTest}\s+\]\]$`, "u");
const guardTest = String.raw`(?:${unaryTest}|${word}\s+(?:=|!=|-eq)\s+${word})`;
const exitGuard = new RegExp(
  String.raw`^(?:\[\s+${guardTest}\s+\]|test\s+${guardTest})\s*\|\|\s*exit\s+[1-9]\d{0,2}$`,
  "u"
);

/**
 * @param source The script bytes.
 * @param node A parsed node with byte offsets.
 * @returns The spelling of the parsed syntax.
 */
const spelling = (source: Buffer, node: Syntax | undefined): string =>
  node?.Pos && node.End
    ? source.toString("utf-8", node.Pos.Offset, node.End.Offset)
    : "";

/**
 * @param part A parsed shell word part.
 * @returns Its literal text when it needs no expansion.
 */
const literal = (part: Syntax): string | null => {
  if (
    part.Type === "Lit" ||
    (part.Type === "SglQuoted" && part.Dollar !== true)
  ) {
    return part.Value ?? "";
  }
  if (
    part.Type === "DblQuoted" &&
    part.Dollar !== true &&
    part.Parts?.every((child) => child.Type === "Lit") === true
  ) {
    return part.Parts.map((child) => child.Value).join("");
  }
  return null;
};

const literalWord = (argument: Syntax | undefined): string | null => {
  const parts = argument?.Parts?.map(literal);
  return parts && !parts.includes(null) ? parts.join("") : null;
};

const curlOutput =
  /^(?:--(?:output|stderr|dump-header)(?:=(?<long>.*))?|-[oD](?<short>.+)?)$/u;
const curlValueOption =
  /^(?:--(?:data(?:-ascii|-binary|-raw|-urlencode)?|header|referer|cookie|output-dir|form(?:-string)?|json|write-out|url(?:-query)?|request|user(?:-agent)?)|-[dHFwXAueb])$/u;

const discardedCurlOutputs = (args: Syntax[]): Position[] => {
  const words = args.values();
  if (path.posix.basename(literalWord(words.next().value) ?? "") !== "curl") {
    return [];
  }
  const positions: Position[] = [];
  for (const argument of words) {
    const option = (literalWord(argument) ?? "").replace(
      /^-[aBfgGiIjJklLMnNOpqRsSvVZ012346#:]+(?=[a-zA-Z])/u,
      "-"
    );
    if (option === "--") {
      break;
    }
    if (curlValueOption.test(option)) {
      words.next();
      continue;
    }
    const output = curlOutput.exec(option)?.groups;
    if (output) {
      const destination =
        output.long ?? output.short ?? literalWord(words.next().value);
      if (destination !== "/dev/null") {
        continue;
      }
    } else if (option !== "--out-null") {
      continue;
    }
    if (argument.Pos) {
      positions.push(argument.Pos);
    }
  }
  return positions;
};

const files = execFileSync(
  "git",
  [
    "ls-files",
    "-z",
    "--",
    ".husky/pre-commit",
    "*.sh",
    ":(exclude,glob)test/fixtures/**"
  ],
  { encoding: "utf-8" }
).split("\0");
for (const file of files.filter(Boolean)) {
  const source = readFileSync(file);
  const pending: unknown[] = [
    JSON.parse(
      execFileSync("go", ["tool", "shfmt", "--to-json", "--filename", file], {
        cwd: path.resolve(import.meta.dirname, "../.."),
        encoding: "utf-8",
        env: { ...process.env, GOWORK: "off" },
        input: source
      })
    )
  ];
  const diagnostics: { position: Position; message: string }[] = [];
  while (pending.length > 0) {
    const entry = pending.pop();
    if (Array.isArray(entry)) {
      for (const child of entry) {
        pending.push(child);
      }
    } else if (entry !== null && typeof entry === "object") {
      const node: Syntax = entry;
      if (node.Type === "CallExpr" && node.Args) {
        for (const position of discardedCurlOutputs(node.Args)) {
          diagnostics.push({
            message:
              "[R31] Keep curl output in a private file and preserve diagnostics.",
            position
          });
        }
      }
      for (const redirect of node.Redirs ?? []) {
        if (
          redirect.OpPos &&
          /^(?:>|&>)/u.test(
            source.toString(
              "utf-8",
              redirect.OpPos.Offset,
              redirect.OpPos.Offset + 2
            )
          ) &&
          literalWord(redirect.Word) === "/dev/null"
        ) {
          diagnostics.push({
            message:
              "[R31] Preserve shell diagnostics instead of redirecting output to /dev/null.",
            position: redirect.OpPos
          });
        }
      }
      if (
        node.Type === "TestClause" &&
        node.Pos &&
        doubleBracket.test(spelling(source, node))
      ) {
        diagnostics.push({
          message:
            "[R33] Use a portable [ ] test and quote each variable operand so an empty expansion stays an operand.",
          position: node.Pos
        });
      }
      for (const statement of [
        ...(node.Stmts ?? []),
        ...(Array.isArray(node.Cond) ? node.Cond : []),
        ...(node.Then ?? []),
        ...(node.Do ?? [])
      ]) {
        if (
          statement.Pos &&
          statement.Negated !== true &&
          statement.Background !== true &&
          (statement.Redirs?.length ?? 0) === 0 &&
          statement.Cmd?.Type === "BinaryCmd" &&
          exitGuard.test(spelling(source, statement.Cmd))
        ) {
          diagnostics.push({
            message: "[R33] Use an explicit if statement for this exit guard.",
            position: statement.Pos
          });
        }
      }
      for (const child of Object.values(node)) {
        pending.push(child);
      }
    }
  }
  for (const { position, message } of diagnostics.toSorted(
    (first, second) => first.position.Offset - second.position.Offset
  )) {
    process.stderr.write(
      `${file}:${position.Line}:${position.Col} ${message}\n`
    );
    process.exitCode = 1;
  }
}
