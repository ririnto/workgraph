/** Public function contract. */
fun preserved() {
    // SPDX-License-Identifier: MIT
    val commentText = "// not a Kotlin comment"

    // language=JSON
    val json = """{"hello":"world"}"""
    println(commentText + json)
}

/** Contract for the JSON example. */
@Deprecated("Use a project-specific example.")
fun preservedExpression(): String =
    // language=JSON
    """{"hello":"world"}"""
