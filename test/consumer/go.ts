import assert from "node:assert/strict";
import {
  cpSync,
  mkdtempDisposableSync,
  readFileSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { assertSource, consumerCommand } from "../fixtures/consumer.ts";

const asset = path.resolve("skills/development/assets/golang");
using directory = mkdtempDisposableSync(
  path.join(tmpdir(), "workgraph-go-consumer-")
);
const consumer = directory.path;
const example = path.join(consumer, "example");

const run = consumerCommand("go", {
  cwd: consumer,
  env: { ...process.env, CGO_ENABLED: "0", GOWORK: "off" }
});

cpSync(asset, consumer, { recursive: true });
const report = path.join(consumer, "lint.json");
const args = [
  "tool",
  "golangci-lint",
  "run",
  "--config",
  ".golangci.yaml",
  `--output.json.path=${report}`,
  "--output.text.path=",
  "./example/..."
];
const fixture = path.join(example, "fixture.go");
const clean = `package status

func Probe() int {
	for _, word := range []string{"continue"} {
		if word != "" {
			break
		}
	}
	return 1
}
`;
const exampleTest = path.join(example, "status_test.go");
const examples = `package status

import "fmt"

func ExampleRead() {
	fmt.Println(Read())
	// Unordered output:
	// 1
}

func ExampleRead_empty() {
	Read()
	// Output:
}
`;
writeFileSync(exampleTest, examples);
writeFileSync(fixture, clean);
run(["test", "./example"]);
run(args);
assertSource(fixture, clean);
assertSource(exampleTest, examples);
const source = clean
  .replace("func Probe", "func obsolete() int { return 0 }\n\nfunc Probe")
  .replace("\treturn 1", "\t// Output: 1\n\treturn 1");
writeFileSync(fixture, source);
run(args, 1);
assert.partialDeepStrictEqual(JSON.parse(readFileSync(report, "utf-8")), {
  Issues: [
    {
      FromLinter: "comments",
      Text: "Remove redundant comments and commented-out code. Fix workarounds at their source."
    },
    { FromLinter: "unused", Text: "func obsolete is unused" }
  ]
});
assertSource(fixture, source);
const loops = `package status

func Probe(rows [][]int) {
outer:
	for _, row := range rows {
		for _, value := range row {
			if value == 0 {
				continue
			}
			if value < 0 {
				continue outer
			}
			println(value)
		}
	}
}
`;
writeFileSync(fixture, loops);
run(args, 1);
assert.partialDeepStrictEqual(JSON.parse(readFileSync(report, "utf-8")), {
  Issues: [
    { FromLinter: "gocritic", Pos: { Line: 8 } },
    { FromLinter: "gocritic", Pos: { Line: 11 } }
  ]
});
assertSource(fixture, loops);
const script = path.join(example, "fixture.sh");
const shell = "#!/bin/sh\nif true; then\n  echo ok\nfi\n";
writeFileSync(script, shell);
const format = ["tool", "shfmt", "-i", "2", "-d", "example/fixture.sh"];
assert.equal(run(format), "");
assertSource(script, shell);
const misindented = shell.replace("  echo", "    echo");
writeFileSync(script, misindented);
run(format, 1);
assertSource(script, misindented);
process.stdout.write(
  "The copied Go sample ran its declared custom linter and formatter without changing source.\n"
);
