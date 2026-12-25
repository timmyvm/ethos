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
    expect(badgeNow({ id: "b", reps, spine: spine(reps), was: null })).toEqual({ id: "seven", name: "Seven hundred", line: "A score of 700 or more. You got 706.", easy: false });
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
    expect(line(6)).toMatchObject({ id: "silence", line: "5 pauses between sentences. You had 6." });
    expect(line(4)?.line).toBe("5 pauses between sentences. You had 6, 4 of them clean.");
    expect(line(0)?.line).toBe("5 pauses between sentences. You had 6, none of them clean.");
  });
  it("on their first says none of the ones that nearly everybody has on a first", () => {
    const reps = [rep("a", 1)];
    expect(badgeNow({ id: "a", reps, spine: spine(reps), was: null })).toBeNull();
  });
});
