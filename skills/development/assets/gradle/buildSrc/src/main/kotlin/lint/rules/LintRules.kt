package lint.rules

import io.github.ktlint.core.cli.ruleset.core.api.RuleSetV2Provider
import io.github.ktlint.core.rule.engine.core.api.RuleSetId
import io.github.ktlint.core.rule.engine.core.api.RuleV2Provider

/** Register the local rules with the consuming project's ktlint runtime. */
class LintRules : RuleSetV2Provider(RuleSetId("comments")) {
    override fun getRuleProviders(): Set<RuleV2Provider> = setOf(RuleV2Provider(::NoBodyComments))
}
