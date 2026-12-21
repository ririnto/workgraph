package example

fun loop(values: List<String?>) {
    outer@ for (value in values) {
        val nonNull = value ?: continue
        for (c in nonNull) {
            if (c == ' ') {
                continue@outer
            }
            println(c)
        }
    }
}
