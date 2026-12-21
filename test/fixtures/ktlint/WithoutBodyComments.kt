fun withoutBodyComments() {
    for (word in listOf("continue")) {
        if (word.isEmpty()) {
            break
        }
    }
    listOf(1).forEach {
        println(it)
    }
}
