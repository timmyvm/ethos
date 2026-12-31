import { describe, expect, it } from "vitest";
import type { RepNumbers, RepSpine } from "./client-data";
import type { Pause } from "./metrics";
import { badgeNow } from "./result-won";

describe("the badge it earned", () => {
  /** the row of it, and the spine's: what each keeps is what the app reads of it */
  type Row = RepNumbers & RepSpine;
  const rep = (id: string, day: number, o: Partial<Row> = {}): Row => ({ id, created_at: new Date(Date.UTC(2026, 11, day, 9)).toISOString(), lesson_id: "topic:t1", scenario: null, duration_s: 62, wpm: 170, filler_count: 9, fillers: Array.from({ length: 9 }, (_, t) => ({ word: "like", t: t * 3 })), pauses: [], ethos_index: 610, stars: 1, ...o }) as unknown as Row;
  const spine = (reps: Row[]): RepSpine[] => reps;
  it("is one this recording won, with what it takes and what they had", () => {
    const reps = [rep("a", 1), rep("b", 2, { ethos_index: 706 })];
    expect(badgeNow({ id: "b", reps, spine: spine(reps), was: null })).toEqual({ id: "seven", name: "Seven hundred", line: "A score of 700 or more.", won: { n: "706", is: "your score" }, easy: false });
  });
  it("is not one an earlier recording had won, and is nothing where there is none", () => {
    const reps = [rep("a", 1, { ethos_index: 720 }), rep("b", 2, { ethos_index: 730 })];
    expect(badgeNow({ id: "b", reps, spine: spine(reps), was: null })?.id).not.toBe("seven");
    const again = [rep("a", 1), rep("b", 2)];
    expect(badgeNow({ id: "b", reps: again, spine: spine(again), was: null })).toBeNull();
    expect(badgeNow({ id: "b", reps: [], spine: [], was: null })).toBeNull();
  });
  it("says the count the page before it said as well, where it counts something else", () => {
    const pause = (t: number, clean: boolean) => ({ t, len: 1.2, kind: "pre", verdict: clean ? "landing" : "filled" }) as unknown as Pause;
    const line = (clean: number) => { const reps = [rep("a", 1, { scorable: true }), rep("b", 2, { scorable: true, pauses: Array.from({ length: 6 }, (_, i) => pause(4 + i * 8, i < clean)) })]; return badgeNow({ id: "b", reps, spine: spine(reps), was: null }); };
    expect(line(6)).toMatchObject({ id: "silence", line: "5 pauses between sentences.", won: { n: "6", is: "pauses" } });
    expect(line(4)?.won).toEqual({ n: "6", is: "pauses, 4 of them clean" });
    expect(line(0)?.won).toEqual({ n: "6", is: "pauses, none of them clean" });
  });
  /* "You got 905" stood in small grey letters at the end of a sentence, and it is the number they will remember. */
  it("says the figure it was won with by itself, with what it is a figure of, and never in the sentence as well", () => {
    const pause = (t: number) => ({ t, len: 1.24, kind: "pre", verdict: "landing" }) as unknown as Pause;
    const likes = (n: number) => Array.from({ length: n }, (_, t) => ({ word: "like", t: t * 3 }));
    const won = (now: Partial<Row>, before = 1) => { const reps = [...Array.from({ length: before }, (_, i) => rep(`a${i}`, 1 + i, { scorable: true, ...(before > 1 ? { wpm: 150 } : null) })), rep("b", before + 1, { scorable: true, ...now })]; return badgeNow({ id: "b", reps, spine: spine(reps), was: null })!; };
    const said = [won({ ethos_index: 905 }), won({ ethos_index: 712 }), won({ filler_count: 2, fillers: likes(2) }), won({ pauses: [pause(9)] }), won({ wpm: 145.4 }, 4), won({}, 29)];
    expect(said.map((b) => [b.id, b.won])).toEqual([["eight", { n: "905", is: "your score" }], ["seven", { n: "712", is: "your score" }], ["clean", { n: "1.9", is: "ums and likes a minute" }], ["between", { n: "1.2", is: "seconds" }], ["zone", { n: "145", is: "words a minute" }], ["thirty", null]]);
    expect(won({ pauses: [{ ...pause(9), len: 1.02 } as Pause] }).won).toEqual({ n: "1", is: "second" });
    for (const b of said) { expect(b.line).toMatch(/\.$/); if (b.won) expect(b.line).not.toContain(b.won.n); }
  });
  it("on their first says none of the ones that nearly everybody has on a first", () => {
    const reps = [rep("a", 1)];
    expect(badgeNow({ id: "a", reps, spine: spine(reps), was: null })).toBeNull();
  });
});
