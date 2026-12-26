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
	underlying := collection.Underlying()
	if parameter, ok := types.Unalias(collection).(*types.TypeParam); ok {
		underlying = constrainedCollection(parameter)
	}
	switch underlying.(type) {
	case *types.Slice:
		pass.Reportf(loop.Key.Pos(), "Use slices.Values when the index is unused")
	case *types.Map:
		pass.Reportf(loop.Key.Pos(), "Use maps.Values when the key is unused")
	}
}

func constrainedCollection(parameter *types.TypeParam) types.Type {
	pending := []types.Type{parameter.Constraint()}
	seen := make(map[types.Type]bool)
	for len(pending) > 0 {
		constraint := pending[len(pending)-1].Underlying()
		pending = pending[:len(pending)-1]
		if !seen[constraint] {
			seen[constraint] = true
			switch constraint := constraint.(type) {
			case *types.Slice, *types.Map:
				if types.AssignableTo(parameter, constraint) {
					return constraint
				}
			case *types.Interface:
				for index := range constraint.NumEmbeddeds() {
					pending = append(pending, constraint.EmbeddedType(index))
				}
			case *types.Union:
				for index := range constraint.Len() {
					pending = append(pending, constraint.Term(index).Type())
				}
			}
		}
	}
	return nil
}

func isBlank(expr ast.Expr) bool {
	id, ok := ast.Unparen(expr).(*ast.Ident)
	return ok && id.Name == "_"
}
