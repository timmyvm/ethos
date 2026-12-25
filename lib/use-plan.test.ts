import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppleRow, BillingRow, ProfileRow } from "./client-data";
import { ReadTimeout } from "./load";
import { planView } from "./plan-view";
import { rowTrialEnd } from "./trial";
import { asksIntroPeriod, listensForLatePeriod, planFailed, planNow, planProfile, priceDropAllowed, readBilling, stripeReturnIn } from "./use-plan";

/**
 * The plan as a page holds it: when it has failed, and which profile it
 * reads. The hook is a thin shell over these.
 */
const TODAY = new Date(2026, 9, 25, 9, 30);
const PROFILE: ProfileRow = { display_name: "Timothy", premium: true, premium_until: null, equipped_pose: null };
const LIVE: BillingRow = {
  status: "active",
  ladder_month: 3,
  price_cents: 1099,
  next_price_cents: 999,
  current_period_end: new Date(2026, 10, 24, 14).toISOString(),
  cancel_at_period_end: false,
};
const CANCELED: BillingRow = { ...LIVE, status: "canceled", next_price_cents: null };

describe("planFailed", () => {
  it("never hides a live plan behind a profile that failed: the row decides alone", () => {
    const view = planView(undefined, LIVE, TODAY);
    expect(view.kind).toBe("active");
    expect(planFailed(view, false, LIVE, "failed")).toBe(false);
  });

  it("fails while the plan cannot be decided", () => {
    // The billing read failed.
    expect(planFailed(planView(PROFILE, undefined, TODAY), true, undefined, PROFILE)).toBe(true);
    // No row, and the profile that would say code or free failed.
    expect(planFailed(planView(undefined, null, TODAY), false, null, "failed")).toBe(true);
    // An ended row needs the profile too.
    expect(planFailed(planView(undefined, CANCELED, TODAY), false, CANCELED, "failed")).toBe(true);
    // The profile failed while billing is still out: the error line, until a live row lands.
    expect(planFailed(planView(undefined, undefined, TODAY), false, undefined, "failed")).toBe(true);
  });

  it("is not failed while the reads are only loading, or over a row already on screen", () => {
    expect(planFailed(planView(undefined, undefined, TODAY), false, undefined, "loading")).toBe(false);
    // A quiet re-read that failed leaves the row it had.
    expect(planFailed(planView(PROFILE, LIVE, TODAY), true, LIVE, PROFILE)).toBe(false);
  });
});

describe("planProfile", () => {
  it("is unknown while the page's profile read is out or failed", () => {
    expect(planProfile("loading", undefined)).toBeUndefined();
    expect(planProfile("failed", true)).toBeUndefined();
  });

  it("takes the billing routes' word on Premium over an older profile read", () => {
    // Mount read a Stripe-sourced premium:true; resume then answered 409
    // with the plan ended and premium false. The slot is the free door,
    // never "Premium is on this account."
    const p = planProfile(PROFILE, false);
    expect(p).toMatchObject({ premium: false, display_name: "Timothy" });
    expect(planView(p, CANCELED, TODAY).kind).toBe("ended");
    expect(planView(planProfile(PROFILE, undefined), CANCELED, TODAY).kind).toBe("code");
    // No word from a route: the read as it was.
    expect(planProfile(PROFILE, undefined)).toBe(PROFILE);
    expect(planProfile(null, false)).toBeNull();
  });
});

describe("readBilling", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("puts the page-level ceiling on a billing read that never answers", async () => {
    vi.useFakeTimers();
    const hung = readBilling(() => new Promise<BillingRow | null>(() => {}), 8000);
    const caught = hung.catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(8000);
    expect(await caught).toBeInstanceOf(ReadTimeout);
  });

  it("hands back a read that answers", async () => {
    await expect(readBilling(async () => LIVE)).resolves.toBe(LIVE);
    await expect(readBilling(async () => null)).resolves.toBeNull();
  });
});

/* Inside the iPhone app (lib/app-money.ts, plan P1): no price drop and no
   return from Stripe, whatever the page or the address asks. */
describe("the app", () => {
  it("never opens the price drop there; on the web it follows the page", () => {
    expect(priceDropAllowed(true, true)).toBe(false);
    expect(priceDropAllowed(true, false)).toBe(false);
    expect(priceDropAllowed(false, true)).toBe(true);
    expect(priceDropAllowed(false, false)).toBe(false);
  });

  it("takes no return from Checkout or the portal there", () => {
    expect(stripeReturnIn(true, "checkout")).toBeNull();
    expect(stripeReturnIn(true, "portal")).toBeNull();
    expect(stripeReturnIn(false, "checkout")).toBe("checkout");
    expect(stripeReturnIn(false, "portal")).toBe("portal");
    expect(stripeReturnIn(false, null)).toBeNull();
  });
});

/* That it waits, and comes after, is held in a browser: scripts/check-app-money.mjs, "drop". */
describe("the month's price drop", () => {
  const read = (f: string) => readFileSync(f, "utf8");
  it("is held back by every other sheet on You and on Today, the two pages it can come up on, and a month held back is not used up", () => {
    /* You says when nothing of its own is up; the plan's place adds its own sheets, and a payment that is on its way */
    const you = read("app/you/page.tsx");
    expect(you).toMatch(/const clear = [^\n]*sheet === null && !avatar\.sheet;/);
    expect(you).toMatch(/useYourPlan\(\{[^}]*\bclear\b/);
    expect(read("components/you/PlanPlace.tsx")).toMatch(/usePriceDrop\(plan\.view, clear && up === null && from !== undefined && !paid\)/);
    expect(read("components/home/Today.tsx")).toMatch(/usePriceDrop\(plan\.view, [^)]*sheet === null[^)]*\)/);
    const hook = read("lib/use-plan.ts").slice(read("lib/use-plan.ts").indexOf("export function usePriceDrop("));
    expect(hook).toMatch(/const id = window\.setTimeout\(\(\) => \{\s*decided\.current = view\.month;\s*const seen = takeDrop\(view\);/);
    expect(hook).toMatch(/return \(\) => window\.clearTimeout\(id\);/);
    expect(hook).toMatch(/return \{ open: open && enabled, from, close \};/);
  });
});

/*
 * A free trial in Sandbox (TestFlight, App Review): Apple's row ends it 3
 * minutes after it starts, and the plan draws the customer's end once
 * StoreKit has said the offer's period (#779). Until it has, the plan is
 * held as not ready (the skeleton every surface draws before "today"),
 * never drawn to Apple's end first.
 */
describe("a Sandbox trial's first frame", () => {
  const START = new Date(2026, 11, 16, 9, 28);
  const NOW = new Date(2026, 11, 16, 9, 29);
  const SANDBOX: AppleRow = {
    original_transaction_id: "2000000999000001",
    product_id: "com.speakethos.app.premium.monthly",
    environment: "Sandbox",
    status: 1,
    expires_at: new Date(START.getTime() + 3 * 60_000).toISOString(),
    grace_until: null,
    auto_renew: true,
    billing_retry: false,
    revoked_at: null,
    updated_at: START.toISOString(),
    in_trial: true,
    trial_started_at: START.toISOString(),
    cancelled_in_trial_at: null,
  };
  const PRODUCTION: AppleRow = { ...SANDBOX, environment: "Production", expires_at: new Date(START.getTime() + 7 * 86_400_000).toISOString() };
  const WEEK = { unit: "week", count: 1 } as const;

  it("asks StoreKit only for a Sandbox trial row, and only in the app", () => {
    expect(asksIntroPeriod(SANDBOX, true)).toBe(true);
    // The web, a customer's Production row, no row: never.
    expect(asksIntroPeriod(SANDBOX, false)).toBe(false);
    expect(asksIntroPeriod(PRODUCTION, true)).toBe(false);
    expect(asksIntroPeriod(null, true)).toBe(false);
    expect(asksIntroPeriod(undefined, true)).toBe(false);
    expect(asksIntroPeriod("billed", true)).toBe(false);
  });

  it("holds the plan (unknown, no today) while the period is unread, instead of drawing Apple's 3-minute end", () => {
    // The view as it would be drawn before StoreKit answers: Apple's end.
    const early = planView(PROFILE, null, NOW, SANDBOX, null);
    expect(early.kind).toBe("apple");
    expect(early.apple?.until?.toISOString()).toBe(SANDBOX.expires_at);
    const held = planNow(early, NOW, true);
    expect(held.view.kind).toBe("unknown");
    expect(held.today).toBeNull();
  });

  it("draws the customer's end once the period is read, and Apple's own end once the read gave up", () => {
    const end = rowTrialEnd(SANDBOX, WEEK);
    expect(end).not.toBeNull();
    const read = planNow(planView(PROFILE, null, NOW, SANDBOX, end), NOW, false);
    expect(read.today).toBe(NOW);
    expect(read.view.apple).toMatchObject({ state: "renews", trial: true, sandbox: true });
    expect(read.view.apple?.until?.getTime()).toBe(end!.getTime());
    // No period after the timeout (or no offer): Apple's end stands, drawn.
    const gaveUp = planNow(planView(PROFILE, null, NOW, SANDBOX, null), NOW, false);
    expect(gaveUp.view.apple?.until?.toISOString()).toBe(SANDBOX.expires_at);
    expect(gaveUp.today).toBe(NOW);
  });

  it("keeps listening for StoreKit's period after the read gave up, so a late answer still lands on the page (no navigation)", () => {
    // Waiting (unread) and given up (read, none): both listen.
    expect(listensForLatePeriod(true, undefined)).toBe(true);
    expect(listensForLatePeriod(true, { period: null })).toBe(true);
    // Once the period is there, or for a plan that never asks, nothing listens.
    expect(listensForLatePeriod(true, { period: WEEK })).toBe(false);
    expect(listensForLatePeriod(false, undefined)).toBe(false);
    expect(listensForLatePeriod(false, { period: null })).toBe(false);
    // And the late period, once heard, draws the customer's end over Apple's.
    const late = rowTrialEnd(SANDBOX, WEEK);
    const after = planNow(planView(PROFILE, null, NOW, SANDBOX, late), NOW, false);
    expect(after.view.apple?.until?.getTime()).toBe(late!.getTime());
    expect(after.view.apple?.until?.toISOString()).not.toBe(SANDBOX.expires_at);
  });

  it("never holds a plan that is not the trial: a live Stripe plan, a free account, before today", () => {
    const stripe = planView(PROFILE, LIVE, NOW, SANDBOX, null);
    expect(planNow(stripe, NOW, true)).toEqual({ view: stripe, today: NOW });
    const free = planView({ ...PROFILE, premium: false }, null, NOW, null);
    expect(planNow(free, NOW, true)).toEqual({ view: free, today: NOW });
    const unknown = planView(PROFILE, undefined, NOW);
    expect(planNow(unknown, null, true)).toEqual({ view: unknown, today: null });
  });
});
