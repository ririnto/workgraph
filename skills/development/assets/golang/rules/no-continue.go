//go:build ruleguard

package gorules

import "github.com/quasilyte/go-ruleguard/dsl"

func noContinue(m dsl.Matcher) {
	m.Match(`continue`, `continue $label`).Report(`Invert the guard or extract the loop body instead of using continue`)
}
