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
