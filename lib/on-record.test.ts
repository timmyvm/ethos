import { describe, expect, it } from "vitest";
import { LESSONS } from "@/content/lessons";
import type { Said } from "./life";
import { onRecordNow, placeOf } from "./on-record";
import { PER_RECORD } from "./record";

const ORDER = LESSONS.flatMap((l) => l.practices.map((_, i) => `lesson:${l.id}:${i + 1}`));
const rows = (n: number): Said[] => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, created_at: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(), lesson_id: ORDER[i % 45], duration_s: 60, fillers: [{ word: "um", t: 5 }], pauses: [], scorable: true }));
const now = (n: number, over: Partial<{ spine: Said[]; reps: Said[] }> = {}) => { const all = rows(n); return onRecordNow({ spine: all, reps: all, mine: all[n - 1], ...over }); };

describe("what one recording did to the record", () => {
  it("is on it, last, with every one before it", () => {
    const on = now(12)!;
    expect(on.recordings).toBe(12);
    expect(on.grooves).toHaveLength(12);
    expect(on.rows.at(-1)?.id).toBe("r11");
    expect(on.golds).toEqual([]);
  });
  it("draws this one as the phone has it, whatever the read says of it", () => {
    const all = rows(5);
    const on = onRecordNow({ spine: all, reps: all, mine: { ...all[4], fillers: [{ word: "um", t: 9 }, { word: "um", t: 20 }] } })!;
    expect(on.grooves.at(-1)?.nicks).toHaveLength(2);
  });
  it("is nothing at all until all of it is to hand: a wrong record is never drawn", () => {
    expect(now(12, { spine: [] })).toBeNull();
    expect(now(12, { reps: rows(12).slice(4) })).toBeNull();
    /* the read that came back is from before this one landed */
    const old = rows(12);
    expect(onRecordNow({ spine: old.slice(0, 11), reps: old, mine: old[11] })).toBeNull();
  });
  it("knows the last of a lesson's three, and the ninth of a skill", () => {
    expect(now(2)).toMatchObject({ lesson: null, ring: null });
    expect(now(3)?.lesson?.id).toBe(LESSONS[0].id);
    const nine = LESSONS.filter((l) => l.trait === LESSONS[0].trait).length * 3;
    expect(nine).toBe(9);
    expect(now(9)?.ring).toBeTruthy();
    expect(now(10)).toMatchObject({ lesson: null, ring: null });
  });
  it("tells the very last of the forty five too, though they are counted from nought again", () => {
    const on = now(45)!;
    expect(on.ring).toBeTruthy();
    expect(on.lesson?.id).toBe(LESSONS.at(-1)?.id);
    expect(on.grooves).toHaveLength(PER_RECORD);
  });
  it("starts a new one on the forty sixth, with the gold one behind it", () => {
    const on = now(46)!;
    expect(on.grooves).toHaveLength(1);
    expect(on.golds).toHaveLength(1);
    expect(on.golds[0]).toHaveLength(PER_RECORD);
  });
  it("leaves out the ones too short to score", () => {
    const all = rows(6);
    all[2] = { ...all[2], scorable: false };
    expect(onRecordNow({ spine: all, reps: all, mine: all[5] })?.recordings).toBe(5);
  });
});

describe("where a stored one stands among all of theirs", () => {
  const spine = rows(50).map((r, i) => ({ ...r, ethos_index: 500 + ((i * 37) % 200) }));
  it("is counted from nought over the ones on a record, the oldest first, whatever order they came in", () => {
    expect(placeOf(spine, "r0")?.no).toBe(0);
    expect(placeOf([...spine].reverse(), "r46")?.no).toBe(46);
    const short = spine.map((r, i) => (i < 3 ? { ...r, scorable: false } : r));
    expect(placeOf(short, "r46")?.no).toBe(43);
    /* one too short to be on the record is on no record */
    expect(placeOf(short, "r1")).toBeNull();
  });
  it("is the best only when it is, and a best of one is only a number", () => {
    const top = spine.reduce((a, b) => (b.ethos_index > a.ethos_index ? b : a));
    expect(spine.filter((r) => placeOf(spine, r.id)?.best).map((r) => r.id)).toEqual([top.id]);
    expect(placeOf([spine[0]], "r0")?.best).toBe(false);
  });
  it("is not known where nobody has read them", () => {
    expect(placeOf(null, "r0")).toBeNull();
    const boss = (id: string, day: number, ethos_index: number) => ({ id, created_at: `2026-12-0${day}T08:00:00Z`, lesson_id: "boss:crispr", stars: 2, ethos_index });
    expect(["b1", "b2"].map((id) => placeOf([boss("b1", 1, 600), boss("b2", 8, 640)], id)?.beaten)).toEqual([false, true]);
    expect(placeOf(spine, "elsewhere")).toBeNull();
  });
});
