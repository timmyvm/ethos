import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  forgetScoredLeft,
  keepScoredLeft,
  leftFromReply,
  localDayKey,
  readScoredLeft,
  SCORED_LEFT_KEY,
  scoredUsedToday,
  usedFromCopy,
  usedFromRows,
  type JudgedReply,
} from "./scored-left";

/*
 * The reel's honest wins, build 5: the line under Record says today's
 * scored recordings are used only when this phone is sure, for this
 * account and this day, and never for Premium.
 */
class Memory {
  map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

const g = globalThis as { localStorage?: unknown };
let store: Memory;
beforeEach(() => {
  store = new Memory();
  g.localStorage = store;
});
afterEach(() => {
  delete g.localStorage;
});

const AT = new Date(2026, 10, 26, 18, 40);
const judged = (over: Partial<JudgedReply> = {}): JudgedReply => ({ ran: true, unlimited: false, remaining: 0, capped: false, counted: true, ...over });

describe("what a reply says is left", () => {
  it("keeps the third scored take's 0, and a capped take's 0", () => {
    expect(keepScoredLeft({ uid: "u1", at: AT, judged: judged() })).toEqual({ uid: "u1", day: "2026-11-26", left: 0 });
    expect(JSON.parse(store.getItem(SCORED_LEFT_KEY) ?? "null")).toEqual({ uid: "u1", day: "2026-11-26", left: 0 });
    store.removeItem(SCORED_LEFT_KEY);
    expect(keepScoredLeft({ uid: "u1", at: AT, judged: judged({ ran: false, capped: true, counted: false }) })?.left).toBe(0);
    expect(readScoredLeft()).toEqual({ uid: "u1", day: "2026-11-26", left: 0 });
  });

  it("keeps a count still left, so a new day's first take overwrites yesterday's 0", () => {
    keepScoredLeft({ uid: "u1", at: AT, judged: judged() });
    keepScoredLeft({ uid: "u1", at: new Date(2026, 10, 27, 8), judged: judged({ remaining: 2 }) });
    expect(readScoredLeft()).toEqual({ uid: "u1", day: "2026-11-27", left: 2 });
  });

  it("keeps nothing from a take too short to score, a coach that failed, or Premium", () => {
    // Too short: no read was asked for, and the 0 counts nothing.
    expect(keepScoredLeft({ uid: "u1", at: AT, judged: judged({ ran: false, capped: false, counted: false }) })).toBeNull();
    // The third take's coach failed: its read went back, one is still left.
    expect(keepScoredLeft({ uid: "u1", at: AT, judged: judged({ ran: false, remaining: 0, counted: false }) })).toBeNull();
    // Premium is never metered.
    expect(keepScoredLeft({ uid: "u1", at: AT, judged: judged({ unlimited: true, remaining: 0 }) })).toBeNull();
    expect(store.getItem(SCORED_LEFT_KEY)).toBeNull();
  });

  it("keeps nothing from a read the meter did not count: no session, a meter that could not be read, a reply from before", () => {
    expect(leftFromReply(judged({ counted: false }))).toBeNull();
    expect(leftFromReply(judged({ counted: undefined }))).toBeNull();
    expect(leftFromReply(null)).toBeNull();
    expect(leftFromReply(judged({ remaining: -1 }))).toBeNull();
    expect(keepScoredLeft({ uid: null, at: AT, judged: judged() })).toBeNull();
    expect(store.getItem(SCORED_LEFT_KEY)).toBeNull();
  });
});

describe("every count a reply says is kept (S1, the meter under Record)", () => {
  it.each([3, 2, 1, 0])("keeps %i left", (n) => {
    expect(keepScoredLeft({ uid: "u1", at: AT, judged: judged({ remaining: n }) })).toEqual({ uid: "u1", day: "2026-11-26", left: n });
    expect(readScoredLeft()?.left).toBe(n);
    expect(usedFromCopy(readScoredLeft(), { uid: "u1", now: AT })).toBe(3 - n);
  });
});

describe("today's scored recordings used", () => {
  const entry = { uid: "u1", day: localDayKey(AT), left: 2 };
  const row = (h: number, index: number | null, d = 26) => ({ created_at: new Date(2026, 10, d, h).toISOString(), ethos_index: index });

  it("reads the reply's copy for this account and this local day: the grant less what is left", () => {
    expect(usedFromCopy(entry, { uid: "u1", now: new Date(2026, 10, 26, 23, 59) })).toBe(1);
    expect(usedFromCopy({ ...entry, left: 0 }, { uid: "u1", now: AT })).toBe(3);
  });

  it("says nothing from a copy for another day or another account, or with no account", () => {
    expect(usedFromCopy(entry, { uid: "u1", now: new Date(2026, 10, 27, 0, 1) })).toBeNull();
    expect(usedFromCopy(entry, { uid: "u2", now: AT })).toBeNull();
    expect(usedFromCopy(entry, { uid: null, now: AT })).toBeNull();
    expect(usedFromCopy(null, { uid: "u1", now: AT })).toBeNull();
  });

  it("counts today's rows with an Ethos score on the device's calendar, never past the grant", () => {
    expect(usedFromRows([row(9, 665), row(10, null), row(23, 670, 25)], AT)).toBe(1);
    expect(usedFromRows([row(9, 665), row(10, 650), row(11, 640), row(12, 655)], AT)).toBe(3);
    expect(usedFromRows([], AT)).toBe(0);
  });

  it("prefers the reply over the rows, and the rows over nothing", () => {
    const rows = [row(9, 665)];
    expect(scoredUsedToday({ entry, uid: "u1", now: AT, rows })).toBe(1);
    expect(scoredUsedToday({ entry: { ...entry, left: 0 }, uid: "u1", now: AT, rows })).toBe(3);
    expect(scoredUsedToday({ entry: null, uid: "u1", now: AT, rows: [row(9, 665), row(10, 660)] })).toBe(2);
    expect(scoredUsedToday({ entry: { ...entry, day: "2026-11-25" }, uid: "u1", now: AT, rows: [] })).toBe(0);
    expect(scoredUsedToday({ entry: null, uid: "u1", now: AT, rows: null })).toBeNull();
  });

  it("reads nothing from a phone that throws, or a copy it cannot trust", () => {
    g.localStorage = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
      removeItem() {
        throw new Error("blocked");
      },
    };
    expect(readScoredLeft()).toBeNull();
    expect(() => forgetScoredLeft()).not.toThrow();
    // A write that throws still hands the screen what the reply said.
    expect(keepScoredLeft({ uid: "u1", at: AT, judged: judged() })).toEqual({ uid: "u1", day: localDayKey(AT), left: 0 });
    g.localStorage = store;
    store.setItem(SCORED_LEFT_KEY, "{not json");
    expect(readScoredLeft()).toBeNull();
    store.setItem(SCORED_LEFT_KEY, JSON.stringify({ uid: "u1", day: "26 Nov", left: 0 }));
    expect(readScoredLeft()).toBeNull();
    store.setItem(SCORED_LEFT_KEY, JSON.stringify({ uid: "u1", day: "2026-11-26", left: "0" }));
    expect(readScoredLeft()).toBeNull();
    delete g.localStorage;
    expect(readScoredLeft()).toBeNull();
  });

  it("forgets on sign-out", () => {
    keepScoredLeft({ uid: "u1", at: AT, judged: judged() });
    forgetScoredLeft();
    expect(readScoredLeft()).toBeNull();
  });
});
