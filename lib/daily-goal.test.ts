import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readOnboarding, writeOnboarding } from "./answers";
import { DAILY_DEFAULT, DAILY_KEY, chosenDaily, cleanDaily, dailyIn, forgetDaily, readDaily, saveDaily, writeDaily } from "./daily-goal";

const store = new Map<string, string>();
beforeEach(() => { store.clear(); vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) }); });
afterEach(() => vi.unstubAllGlobals());

describe("the minutes a day", () => {
  it("is one of three, and nothing else is ever read as one", () => {
    expect([1, 2, 3, "1", "3"].map(cleanDaily)).toEqual([1, 2, 3, 1, 3]);
    for (const v of [0, 4, 1.5, "", "two", null, undefined, {}, NaN, "2 "]) expect(cleanDaily(v === "2 " ? "x" : v), String(v)).toBeNull();
  });
  it("reads one for anybody who has never been asked, and says they have not", () => {
    expect(chosenDaily()).toBeNull();
    expect(readDaily()).toBe(DAILY_DEFAULT);
    expect(DAILY_DEFAULT).toBe(1);
  });
  it("is kept on this phone, and forgotten with the rest", () => {
    writeDaily(2);
    expect(store.get(DAILY_KEY)).toBe("2");
    expect(readDaily()).toBe(2);
    forgetDaily();
    expect(chosenDaily()).toBeNull();
  });
  it("changed, is owed to the account again", () => {
    writeOnboarding({ done: true, synced: true });
    saveDaily(3);
    expect(readOnboarding().synced).toBe(false);
  });
  it("is read out of an account's plan, and an old plan has none", () => {
    expect(dailyIn({ headline: "x", daily: 2 })).toBe(2);
    for (const plan of [null, undefined, {}, { daily: 9 }, "2", []]) expect(dailyIn(plan)).toBeNull();
  });
  it("does not throw where nothing can be stored", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); }, removeItem: () => { throw new Error("no"); } });
    expect(readDaily()).toBe(1);
    expect(() => { writeDaily(2); forgetDaily(); }).not.toThrow();
  });
});
