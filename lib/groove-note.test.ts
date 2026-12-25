import { describe, expect, it } from "vitest";
import { grooveNote, threeCounts } from "./groove-note";
import { grooveOf, PER_RECORD, type Groove } from "./record";

const groove = (ums: number, i = 0): Groove => grooveOf({ seconds: 60, pauses: [], ums: Array.from({ length: ums }, (_, k) => 3 + k * 4) }, i, "pink");
const row = (ums: number, word = "um") => ({ fillers: Array.from({ length: ums }, (_, k) => ({ word, t: k })) });
/** a record whose ums go from `a` a recording to `b` */
const life = (n: number, a = 8, b = 2) => { const each = Array.from({ length: n }, (_, i) => Math.round(a + ((b - a) * i) / Math.max(1, n - 1))); return { recordings: n, grooves: each.map(groove), rows: each.map((k) => row(k)) }; };

describe("what one more groove means", () => {
  it("explains the first one, with the marks called what they are", () => {
    expect(grooveNote(life(1))).toEqual({ title: "That’s on the record", line: "Your first groove. The gaps are pauses and the white marks are ums. 45 of these fill a record." });
    expect(grooveNote({ recordings: 1, grooves: [groove(2)], rows: [row(2, "like")] }).line).toMatch(/the white marks are ums and likes/);
    expect(grooveNote({ recordings: 1, grooves: [groove(0)], rows: [row(0)] }).line).toBe("Your first groove. The gaps are pauses. 45 of these fill a record.");
  });
  it("goes gold on the forty fifth, with its first nine against its last", () => {
    const n = grooveNote(life(PER_RECORD));
    expect(n.title).toBe("That’s gone gold");
    expect(n.line).toMatch(/^45 recordings\. The first nine had \d+ ums, the last nine had \d+\.$/);
    expect(grooveNote({ ...life(45), recordings: 90 }).line).toMatch(/^90 recordings\. The first nine on this record had /);
    const [, first, last] = /(\d+) ums, the last nine had (\d+)/.exec(n.line)!;
    expect(Number(last)).toBeLessThan(Number(first));
  });
  it("never says the number when it has gone the other way", () => {
    expect(grooveNote(life(PER_RECORD, 2, 8)).line).toBe("45 recordings, and every groove on it is you.");
    for (let n = 18; n < 45; n++) expect(grooveNote(life(n, 2, 8)).line).not.toMatch(/first nine/);
  });
  it("says the counts on every other one once there are two nines to hold against each other", () => {
    expect(grooveNote(life(19)).line).toMatch(/^The first nine on this record had \d+ ums\. The last nine had \d+\.$/);
    expect(grooveNote(life(17)).line).not.toMatch(/first nine/);
  });
  const at = life(12), HIS = "Side A’s coming along.";
  const badge = { id: "seven", name: "Ethos 700", line: "A number of 700 or more. You got 706." };
  const lesson = { title: "The crutch", counts: "7, then 7, then 4 ums and likes" }, level = { title: "Steadier pace, level 3", line: "7 more like this one for level 4." };
  const gold = { title: "You beat him", line: "All 5 points. This one is cut in gold." }, best = { title: "Your best yet, 706", line: "It was 690 before." };
  it("puts why there is one more to do today before anything they won", () => {
    expect(grooveNote({ ...at, repair: "One more keeps your 5 days", badge, lesson, level })).toEqual({ title: "One more keeps your 5 days", line: "You missed one yesterday. A second today covers it." });
  });
  it("then the rarest thing they won, and only that one", () => {
    const won = { badge, mastered: { id: "qa", name: "Q&A" }, lesson, gold, level, best };
    expect(grooveNote({ ...at, ...won })).toEqual({ title: "Ethos 700", line: badge.line, turned: { kind: "badge", id: "seven" } });
    expect(grooveNote({ ...at, ...won, badge: null })).toEqual({ title: "Q&A, mastered", line: "Three days at level 3, three stars every time.", turned: { kind: "game", id: "qa" } });
    expect(grooveNote({ ...at, lesson, gold, level, best })).toEqual({ title: "That’s a lesson done", line: "“The crutch”, all three: 7, then 7, then 4 ums and likes.", turned: { kind: "lesson" } });
    expect(grooveNote({ ...at, lesson: { title: "The crutch", counts: null } }).line).toBe("“The crutch”, all three.");
    expect(grooveNote({ ...at, gold, level, best })).toEqual(gold);
    expect(grooveNote({ ...at, level, best })).toEqual(level);
    expect(grooveNote({ ...at, best })).toEqual(best);
    /* a level whose next is far off has one of his lines under it, and nothing won is one of his lines */
    expect(grooveNote({ ...at, level: { title: "Fewer fillers, level 6", line: null } })).toEqual({ title: "Fewer fillers, level 6", line: HIS });
    expect(grooveNote(at)).toEqual({ title: "That’s on the record", line: HIS });
    expect(grooveNote({ ...at, earned: "Your Presence was 720, up 40" })).toEqual({ title: "That’s on the record", line: "Your Presence was 720, up 40." });
  });
  it("a boss cut in gold goes before a badge that nearly everybody has in a week, and after one that few do", () => {
    expect(grooveNote({ ...at, gold, badge: { ...badge, easy: true } })).toEqual(gold);
    expect(grooveNote({ ...at, gold, badge }).title).toBe("Ethos 700");
  });
  it("a badge on somebody’s first still says what they are looking at", () => {
    expect(grooveNote({ ...at, recordings: 1, grooves: at.grooves.slice(0, 1), rows: at.rows.slice(0, 1), badge })).toMatchObject({ title: "Ethos 700", line: `${badge.line} And that’s your first groove. 45 of them fill a record.` });
  });
  it("turns the label over for a badge, a game and a lesson, and for nothing else", () => {
    for (const p of [{ gold }, { level }, { best }, { repair: "One more keeps your 5 days" }, {}]) expect(grooveNote({ ...at, ...p }).turned).toBeUndefined();
  });
  it("only says it is kept, after words nobody should joke about", () => {
    expect(grooveNote({ ...at, plain: true, badge, lesson, level, best, earned: "Your Presence was 720" })).toEqual({ title: "That’s on the record", line: "It’s kept, with the others." });
    expect(grooveNote({ ...life(PER_RECORD), plain: true }).title).toBe("That’s on the record");
    expect(grooveNote({ ...life(1), plain: true }).line).toBe("It’s kept.");
  });
  it("always has something short to say, and says it plainly", () => {
    for (let n = 1; n <= 120; n++) {
      const on = ((n - 1) % PER_RECORD) + 1;
      const { title, line } = grooveNote({ ...life(on), recordings: n });
      expect(title).not.toMatch(/[.!]$/);
      expect(line).toMatch(/[.!]$/);
      expect(line.length).toBeLessThanOrEqual(110);
      expect(`${title} ${line}`).not.toMatch(/—|\b(rep|reps|drill|workout|training|gym|lose|lost|fail)\b/i);
    }
  });
});

it("has a line of his own for each of twelve days, and counts the next ones made on a day", () => {
  const on = (day: number, today = 1) => grooveNote({ ...life(13, 2, 8), day, today }).line;
  const lines = Array.from({ length: 12 }, (_, d) => on(20_000 + d));
  expect(new Set(lines).size).toBe(12);
  expect(on(20_012)).toBe(lines[0]);
  expect([2, 3, 11].map((k) => on(20_000, k))).toEqual(["That’s two today.", "That’s three today.", "That’s 11 today."]);
});

it("reads three counts of the same thing in the order they were done, or not at all", () => {
  expect(threeCounts("fillers", [4, 4, 3])).toBe("4, then 4, then 3 ums and likes");
  expect(threeCounts("pause", [2, 5, 6])).toBe("2, then 5, then 6 clean pauses");
  expect(threeCounts("fillers", [4, null, 3])).toBeNull();
  expect(threeCounts("fillers", [4])).toBeNull();
});
it("never calls a score a count: a lesson nothing stored counts is told by its scores", () => {
  expect(threeCounts("repairs", [612, 640, 665])).toBe("scores of 612, then 640, then 665");
  expect(threeCounts("range", [612, 640, 665])).toBe("scores of 612, then 640, then 665");
  expect(grooveNote({ ...life(12), lesson: { title: "Finish it", counts: threeCounts("repairs", [612, 640, 665]) } }).line).toBe("“Finish it”, all three: scores of 612, then 640, then 665.");
});
