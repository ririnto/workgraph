package comments

import (
	"go/ast"
	"go/doc"
	"regexp"
	"slices"
	"sort"
	"strings"

	"github.com/golangci/plugin-module-register/register"
	"golang.org/x/tools/go/analysis"
)

func init() {
	register.Plugin("comments", func(any) (register.LinterPlugin, error) {
		return plugin{}, nil
	})
}

type plugin struct{}

func (plugin) BuildAnalyzers() ([]*analysis.Analyzer, error) {
	return []*analysis.Analyzer{{
		Name: "comments",
		Doc:  "reports loose comments in function bodies",
		Run:  run,
	}}, nil
}

func (plugin) GetLoadMode() string {
	return register.LoadModeSyntax
}

var reserved = regexp.MustCompile(`^(?://(?:go:generate[ \t]|line[ \t]|nolint(?:[: \t]|$)|lint:(?:ignore|file-ignore)[ \t])|/\*line[ \t]|(?://|/\*)[ \t\r\n*!]*(?i:SPDX-(?:License-Identifier|FileCopyrightText):|copyright\b[ \t]*:?[ \t]*(?:[0-9]{4}\b|©|\(c\))|©))`)

type commentBoundaries struct {
	kept   map[*ast.CommentGroup]bool
	bodies []*ast.BlockStmt
}

func collectCommentBoundaries(file *ast.File, outputs map[string]bool) commentBoundaries {
	var bodies []*ast.BlockStmt
	kept := make(map[*ast.CommentGroup]bool)
	ast.Inspect(file, func(node ast.Node) bool {
		var body *ast.BlockStmt
		switch node := node.(type) {
		case *ast.FuncDecl:
			body = node.Body
			if node.Recv == nil && body != nil && outputs[node.Name.Name] {
				end := sort.Search(len(file.Comments), func(i int) bool {
					return file.Comments[i].End() > body.End()
				})
				if end > 0 {
					kept[file.Comments[end-1]] = true
				}
			}
		case *ast.FuncLit:
			body = node.Body
		case *ast.GenDecl:
			kept[node.Doc] = true
		case *ast.TypeSpec:
			kept[node.Doc] = true
		case *ast.ValueSpec:
			kept[node.Doc] = true
		case *ast.Field:
			kept[node.Doc] = true
		}
		if body != nil && (len(bodies) == 0 || bodies[len(bodies)-1].End() < body.Pos()) {
			bodies = append(bodies, body)
		}
		return true
	})
	return commentBoundaries{bodies: bodies, kept: kept}
}

func run(pass *analysis.Pass) (any, error) {
	for file := range slices.Values(pass.Files) {
		filename := pass.Fset.PositionFor(file.Pos(), false).Filename
		outputs := make(map[string]bool)
		if strings.HasSuffix(filename, "_test.go") {
			for example := range slices.Values(doc.Examples(file)) {
				outputs["Example"+example.Name] = example.Output != "" || example.EmptyOutput
			}
		}
		boundaries := collectCommentBoundaries(file, outputs)
		bodies := boundaries.bodies
		for group := range slices.Values(file.Comments) {
			if !boundaries.kept[group] {
				for comment := range slices.Values(group.List) {
					for len(bodies) > 0 && bodies[0].End() < comment.Pos() {
						bodies = bodies[1:]
					}
					if len(bodies) > 0 && bodies[0].Lbrace < comment.Pos() &&
						comment.End() <= bodies[0].Rbrace && !reserved.MatchString(comment.Text) {
						pass.Report(analysis.Diagnostic{
							Pos:     comment.Pos(),
							End:     comment.End(),
							Message: "Remove redundant comments and commented-out code. Fix workarounds at their source.",
						})
					}
				}
			}
		}
	}
	return nil, nil
}
