/**
 * Words set as they should be printed. The topics and the lessons are written with the
 * straight quotes a keyboard has, and at the size of a heading those show: this turns
 * them the way the writer meant. For what is drawn only. What is stored, sent or
 * matched keeps the words as they were written.
 */
export const curly = (text: string): string =>
  text
    .replace(/(^|[\s([“])'(?=\S)/g, "$1‘")
    .replace(/'/g, "’")
    .replace(/(^|[\s([])"(?=\S)/g, "$1“")
    .replace(/"/g, "”");
