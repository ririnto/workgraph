package comments

import (
	"go/ast"
	"go/types"
	"go/version"
	"slices"

	"github.com/golangci/plugin-module-register/register"
	"golang.org/x/tools/go/analysis"
)

func init() {
	register.Plugin("rangevalues", func(any) (register.LinterPlugin, error) {
		return rangeValues{}, nil
	})
}

type rangeValues struct{}

func (rangeValues) GetLoadMode() string {
	return register.LoadModeTypesInfo
}

func (rangeValues) BuildAnalyzers() ([]*analysis.Analyzer, error) {
	return []*analysis.Analyzer{{
		Name: "rangevalues",
		Doc:  "reports value-only slice and map loops that discard the index or key",
		Run:  checkRangeValues,
	}}, nil
}

func checkRangeValues(pass *analysis.Pass) (any, error) {
	for file := range slices.Values(pass.Files) {
		if version.Compare(pass.TypesInfo.FileVersions[file], "go1.23") >= 0 {
			for node := range ast.Preorder(file) {
				if loop, ok := node.(*ast.RangeStmt); ok {
					checkRange(pass, loop)
				}
			}
		}
	}
	return nil, nil
}

func checkRange(pass *analysis.Pass, loop *ast.RangeStmt) {
	if !isBlank(loop.Key) || loop.Value == nil || isBlank(loop.Value) {
		return
	}
	collection := pass.TypesInfo.TypeOf(loop.X)
	if collection == nil {
		return
	}
	switch collection.Underlying().(type) {
	case *types.Slice:
		pass.Reportf(loop.Key.Pos(), "Use slices.Values when the index is unused")
	case *types.Map:
		pass.Reportf(loop.Key.Pos(), "Use maps.Values when the key is unused")
	}
}

func isBlank(expr ast.Expr) bool {
	id, ok := ast.Unparen(expr).(*ast.Ident)
	return ok && id.Name == "_"
}
