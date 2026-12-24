import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * syncCoins against a ledger stand-in whose insert behaves like one
 * Postgres statement under row security: if the policy refuses any row,
 * the whole upsert fails and nothing is written.
 */
let ledger: { id: string; kind: string; amount: number; reason: string; earned_on: string | null; created_at: string }[] = [];
let refused = new Set<string>();
let ledgerFails = false;
const grantCalls: string[][] = [];

vi.mock("./client-data", () => ({
  fetchWholeLedger: async () => {
    if (ledgerFails) throw new Error("500");
    return [...ledger];
  },
  grantCoins: async (days: string[], reason = "streak_day") => {
    grantCalls.push([reason, ...days]);
    if (days.some((d) => refused.has(`${reason}:${d}`))) return 0;
    for (const d of days)
      ledger.push({ id: `${reason}-${d}`, kind: "earned", amount: 1, reason, earned_on: d, created_at: d });
    return days.length;
  },
}));

const { syncCoins } = await import("./coin-sync");

beforeEach(() => {
  ledgerFails = false;
  ledger = [];
  refused = new Set();
  grantCalls.length = 0;
});

describe("syncCoins and the days it owes", () => {
  const day = (d: number) => new Date(2026, 9, d, 12);

  it("pays each day they spoke once, however often it is asked", async () => {
    await syncCoins([day(20), day(20), day(21)]);
    await syncCoins([day(20), day(21)]);
    expect(ledger.filter((r) => r.reason === "streak_day").map((r) => r.earned_on)).toEqual(["2026-10-20", "2026-10-21"]);
  });

  it("pays nothing nobody was told about: only a day spoken, and a comeback", async () => {
    await syncCoins([20, 21, 22, 23, 24, 25, 26].map(day));
    expect(new Set(ledger.map((r) => r.reason))).toEqual(new Set(["streak_day"]));
  });
});

describe("syncCoins and a failed ledger read", () => {
  it("fails out loud instead of answering a zero balance", async () => {
    ledger = [{ id: "c1", kind: "earned", amount: 1, reason: "streak_day", earned_on: "2026-10-20", created_at: "x" }];
    ledgerFails = true;
    await expect(syncCoins([])).rejects.toBeTruthy();
    expect(grantCalls).toEqual([]);
  });
});
