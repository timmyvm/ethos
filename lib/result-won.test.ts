import { describe, expect, it } from "vitest";
import type { RepNumbers, RepSpine } from "./client-data";
import { badgeNow, levelNow } from "./result-won";
import { TRAITS, type LevelUp, type TraitKey } from "./traits";

const up = (key: TraitKey, to: number, more = 7): LevelUp => ({ key, from: to - 1, to, paid: 66, more });

describe("the level it took a skill to", () => {
  it("is said as what it is a level of, so “Restarts” going up never reads as more of them", () => {
    expect(levelNow([up("repairs", 2)], null)).toEqual({ title: "Fewer sentence restarts, level\u00a02", line: "7 more like this one for level 3." });
    expect(levelNow([up("pause", 3, 1)], null)?.line).toBe("One more like this one for level 4.");
    for (const { key } of TRAITS) expect(levelNow([up(key, 2)], null)?.title, key).toMatch(/^[A-Z][a-z ]+, level\u00a02$/);
  });
  it("is the skill they practised, before any other that went up with it", () => {
    expect(levelNow([up("pace", 3), up("pause", 2)], "pause")?.title).toMatch(/^Cleaner pauses/);
    expect(levelNow([up("pace", 3), up("pause", 2)], "fillers")?.title).toMatch(/^Steadier pace/);
  });
  it("says how far the next is only where it is near, and is nothing where nothing went up", () => {
    expect(levelNow([up("fillers", 6, 23)], null)).toEqual({ title: "Fewer fillers, level\u00a06", line: null });
    for (const none of [null, undefined, []]) expect(levelNow(none, "pace")).toBeNull();
  });
});

describe("the badge it earned", () => {
  /** the row of it, and the spine's: what each keeps is what the app reads of it */
  type Row = RepNumbers & RepSpine;
  const rep = (id: string, day: number, o: Partial<Row> = {}): Row => ({ id, created_at: new Date(Date.UTC(2026, 11, day, 9)).toISOString(), lesson_id: "topic:t1", scenario: null, duration_s: 62, wpm: 170, filler_count: 9, fillers: Array.from({ length: 9 }, (_, t) => ({ word: "like", t: t * 3 })), pauses: [], ethos_index: 610, stars: 1, ...o }) as unknown as Row;
  const spine = (reps: Row[]): RepSpine[] => reps;
  it("is one this recording won, with what it takes and what they had", () => {
    const reps = [rep("a", 1), rep("b", 2, { ethos_index: 706 })];
    expect(badgeNow({ id: "b", reps, spine: spine(reps), was: null })).toEqual({ id: "seven", name: "Ethos 700", line: "A number of 700 or more. You got 706.", easy: false });
  });
  it("is not one an earlier recording had won, and is nothing where there is none", () => {
    const reps = [rep("a", 1, { ethos_index: 720 }), rep("b", 2, { ethos_index: 730 })];
    expect(badgeNow({ id: "b", reps, spine: spine(reps), was: null })?.id).not.toBe("seven");
    const again = [rep("a", 1), rep("b", 2)];
    expect(badgeNow({ id: "b", reps: again, spine: spine(again), was: null })).toBeNull();
    expect(badgeNow({ id: "b", reps: [], spine: [], was: null })).toBeNull();
  });
  it("on their first says none of the ones that nearly everybody has on a first", () => {
    const reps = [rep("a", 1)];
    expect(badgeNow({ id: "a", reps, spine: spine(reps), was: null })).toBeNull();
  });
});
