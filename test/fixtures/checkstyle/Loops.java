class Loops {
    void read(String[] words) {
        outer: for (String word : words) {
            if (word.isEmpty()) {
                continue;
            }
            for (char letter : word.toCharArray()) {
                if (letter == ' ') {
                    continue outer;
                }
                System.out.println(letter);
            }
        }
    }
}
