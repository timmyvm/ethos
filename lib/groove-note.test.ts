import { describe, expect, it } from "vitest";
import { grooveNote, threeCounts } from "./groove-note";
import { grooveOf, PER_RECORD, type Groove } from "./record";

const groove = (ums: number, i = 0): Groove => grooveOf({ seconds: 60, pauses: [], ums: Array.from({ length: ums }, (_, k) => 3 + k * 4) }, i, "pink");
const row = (ums: number, word = "um") => ({ fillers: Array.from({ length: ums }, (_, k) => ({ word, t: k })) });
/** a record whose ums go from `a` a recording to `b` */
const life = (n: number, a = 8, b = 2) => { const each = Array.from({ length: n }, (_, i) => Math.round(a + ((b - a) * i) / Math.max(1, n - 1))); return { recordings: n, grooves: each.map(groove), rows: each.map((k) => row(k)) }; };

describe("what one more groove means", () => {
  it("explains the first one, with the marks called what they are", () => {
    expect(grooveNote(life(1))).toEqual({ title: "That’s on the record", line: "Your first groove. The gaps are your pauses and the white marks are your ums. 45 of these fill a record." });
    expect(grooveNote({ recordings: 1, grooves: [groove(2)], rows: [row(2, "like")] }).line).toMatch(/your fillers/);
    expect(grooveNote({ recordings: 1, grooves: [groove(0)], rows: [row(0)] }).line).toBe("Your first groove. The gaps are your pauses. 45 of these fill a record.");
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
  it("puts what matters today before a joke: the run it keeps, a ring, a lesson, a level", () => {
    const at = life(12);
    expect(grooveNote({ ...at, repair: "One more keeps your 5 days in a row", ring: "Fillers" })).toEqual({ title: "That’s on the record", line: "One more keeps your 5 days in a row." });
    expect(grooveNote({ ...at, ring: "Fillers", lesson: { title: "The crutch", counts: "7, 7 and 4 fillers" } })).toEqual({ title: "That’s the whole Fillers ring", line: "Nine recordings. The last three had 7, 7 and 4 fillers." });
    expect(grooveNote({ ...at, lesson: { title: "The crutch", counts: null }, earned: "Pace reached level 3." })).toEqual({ title: "That’s a lesson done", line: "“The crutch”, all three of them." });
    expect(grooveNote({ ...at, earned: "First full minute: 1:02." }).line).toBe("First full minute: 1:02.");
    /* a level is worth the heading: with its own line under it where it has one, and one of his where it has not */
    expect(grooveNote({ ...at, won: { title: "Level 2 is open", line: "I cut in twice." }, earned: "Level 2 is open." })).toEqual({ title: "Level 2 is open", line: "I cut in twice." });
    expect(grooveNote({ ...at, won: { title: "Level 3 in Pace", line: null } })).toEqual({ title: "Level 3 in Pace", line: "Side A’s coming along." });
    expect(grooveNote({ ...at, won: { title: "Level 3 in Pace", line: null }, lesson: { title: "The crutch", counts: null } }).title).toBe("That’s a lesson done");
    expect(grooveNote(at).line).toBe("Side A’s coming along.");
  });
  it("only says it is kept, after words nobody should joke about", () => {
    const won = { title: "Level 2 is open", line: "I cut in twice." };
    expect(grooveNote({ ...life(12), plain: true, won, earned: "Cleanest recording yet." })).toEqual({ title: "That’s on the record", line: "It’s kept, with the others." });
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

it("reads three counts of the same thing in the order they were done, or not at all", () => {
  expect(threeCounts("fillers", [4, 4, 3])).toBe("4, 4 and 3 fillers");
  expect(threeCounts("pause", [2, 5, 6])).toBe("2, 5 and 6 clean pauses");
  expect(threeCounts("fillers", [4, null, 3])).toBeNull();
  expect(threeCounts("fillers", [4])).toBeNull();
});
it("never calls a score a count: a lesson nothing stored counts is told by its scores", () => {
  expect(threeCounts("repairs", [612, 640, 665])).toBe("scores of 612, 640 and 665");
  expect(threeCounts("range", [612, 640, 665])).toBe("scores of 612, 640 and 665");
  expect(grooveNote({ ...life(12), lesson: { title: "Finish it", counts: threeCounts("repairs", [612, 640, 665]) } }).line).toBe("“Finish it”, all three of them: scores of 612, 640 and 665.");
});
