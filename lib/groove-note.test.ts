import { describe, expect, it } from "vitest";
import { grooveNote, lessonCounts } from "./groove-note";
import { grooveOf, PER_RECORD, type Groove } from "./record";

const groove = (ums: number, i = 0): Groove => grooveOf({ seconds: 60, pauses: [], ums: Array.from({ length: ums }, (_, k) => 3 + k * 4) }, i, "pink");
const row = (ums: number, word = "um") => ({ fillers: Array.from({ length: ums }, (_, k) => ({ word, t: k })) });
/** a record whose ums go from `a` a recording to `b` */
const life = (n: number, a = 8, b = 2) => { const each = Array.from({ length: n }, (_, i) => Math.round(a + ((b - a) * i) / Math.max(1, n - 1))); return { recordings: n, grooves: each.map(groove), rows: each.map((k) => row(k)) }; };

describe("what a recording won, over its record", () => {
  it("is nothing where it won nothing: there is no page then, and its groove is cut on Today", () => {
    for (let n = 1; n <= 120; n++) { const on = ((n - 1) % PER_RECORD) + 1; if (on < PER_RECORD) expect(grooveNote({ ...life(on), recordings: n })).toBeNull(); }
  });
  it("goes gold on the forty fifth, with its first nine against its last", () => {
    const n = grooveNote(life(PER_RECORD))!;
    expect(n.title).toBe("Fewer fillers than before");
    expect(n.line).toMatch(/^45 recordings\. The first nine had \d+ ums, the last nine had \d+\.$/);
    expect(grooveNote({ ...life(45), recordings: 90 })!.line).toMatch(/^90 recordings\. The first nine on this record had /);
    const [, first, last] = /(\d+) ums, the last nine had (\d+)/.exec(n.line)!;
    expect(Number(last)).toBeLessThan(Number(first));
  });
  it("never says the count when it has gone the other way", () => {
    expect(grooveNote(life(PER_RECORD, 2, 8))!.line).toBe("45 recordings, and every groove on it is you.");
  });
  const at = life(12);
  const badge = { id: "seven", name: "Ethos 700", line: "A score of 700 or more." };
  const lesson = (counts: (number | null)[], trait: "fillers" | "pause" = "fillers") => ({ title: "The crutch", hue: "pink" as const, counts: lessonCounts(trait, counts) });
  const gold = { title: "That one’s gold", line: "A boss you beat is cut in gold. That’s your first." };
  it("puts why there is one more to do today before anything they won", () => {
    expect(grooveNote({ ...at, repair: "One more keeps your 5 days", badge, lesson: lesson([7, 7, 4]) })).toEqual({ title: "One more keeps your 5 days", line: "You missed one yesterday. A second today covers it. And “The crutch” is done." });
    expect(grooveNote({ ...at, repair: "One more keeps your 5 days", badge })!.line).toBe("You missed one yesterday. A second today covers it.");
  });
  it("then the rarest thing they won, and only that one, but for a lesson that the same recording finished: that is never left unsaid", () => {
    const won = { badge, mastered: { id: "qa", name: "Q&A" }, lesson: lesson([7, 7, 4]), gold };
    expect(grooveNote({ ...at, ...won })).toEqual({ title: "Ethos 700", line: `${badge.line} And “The crutch” is done.`, turned: { kind: "badge", id: "seven" } });
    expect(grooveNote({ ...at, badge })!.line).toBe(badge.line);
    /* and the figure it was won with goes along, for the page to say it big */
    expect(grooveNote({ ...at, badge: { ...badge, won: { n: "706", is: "your score" } } })!.won).toEqual({ n: "706", is: "your score" });
    expect(grooveNote({ ...at, badge: { ...badge, won: null } })).not.toHaveProperty("won");
    expect(grooveNote({ ...life(PER_RECORD, 8, 2), lesson: lesson([7, 7, 4]) })!.line).toMatch(/ And “The crutch” is done\.$/);
    expect(grooveNote({ ...at, ...won, badge: null })).toEqual({ title: "Q&A, mastered", line: "Three days at level 3, three stars every time.", turned: { kind: "game", id: "qa" } });
    expect(grooveNote({ ...at, lesson: lesson([7, 7, 4]), gold })).toEqual({ title: "That’s a lesson done", line: "“The crutch”, all three: 7, then 7, then 4 ums and likes.", turned: { kind: "lesson", better: true, hue: "pink" } });
    expect(grooveNote({ ...at, gold })).toEqual(gold);
  });
  it("a boss cut in gold goes before a badge that nearly everybody has in a week, and after one that few do", () => {
    expect(grooveNote({ ...at, gold, badge: { ...badge, easy: true } })).toEqual(gold);
    expect(grooveNote({ ...at, gold, badge })!.title).toBe("Ethos 700");
  });
  it("says each of them plainly, and none of them with a joke in place of the fact", () => {
    for (const p of [{ badge }, { mastered: { id: "qa", name: "Q&A" } }, { lesson: lesson([7, 7, 4]) }, { lesson: lesson([4, 7, 7]) }, { gold }, { repair: "One more keeps your 5 days" }]) {
      const { title, line } = grooveNote({ ...at, ...p })!;
      expect(title).not.toMatch(/[.!]$/);
      expect(line).toMatch(/[.!]$/);
      expect(line.length).toBeLessThanOrEqual(110);
      expect(`${title} ${line}`).not.toMatch(/—|groove|\blevel\u00a0\d|\b(rep|reps|drill|workout|training|gym|lose|lost|fail)\b/i);
    }
  });
});

describe("a lesson’s three", () => {
  const end = (trait: Parameters<typeof lessonCounts>[0], counts: (number | null)[]) => grooveNote({ ...life(12), lesson: { title: "Pause between sentences", hue: "blue", counts: lessonCounts(trait, counts) } })!;
  it("are praised only where the last is better than the first, whichever way better is", () => {
    for (const [trait, counts] of [["pause", [1, 3, 6]], ["fillers", [6, 7, 2]], ["pace", [190, 120, 150]], ["repairs", [612, 600, 640]]] as const) expect(end(trait, [...counts]), trait).toMatchObject({ title: "That’s a lesson done", turned: { better: true } });
    /* a judge got worse three times in a row, and it clapped */
    for (const [trait, counts] of [["pause", [6, 3, 1]], ["fillers", [2, 7, 6]], ["pace", [150, 120, 190]], ["repairs", [640, 600, 612]], ["pause", [4, 6, 4]]] as const) expect(end(trait, [...counts]), trait).toMatchObject({ title: "All three done", turned: { better: false } });
  });
  it("say which was the best of them, where one was, and never which was the worst", () => {
    expect(end("pause", [6, 3, 1]).line).toBe("6, then 3, then 1 clean pauses. The first was the best of them.");
    expect(end("pause", [3, 4, 3]).line).toBe("3, then 4, then 3 clean pauses. The second was the best of them.");
    expect(end("pause", [4, 4, 4]).line).toBe("4, then 4, then 4 clean pauses.");
    /* an easy pace is an easy pace, wherever in it */
    expect(end("pace", [150, 190, 140]).line).toBe("150, then 190, then 140 words a minute.");
    expect(end("pause", [6, null, 1]).line).toBe("“Pause between sentences”, all three.");
  });
  it("never call a score a count: a lesson nothing stored counts is told by its scores", () => {
    expect(lessonCounts("repairs", [612, 640, 665])).toEqual({ says: "scores of 612, then 640, then 665", better: true, best: 2 });
    expect(end("range", [665, 640, 612]).line).toBe("Scores of 665, then 640, then 612. The first was the best of them.");
    expect(lessonCounts("fillers", [4])).toBeNull();
  });
});
