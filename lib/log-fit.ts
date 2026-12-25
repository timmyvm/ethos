/**
 * A sentence that has to stay on so many lines, with something after it that can never be cut:
 * the day, what they talked about, and "Open it" (components/log/LogTop.tsx). The line under it is
 * being held by a thumb, so a sentence that took one line more would push it out of the way.
 *
 * What gives is the middle of it, cut between two words. `wide` measures; a browser breaks lines the
 * same way where the text is set to break greedily (`text-wrap: wrap`).
 */
export function fitted({ before, words, after, width, lines, wide }: { before: string; words: string; after: string; width: number; lines: number; wide: (text: string, part: "words" | "after") => number }): string {
  const space = wide(" ", "words");
  const [head, tail] = [before.split(" ").filter(Boolean), words.split(" ").filter(Boolean)];
  const holds = (some: readonly string[]) => {
    let at = 0, line = 1;
    const put = (w: number) => {
      if (at && at + space + w > width) { line += 1; at = w; } else at += (at ? space : 0) + w;
    };
    for (const w of [...head, ...some]) put(wide(w, "words"));
    put(wide(after, "after"));
    return line <= lines;
  };
  if (holds(tail)) return words;
  for (let n = tail.length - 1; n > 0; n--) {
    const some = [...tail.slice(0, n - 1), `${tail[n - 1].replace(/[\s,.;:]+$/, "")}…`];
    if (holds(some)) return some.join(" ");
  }
  return `${tail[0] ?? ""}…`;
}
