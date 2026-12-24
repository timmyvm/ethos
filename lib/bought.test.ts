import { beforeEach, describe, expect, it, vi } from "vitest";

const forgotten = vi.hoisted(() => ({ n: 0 }));
vi.mock("./held", () => ({ forgetProfile: () => void forgotten.n++ }));

import { bought, buy, onBought, owe, taken, told } from "./bought";
import type { PlanOutcome, TrialFacts } from "./native-store";

/*
 * What is owed to somebody whose Premium sheet was put away in the middle of a
 * purchase. That the sheet comes back, at each moment it can be put away, is held
 * in a browser: scripts/check-app-money.mjs, "away".
 */

const FORTNIGHT = { unit: "day", count: 14 } as const;
const TRIAL: TrialFacts = { offer: "free_trial", expiresAt: "2027-01-06T10:00:00.000Z", purchasedAt: "2026-12-23T10:00:00.000Z", offerPeriod: "P2W", environment: "Production" };
const ON: PlanOutcome = { status: "on", trial: TRIAL };

/** Apple's sheet and our server, answered when the test says. */
function apple() {
  let answer!: (out: PlanOutcome) => void;
  const asked = vi.fn(() => new Promise<PlanOutcome>((r) => (answer = r)));
  return { asked, answer: async (out: PlanOutcome) => { answer(out); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); } };
}
/** A sheet that is up: it says what the purchase came to, and that is the end of it. */
const up: (() => void)[] = [];
function sheet() {
  const said: PlanOutcome[] = [];
  const read = () => { const out = bought()?.out; if (out) { told(); said.push(out); } };
  const away = onBought(read);
  up.push(away);
  read();
  return { said, away };
}

beforeEach(() => {
  for (const away of up.splice(0)) away();
  told();
  forgotten.n = 0;
  const disk = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v) });
});

describe("a purchase outlives the sheet it was made on", () => {
  it("is asked for once, however often it is pressed and on however many sheets", async () => {
    const a = apple();
    void buy(a.asked, FORTNIGHT);
    void buy(a.asked, FORTNIGHT);
    expect(bought()).toEqual({ out: null, length: FORTNIGHT });
    sheet().away();
    void buy(a.asked, null);
    expect(a.asked).toHaveBeenCalledTimes(1);
    await a.answer(ON);
    expect(bought()).toEqual({ out: ON, length: FORTNIGHT });
  });

  it("is said by the sheet that is up, once", async () => {
    const a = apple(), here = sheet();
    void buy(a.asked, FORTNIGHT);
    await a.answer(ON);
    expect(here.said).toEqual([ON]);
    expect(bought()).toBeNull();
    here.away();
    expect(sheet().said).toEqual([]);
  });

  it("put away while it is out, it is owed, and the next sheet up says it", async () => {
    for (const out of [ON, { status: "kept", error: null }, { status: "refused" }, { status: "other", account: null }, { status: "needsAccount" }, { status: "pending" }] as PlanOutcome[]) {
      const a = apple(), first = sheet();
      void buy(a.asked, FORTNIGHT);
      first.away();
      await a.answer(out);
      expect(first.said, out.status).toEqual([]);
      expect(bought(), out.status).toEqual({ out, length: FORTNIGHT });
      expect(taken(out), out.status).toBe(true);
      const next = sheet();
      expect(next.said, out.status).toEqual([out]);
      next.away();
    }
  });

  it("brings nothing back where Apple took nothing", () => {
    for (const out of [{ status: "cancelled" }, { status: "failed", message: "" }, { status: "unavailable" }, { status: "none" }, { status: "testOnly" }] as PlanOutcome[]) expect(taken(out), out.status).toBe(false);
  });

  it("the next page reads the plan again, whoever was there to hear", async () => {
    const a = apple();
    void buy(a.asked, null);
    await a.answer(ON);
    expect(forgotten.n).toBe(1);
  });

  it("never stays out for ever: an ask that breaks is one that failed", async () => {
    await buy(() => Promise.reject(new Error("no")), null);
    expect(bought()?.out?.status).toBe("failed");
  });
});

describe("a trial confirmed after the fact (lib/native-store.ts startStore)", () => {
  it("is owed, and once told of is not news when Apple hands it back at the next start", () => {
    owe(ON);
    const first = sheet();
    expect(first.said).toEqual([ON]);
    first.away();
    owe(ON);
    expect(bought()).toBeNull();
    const next: PlanOutcome = { status: "on", trial: { ...TRIAL, purchasedAt: "2027-02-01T10:00:00.000Z" } };
    owe(next);
    expect(bought()?.out).toEqual(next);
  });

  it("does not answer for a purchase that is still out", () => {
    const a = apple();
    void buy(a.asked, FORTNIGHT);
    owe(ON);
    expect(bought()?.out).toBeNull();
  });
});
