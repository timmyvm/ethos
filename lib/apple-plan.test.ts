import { describe, expect, it } from "vitest";
import { APPLE_STATUS, PREMIUM_BACKSTOP_MS, appleMayRenew, appleStatusAt } from "./apple-plan";

/*
 * The one rule for "Apple may still bill this App Store plan" (#811):
 * Settings, Plan and Help (lib/plan-view.ts `settledPlan`) and Privacy
 * and data's delete confirm (lib/account-settings.ts `appleStillBills`)
 * both read it, so the three never disagree about the same row.
 */
describe("an App Store plan Apple may still bill", () => {
  const now = new Date("2026-12-20T00:00:00Z");
  const hour = 3_600_000;
  const day = 24 * hour;
  const at = (ms: number) => new Date(now.getTime() + ms).toISOString();
  const row = (patch: Record<string, unknown> = {}) => ({
    expires_at: at(10 * day),
    grace_until: null,
    billing_retry: false,
    revoked_at: null,
    auto_renew: true,
    ...patch,
  });

  it("is one that renews while Apple runs it: active, in its grace period, or retrying a declined renewal", () => {
    expect(appleMayRenew(row(), now)).toBe(true);
    expect(appleMayRenew(row({ expires_at: at(-2 * day), billing_retry: true, grace_until: at(5 * day) }), now)).toBe(true);
    // Apple retries for up to 60 days, well past the backstop: still Apple's.
    const retry = row({ expires_at: at(-20 * day), billing_retry: true, grace_until: at(-4 * day) });
    expect(appleStatusAt(retry, now)).toBe(APPLE_STATUS.billingRetry);
    expect(appleMayRenew(retry, now)).toBe(true);
  });

  it("is one past its end with auto-renew on while its backstop runs, the renewal's notice on its way (#809)", () => {
    const lapsedRenews = row({ expires_at: at(-hour) });
    expect(appleStatusAt(lapsedRenews, now)).toBe(APPLE_STATUS.expired);
    expect(appleMayRenew(lapsedRenews, now)).toBe(true);
    expect(appleMayRenew(row({ expires_at: at(-PREMIUM_BACKSTOP_MS + 1) }), now)).toBe(true);
    expect(appleMayRenew(row({ expires_at: at(-PREMIUM_BACKSTOP_MS) }), now)).toBe(false);
    expect(appleMayRenew(row({ expires_at: at(-30 * day) }), now)).toBe(false);
  });

  it("is never one set not to renew, refunded, or with no end to read", () => {
    expect(appleMayRenew(row({ auto_renew: false }), now)).toBe(false);
    expect(appleMayRenew(row({ expires_at: at(-hour), auto_renew: false }), now)).toBe(false);
    expect(appleMayRenew(row({ revoked_at: at(-hour) }), now)).toBe(false);
    expect(appleMayRenew(row({ expires_at: at(-hour), revoked_at: at(-hour) }), now)).toBe(false);
    expect(appleMayRenew(row({ expires_at: null }), now)).toBe(false);
    expect(appleMayRenew(row({ expires_at: "not a date" }), now)).toBe(false);
  });
});
