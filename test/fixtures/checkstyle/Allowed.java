class Allowed {
    void read(String[] words) {
        for (String word : words) {
            if (word.equals("continue")) {
                break;
            }
        }
    }
}
