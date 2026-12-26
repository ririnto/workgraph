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

import (
	"maps"
	"slices"
)

func Probe() int {
	for word := range slices.Values([]string{"continue"}) {
		if word != "" {
			break
		}
	}
	for word := range maps.Values(map[int]string{1: "continue"}) {
		println(word)
	}
	for index, word := range []string{"indexed"} {
		println(index, word)
	}
	for key, value := range map[int]int{1: 2} {
		println(key, value)
	}
	for _, char := range "text" {
		println(char)
	}
	for _, n := range [1]int{1} {
		println(n)
	}
	return 1
}

func GenericValues[S ~[]E, E any, M ~map[K]V, K comparable, V any, A ~[2]E](items S, lookup M, fixed A) {
	for item := range slices.Values(items) {
		println(any(item))
	}
	var value any
	for value = range maps.Values(lookup) {
		println(value)
	}
	for _, item := range fixed {
		println(any(item))
	}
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

import "slices"

func Probe(rows [][]int) {
outer:
	for row := range slices.Values(rows) {
		for value := range slices.Values(row) {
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
    { FromLinter: "gocritic", Pos: { Line: 10 } },
    { FromLinter: "gocritic", Pos: { Line: 13 } }
  ]
});
assertSource(fixture, loops);
const values = `package status

type Names []string
type Scores map[string]int

func Probe(names Names, scores Scores, list []int, lookup map[int]string) {
	for _, name := range names {
		println(name)
	}
	for _, score := range scores {
		println(score)
	}
	var n int
	for _, n = range list {
		println(n)
	}
	var s string
	for _, s = range lookup {
		println(s)
	}
}


type NameSequence interface {
	Names | []string
}

type Entries[K comparable, V any] interface {
	~map[K]V
}

func GenericProbe[S NameSequence, M Entries[K, V], K comparable, V any](items S, lookup M) {
	for _, item := range items {
		println(item)
	}
	var value any
	for _, value = range lookup {
		println(value)
	}
}
`;
writeFileSync(fixture, values);
run(args, 1);
const sliceMessage = "Use slices.Values when the index is unused";
const mapMessage = "Use maps.Values when the key is unused";
assert.partialDeepStrictEqual(JSON.parse(readFileSync(report, "utf-8")), {
  Issues: [
    { FromLinter: "rangevalues", Pos: { Line: 7 }, Text: sliceMessage },
    { FromLinter: "rangevalues", Pos: { Line: 10 }, Text: mapMessage },
    { FromLinter: "rangevalues", Pos: { Line: 14 }, Text: sliceMessage },
    { FromLinter: "rangevalues", Pos: { Line: 18 }, Text: mapMessage },
    { FromLinter: "rangevalues", Pos: { Line: 33 }, Text: sliceMessage },
    { FromLinter: "rangevalues", Pos: { Line: 37 }, Text: mapMessage }
  ]
});
assertSource(fixture, values);
const legacy = `//go:build go1.22

${values}`;
writeFileSync(fixture, legacy);
run(args);
assertSource(fixture, legacy);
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
