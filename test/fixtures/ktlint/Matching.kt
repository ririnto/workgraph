fun matching() {
    // Print the initial label.
    println("outside")
    listOf(1).forEach {
        /*
         * Workaround note inside a lambda.
         */
        println(it)
    }
}

fun expressionBody(): Int =
    // Return a fixed value.
    1

val expressionProperty: Int
    get() =
        /*
         * Return a fixed property value.
         */
        2
