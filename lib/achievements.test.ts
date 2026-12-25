import { describe, expect, it } from "vitest";
import { EARNED } from "@/components/you/pictures";
import { achievements, earnedLine, goesOn, isWhole, tallyOf, type Earned } from "./achievements";
import type { RepNumbers, StoredRep as RepRow } from "./client-data";

/** Enough words to score (`measured`): the rows below are real takes. */
const SAID =
  "The best part of my week was a long walk by the river with my sister after work on Friday, talking about nothing much.";

function rep(over: Partial<RepRow> = {}): RepRow {
  return {
    id: "r",
    lesson_id: "f1",
    created_at: new Date(2026, 7, 9).toISOString(),
    duration_s: 60,
    transcript: SAID,
    wpm: 145,
    filler_count: 5,
    fillers: [],
    pauses: [],
    stars: 2,
    focus: null,
    strength: null,
    supply: null,
    ethos_index: 600,
    audio_path: null,
    dimensions: null,
    mode: "daily",
    mods: [],
    xp_multiplier: 1,
    boss_topic_id: null,
    accuracy: null,
    capture_mode: "voice",
    delivery_metrics: null,
    presence_score: null,
    delivery_moments: null,
    ...over,
  };
}

/** The shelf of somebody whose recordings are these, all of them, the oldest first. */
const shelf = (reps: RepRow[]) => achievements(tallyOf(reps));
const byId = (reps: RepRow[], id: string) => shelf(reps).find((a) => a.id === id)!;

describe("achievements", () => {
  it("earns nothing on an empty history", () => {
    expect(shelf([]).every((a) => !a.earned)).toBe(true);
  });

  it("earns the first rep immediately", () => {
    expect(byId([rep()], "first").earned).toBe(true);
  });

  it("earns the clean run only under 3 fillers/min", () => {
    expect(byId([rep({ filler_count: 5 })], "clean").earned).toBe(false);
    expect(byId([rep({ filler_count: 2 })], "clean").earned).toBe(true);
  });

  it("counts composed pauses, not beats", () => {
    const pauses = [
      ...Array.from({ length: 5 }, (_, i) => ({ t: i, len: 1.2, kind: "pre" as const })),
      { t: 9, len: 0.4, kind: "beat" as const },
    ];
    expect(byId([rep({ pauses })], "silence").earned).toBe(true);
    const mostlyBeats = Array.from({ length: 8 }, (_, i) => ({
      t: i,
      len: 0.4,
      kind: "beat" as const,
    }));
    expect(byId([rep({ pauses: mostlyBeats })], "silence").earned).toBe(false);
  });

  it("tracks streak badges off the longest run", () => {
    const week = Array.from({ length: 7 }, (_, i) =>
      rep({ created_at: new Date(2026, 7, 3 + i).toISOString() })
    );
    expect(byId(week, "week").earned).toBe(true);
    expect(byId(week, "fortnight").earned).toBe(false);
    expect(byId(week, "fortnight").progress).toBeCloseTo(0.5);
  });

  it("earns index badges from the best rep ever", () => {
    const reps = [rep({ ethos_index: 640 }), rep({ ethos_index: 712 })];
    expect(byId(reps, "seven").earned).toBe(true);
    expect(byId(reps, "eight").earned).toBe(false);
  });

  /* A two-word take at 0 fillers a minute earned the cleanest one. */
  it("earns no number off a take too short to score, and still counts it", () => {
    const short = rep({ transcript: "Okay then.", duration_s: 5, filler_count: 0, wpm: 145 });
    const reps = [rep({ filler_count: 5 }), short];
    expect(byId(reps, "clean").earned).toBe(false);
    expect(byId(Array.from({ length: 5 }, () => short), "zone").progress).toBe(0);
    expect(byId([short], "first").earned).toBe(true);
  });

  it("reports partial progress for unearned badges", () => {
    const reps = Array.from({ length: 15 }, () => rep());
    expect(byId(reps, "thirty").earned).toBe(false);
    expect(byId(reps, "thirty").progress).toBeCloseTo(0.5);
  });
});

/**
 * The shelf is a ladder (DECISIONS #153). Order carries the difficulty
 * claim because nothing on screen says "hard", so a reordering has to be
 * a decision someone makes here rather than a line that drifted.
 */
/* A badge's words are set as the rest of the app's are: a word quoted is in printed quotes (#496). */
describe("a badge's words", () => {
  it("quote in curly quotes, never straight ones", () => {
    for (const a of shelf([])) {
      for (const words of [a.name, a.requirement]) {
        expect(words, a.id).not.toMatch(/"/);
        expect(words, a.id).not.toMatch(/(^|\s)'|'(\s|$)/);
      }
    }
    expect(shelf([]).find((a) => a.id === "nolike")!.requirement).toBe("A recording without “like”");
  });
});

describe("the shelf", () => {
  it("runs easiest to hardest, ending on the north star", () => {
    expect(shelf([]).map((a) => a.id)).toEqual([
      "first",
      "minute",
      "nolike",
      "between",
      "under3",
      "clean",
      "silence",
      "seven",
      "zone",
      "held",
      "week",
      "eight",
      "thirty",
      "fortnight",
    ]);
  });

  it("gives every one a picture, and a way to it: a skill's next practice, or any recording", () => {
    for (const a of shelf([])) {
      expect(EARNED[a.id], a.id).toBeTruthy();
      expect([null, "fillers", "pause", "repairs", "pace", "range"]).toContain(a.skill);
    }
    expect(Object.keys(EARNED).sort()).toEqual(shelf([]).map((a) => a.id).sort());
  });

  it("never states its own difficulty", () => {
    for (const a of shelf([])) {
      expect(`${a.name} ${a.requirement}`).not.toMatch(
        /easy|hard|advanced|beginner|tier|level \d/i
      );
    }
  });
});

describe("the week-one firsts (#538)", () => {
  it("are earned from what a recording stored, and a row with no restart count claims no slips", () => {
    const ids = (reps: RepRow[]) => shelf(reps).filter((a) => a.earned).map((a) => a.id);
    const long = rep({ duration_s: 64, filler_count: 1, fillers: [{ word: "um", t: 2 }], pauses: [{ t: 9, len: 1.1, kind: "pre" }] });
    expect(ids([long])).toEqual(expect.arrayContaining(["minute", "nolike", "between"]));
    expect(ids([long])).not.toContain("under3");
    const counted = rep({
      filler_count: 1,
      fillers: [{ word: "like", t: 2 }],
      dimensions: { tier1: {} as never, anchors: { hedgeCount: 0, restartCount: 1 }, tier2: null },
    });
    expect(ids([counted])).toContain("under3");
    expect(ids([counted])).not.toContain("nolike");
  });
});

/** One a day from 1 August, each what `of` says of it. */
const made = (n: number, of: (i: number) => Partial<RepRow> = () => ({})): RepRow[] =>
  Array.from({ length: n }, (_, i) => rep({ id: `r${i}`, created_at: new Date(2026, 7, 1 + i, 9).toISOString(), ...of(i) }));
/** One that wins nearly everything, and one that wins nothing. */
const GOOD = { duration_s: 64, wpm: 146, filler_count: 1, fillers: [{ word: "um", t: 3 }], pauses: Array.from({ length: 9 }, (_, i) => ({ t: 4 + i * 6, len: 1.3, kind: "pre" as const })), dimensions: { tier1: {} as never, anchors: { hedgeCount: 0, restartCount: 0 }, tier2: null } };
const POOR = { duration_s: 48, wpm: 188, filler_count: 9, fillers: Array.from({ length: 9 }, (_, i) => ({ word: "like", t: i })), pauses: [], ethos_index: 520, dimensions: { tier1: {} as never, anchors: { hedgeCount: 0, restartCount: 4 }, tier2: null } };
const ids = (t: ReturnType<typeof tallyOf>) => achievements(t).filter((a) => a.earned).map((a) => a.id);

/*
 * You worked this out from the newest ninety recordings, so somebody who had made
 * ninety six had eight of the fourteen taken back, and read "Your longest is 48" of a
 * longest that was 64.
 */
describe("what is earned stays earned", () => {
  const all = made(96, (i) => (i < 5 ? GOOD : POOR));
  const newest = all.slice(-90);

  it("over all ninety six of them, as it was at five", () => {
    const at5 = ids(tallyOf(all.slice(0, 5)));
    expect(at5).toEqual(["first", "minute", "nolike", "between", "under3", "clean", "silence", "zone", "held"]);
    expect(ids(tallyOf(all))).toEqual(expect.arrayContaining(at5));
  });

  it("says how near they are of all of them too, never of the newest ninety", () => {
    const poorest = made(96, (i) => (i === 0 ? { ...POOR, duration_s: 57 } : POOR));
    expect(achievements(tallyOf(poorest)).find((a) => a.id === "minute")).toMatchObject({ earned: false, sofar: "Your longest is 57" });
  });

  it("knows that the newest ninety are not all of them, and that what the phone counted before makes them so", () => {
    expect(isWhole(newest, all, null)).toBe(false);
    expect(isWhole(all, all, null)).toBe(true);
    const was = tallyOf(all.slice(0, 40));
    expect(isWhole(newest, all, was)).toBe(true);
    /* nothing between what it had counted and what is to hand */
    expect(isWhole(newest, all, tallyOf(all.slice(0, 5)))).toBe(false);
    expect(isWhole(newest, all, tallyOf(all.slice(0, 6)))).toBe(true);
  });

  it("comes to the same whether it is gone through once or gone on with", () => {
    const whole = tallyOf(all)!;
    const was = tallyOf(all.slice(0, 40)) as Earned;
    expect(tallyOf(newest, { all, was })).toEqual(whole);
    /* and again, with nothing new: the fifth in the zone is not counted twice */
    expect(tallyOf(newest, { all, was: whole })).toEqual(whole);
  });

  it("reads them again when one was sent late, or one before is gone", () => {
    const was = tallyOf(all.slice(0, 40)) as Earned;
    const late = rep({ ...POOR, id: "late", created_at: new Date(2026, 7, 3, 21).toISOString() });
    const withLate = [...all, late].sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
    expect(isWhole(withLate.slice(-90), withLate, was)).toBe(false);
    const without = all.filter((r) => r.id !== "r2");
    expect(isWhole(without.slice(-90), without, was)).toBe(false);
  });

  it("keeps what was won on a recording that has been deleted: its day and its number, and no other's", () => {
    const was = tallyOf(all) as Earned;
    const left = all.filter((r) => Number(r.id.slice(1)) >= 5);
    const now = achievements(tallyOf(left, { was })).find((a) => a.id === "minute")!;
    expect(now).toMatchObject({ earned: true, won: { rep: "r0", at: all[0].created_at, n: 64 } });
    expect(ids(tallyOf(left))).not.toContain("minute");
  });

  it("needs no more of what came before the newest ninety than its numbers", () => {
    const few: RepNumbers[] = all.map(({ id, created_at, duration_s, wpm, filler_count, fillers, pauses, dimensions }) => ({ id, created_at, duration_s, wpm, filler_count, fillers, pauses, dimensions: { anchors: { restartCount: dimensions?.anchors.restartCount } }, scorable: true }));
    expect(tallyOf(few, { all })).toEqual(tallyOf(all));
    /* one that stored no count of restarts comes as null, and claims nothing */
    const none = [{ ...few[0], dimensions: { anchors: { restartCount: null } } }];
    expect(achievements(tallyOf(none)).find((a) => a.id === "under3")).toMatchObject({ earned: false, sofar: null });
  });

  it("goes on from what the phone had only where that and what is to hand are all of them", () => {
    const was = tallyOf(all.slice(0, 40)) as Earned;
    expect(goesOn(newest, all, was)).toBe(was);
    expect(goesOn(all, all, was)).toBeNull();
    expect(goesOn(newest, all, tallyOf(all.slice(0, 5)))).toBeNull();
    expect(goesOn(newest, all, null)).toBeNull();
  });
});

describe("the recording each was won on", () => {
  const on = (reps: RepRow[], id: string) => byId(reps, id).won;
  it("is the first that did it, with the number it did it on", () => {
    const reps = made(20, (i) => (i < 3 ? POOR : { ...GOOD, wpm: 140 + i, ethos_index: 600 + i * 15 }));
    expect(on(reps, "first")).toMatchObject({ rep: "r0", n: 48 });
    expect(on(reps, "minute")).toMatchObject({ rep: "r3", n: 64 });
    /* the fifth in the zone, and not the first */
    expect(on(reps, "zone")).toMatchObject({ rep: "r7", n: 147 });
    expect(on(reps, "seven")).toMatchObject({ rep: "r7", n: 705 });
    expect(on(reps, "eight")).toMatchObject({ rep: "r14", n: 810 });
    expect(on(reps, "week")).toMatchObject({ rep: "r6", n: 7 });
    expect(on(reps, "fortnight")).toMatchObject({ rep: "r13" });
    expect(on(reps, "thirty")).toBeNull();
    expect(on(made(31), "thirty")).toMatchObject({ rep: "r29" });
  });

  it("counts a run across a day off as the streak does, and says the day that made it seven", () => {
    const reps = made(9).filter((_, i) => i !== 3);
    expect(on(reps, "week")).toBeNull();
    const bridged = achievements(tallyOf(reps, { bridged: [new Date(2026, 7, 4)] })).find((a) => a.id === "week")!;
    expect(bridged.won).toMatchObject({ rep: "r7" });
  });

  it("is said in a line, in the words of what it took", () => {
    const now = new Date(2026, 11, 23);
    const said = (id: string, n: number, at = new Date(2026, 11, 14, 9).toISOString()) => earnedLine(id, { rep: "r", at, n }, now).replace(/(December 14|14 December)/, "DAY");
    expect(said("zone", 148.4)).toBe("Earned on DAY, your 5th, at 148 words a minute");
    expect(said("minute", 64.7)).toBe("Earned on DAY, with 64 seconds of talking");
    expect(said("nolike", 62)).toBe("Earned on DAY, with 62 seconds and not one “like”");
    expect(said("seven", 712)).toBe("Earned on DAY, with a score of 712");
    expect(said("clean", 1.94)).toBe("Earned on DAY, at 1.9 ums and likes a minute");
    /* its name says what they were, and nobody has been told what a slip is */
    expect(said("under3", 1)).toBe("Earned on DAY, with 1 in all");
    expect(said("under3", 0)).toBe("Earned on DAY, with none at all");
    expect(shelf([]).map((a) => `${a.name} ${a.requirement} ${a.rule}`).join(" ")).not.toMatch(/\bslips?\b|Ethos \d/);
    expect(said("clean", 0)).toBe("Earned on DAY, without one um");
    expect(earnedLine("first", { rep: "r", at: new Date(2025, 10, 3).toISOString(), n: 41 }, now)).toMatch(/2025.*with your first 41 seconds$/);
    for (const a of shelf([])) {
      const line = said(a.id, 7);
      expect(line, a.id).toMatch(/^Earned on DAY, \S/);
      expect(line, a.id).not.toMatch(/undefined|NaN|—|"|'/);
    }
  });
});
