// Package main builds golangci-lint with the bundled comments analyzer.
package main

import (
	"log"
	"os"
	"runtime"

	"github.com/golangci/golangci-lint/v2/pkg/commands"
	"github.com/golangci/golangci-lint/v2/pkg/exitcodes"
)

func main() {
	if err := commands.Execute(commands.BuildInfo{GoVersion: runtime.Version()}); err != nil {
		log.New(os.Stderr, "", 0).Print(err)
		os.Exit(exitcodes.Failure)
	}
}
