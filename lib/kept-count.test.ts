import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { achievements, goesOn, tallyOf } from "./achievements";
import type { RepNumbers } from "./client-data";
import { clearPhone } from "./clear-phone";
import { COUNT_KEY, countAgain, countOf, forgetCount, keepBoss, keepCount, keptBoss, keptCount, type Count } from "./kept-count";

/*
 * What this phone has counted of somebody's recordings: for one account, in exactly its
 * shape, and gone when they sign out or delete their recordings.
 */
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  forgetCount();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
});
afterEach(() => vi.unstubAllGlobals());

const COUNT: Count = {
  to: "2026-12-20T08:00:00.000Z", of: 96, longest: 64, slips: 0, rate: 0.9, between: 9, held: 9, zone: 6,
  won: { minute: { rep: "r0", at: "2026-08-01T09:00:00.000Z", n: 64 } },
  ways: { fillers: { at: "2026-08-01T09:00:00.000Z", n: [9.3, 8.1, 0.9] } },
};
/** another open of the app: what this visit had in its hands is gone, and the phone's copy is not */
const opened = () => { const raw = store.get(COUNT_KEY); forgetCount(); if (raw) store.set(COUNT_KEY, raw); };

describe("what this phone has counted", () => {
  it("is there the next time the app is opened, for the same account and no other", () => {
    keepCount("me", COUNT);
    opened();
    expect(keptCount("me")).toEqual(COUNT);
    expect(keptCount("somebody-else")).toBeNull();
    expect(keptCount(null)).toBeNull();
  });

  it("holds the numbers it is read back for, and nothing that is worked out afresh", () => {
    keepCount("me", { ...COUNT, recordings: 96, run: 12, score: 700 } as Count);
    expect(JSON.parse(store.get(COUNT_KEY)!)).toEqual({ v: 1, uid: "me", ...COUNT });
  });

  it("is there for the rest of the visit on a phone that keeps nothing", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("full"); }, removeItem: () => { throw new Error("blocked"); } });
    keepCount("me", COUNT);
    expect(keptCount("me")).toEqual(COUNT);
    expect(keptCount("somebody-else")).toBeNull();
    expect(() => forgetCount()).not.toThrow();
    expect(keptCount("me")).toBeNull();
  });

  it("is nothing kept in any shape but its own, so the recordings are counted again", () => {
    expect(countOf(JSON.parse(JSON.stringify(COUNT)))).toEqual(COUNT);
    const won = (w: unknown) => ({ ...COUNT, won: { minute: w } });
    const ways = (w: unknown) => ({ ...COUNT, ways: { fillers: w } });
    for (const bad of [null, [], "x", { ...COUNT, to: "soon" }, { ...COUNT, zone: "6" }, { ...COUNT, longest: undefined }, { ...COUNT, won: null }, { ...COUNT, won: [] }, won({ rep: "r0", at: "soon", n: 64 }), won({ at: COUNT.to, n: 1 }), { ...COUNT, ways: undefined }, ways([1, 2]), ways({ at: COUNT.to, n: [1, "2"] }), ways({ at: COUNT.to, n: [1, null] })]) expect(countOf(bad), JSON.stringify(bad)).toBeNull();
    for (const raw of ["{not json", "[]", "7", JSON.stringify({ v: 0, uid: "me", ...COUNT })]) {
      store.set(COUNT_KEY, raw);
      expect(keptCount("me")).toBeNull();
    }
  });

  it("goes with whoever it is of, and with their recordings", () => {
    for (const way of ["signOut", "recordings", "replaced", "account"] as const) {
      keepCount("me", COUNT);
      clearPhone(way);
      expect(store.has(COUNT_KEY), way).toBe(false);
      expect(keptCount("me"), way).toBeNull();
    }
  });

  /* The poster in Games keeps a place for a score to beat only where there is one, so its key does not jump for anybody else. */
  it("knows whether there is a boss's score to beat, with its counts or without them, and never the score", () => {
    expect(keptBoss("me")).toBe(false);
    keepBoss("me", true);
    opened();
    expect([keptBoss("me"), keptBoss("somebody-else"), keptBoss(null)]).toEqual([true, false, false]);
    /* it is no count, so nothing is counted from it */
    expect(keptCount("me")).toBeNull();
    keepCount("me", COUNT);
    expect(JSON.parse(store.get(COUNT_KEY)!)).toEqual({ v: 1, uid: "me", ...COUNT, boss: true });
    opened();
    expect([keptBoss("me"), keptCount("me")]).toEqual([true, COUNT]);
    /* the one there was is deleted, and the next time they are read there is none */
    keepBoss("me", false);
    opened();
    expect([keptBoss("me"), keptCount("me")]).toEqual([false, COUNT]);
    expect(store.get(COUNT_KEY)).not.toContain("boss");
    /* nobody is signed in: nothing is written for them */
    forgetCount();
    keepBoss(null, true);
    expect(store.has(COUNT_KEY)).toBe(false);
    for (const way of ["signOut", "recordings", "replaced", "account"] as const) {
      keepBoss("me", true);
      clearPhone(way);
      expect([way, store.has(COUNT_KEY), keptBoss("me")]).toEqual([way, false, false]);
    }
  });

  /* The page that deletes one says its numbers go with it. What it won stays won. */
  it("has none of a recording's numbers once it is deleted, but for what it won", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co");
    store.set("sb-abc-auth-token", JSON.stringify({ user: { id: "me" } }));
    keepCount("me", COUNT);
    clearPhone("recording");
    vi.unstubAllEnvs();
    opened();
    expect(keptCount("me")).toEqual({ to: "1970-01-01T00:00:00.000Z", of: 0, longest: null, slips: null, rate: null, between: 0, held: 0, zone: 0, won: COUNT.won, ways: {} });
    forgetCount();
    countAgain("me");
    expect(keptCount("me"), "and nothing is made of nothing").toBeNull();
  });
  it("and is counted from the first of them again, not gone on with", () => {
    const rows = Array.from({ length: 95 }, (_, i): RepNumbers => ({ id: `r${i}`, created_at: new Date(Date.UTC(2026, 5, 1 + i)).toISOString(), duration_s: 40, transcript: "", wpm: 150, filler_count: 0, fillers: [], pauses: [], dimensions: null }));
    keepCount("me", { ...COUNT, won: { held: { rep: "gone", at: "2026-01-01T00:00:00.000Z", n: 9 } } });
    countAgain("me");
    const was = keptCount("me");
    expect(goesOn(rows.slice(-90), rows, was)).toBeNull();
    const held = achievements(tallyOf(rows, { was })).find((a) => a.id === "held")!;
    expect([held.earned, held.won?.n]).toEqual([true, 9]);
  });
});
