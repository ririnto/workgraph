package lint.rules

import com.intellij.lang.ASTNode
import io.github.ktlint.core.rule.engine.core.api.RuleId
import io.github.ktlint.core.rule.engine.core.api.RuleV2
import org.jetbrains.kotlin.lexer.KtTokens
import org.jetbrains.kotlin.psi.KtDeclaration
import org.jetbrains.kotlin.psi.KtDeclarationWithBody
import org.jetbrains.kotlin.psi.KtFunctionLiteral

/** Diagnose loose comments in function bodies and lambdas without editing source. */
internal class NoBodyComments : RuleV2(RuleId("comments:no-body-comments"), About()) {
    private companion object {
        val legalMarker: Regex =
            Regex(
                """^(?:SPDX-(?:License-Identifier|FileCopyrightText):|copyright\b[ \t]*:?[ \t]*(?:[0-9]{4}\b|©|\(c\))|©)""",
                RegexOption.IGNORE_CASE
            )
    }

    override fun beforeVisitChildNodes(node: ASTNode) {
        val text =
            when (node.elementType) {
                KtTokens.EOL_COMMENT -> node.text.removePrefix("//")
                KtTokens.BLOCK_COMMENT, KtTokens.DOC_COMMENT -> node.text.removePrefix("/*")
                else -> return
            }.removeSuffix("*/").trimStart { it.isWhitespace() || it == '*' || it == '!' }.trimEnd()
        if (node.elementType == KtTokens.DOC_COMMENT && node.treeParent.psi is KtDeclaration) {
            return
        }
        if (
            legalMarker.containsMatchIn(text) ||
            text.startsWith("language=") ||
            text.startsWith("noinspection ") ||
            text.startsWith("region ") ||
            text == "endregion" ||
            text == "@formatter:on" ||
            text == "@formatter:off" ||
            text == "ktlint-disable" ||
            text.startsWith("ktlint-disable ") ||
            text == "ktlint-enable" ||
            text.startsWith("ktlint-enable ")
        ) {
            return
        }
        if (
            generateSequence(node) { it.treeParent }.zipWithNext().any { (child, parent) ->
                when (val owner = parent.psi) {
                    is KtFunctionLiteral -> {
                        true
                    }

                    is KtDeclarationWithBody -> {
                        val body = owner.bodyExpression?.node
                        val equals = owner.equalsToken
                        body == child ||
                            (
                                child == node && body != null && equals != null &&
                                    node.startOffset in equals.textRange.endOffset until body.startOffset
                            )
                    }

                    else -> {
                        false
                    }
                }
            }
        ) {
            emit(
                node.startOffset,
                "Delete comments that restate code. Remove dead code and fix workarounds."
            )
        }
    }
}
