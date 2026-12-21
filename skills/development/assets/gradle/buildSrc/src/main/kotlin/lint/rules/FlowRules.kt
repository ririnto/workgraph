package lint.rules

import io.github.ktlint.core.cli.ruleset.core.api.RuleSetV2Provider
import io.github.ktlint.core.rule.engine.core.api.RuleSetId
import io.github.ktlint.core.rule.engine.core.api.RuleV2Provider

class FlowRules : RuleSetV2Provider(RuleSetId("flow")) {
    override fun getRuleProviders(): Set<RuleV2Provider> = setOf(RuleV2Provider(::NoContinue))
}
