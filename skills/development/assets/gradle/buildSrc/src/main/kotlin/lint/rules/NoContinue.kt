package lint.rules

import com.intellij.lang.ASTNode
import io.github.ktlint.core.rule.engine.core.api.RuleId
import io.github.ktlint.core.rule.engine.core.api.RuleV2
import org.jetbrains.kotlin.psi.KtContinueExpression

internal class NoContinue : RuleV2(RuleId("flow:no-continue"), About()) {
    override fun beforeVisitChildNodes(node: ASTNode) {
        if (node.psi is KtContinueExpression) {
            emit(node.startOffset, "Invert the guard or extract the loop body instead of using continue.")
        }
    }
}
