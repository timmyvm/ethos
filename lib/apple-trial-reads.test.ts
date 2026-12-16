import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb, type FakeDb } from "./billing-fakes";

/**
 * The browser's two App Store reads against a database with and without
 * migration 0043 (paywall v2 plan 5.3, the deploy order): the plan
 * surfaces' row (lib/client-data.ts `fetchApplePlan`) reads the trial
 * when the columns are there and goes again without them, once a page
 * load, when they are not; the delete warning (lib/account-settings.ts
 * `readAppleBilling`) never asks for them, so it warns either way. The
 * in-memory Supabase answers 42703 for a column the table lacks, as
 * Postgres does.
 */

const ME = "6f1c2b9e-0d4a-4c1e-9a77-3b2f5e8d1c40";
const DAY = 86_400_000;
/** The clock as it is: readAppleBilling reads its own. */
const NOW = new Date();

const h = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("./supabase-browser", () => ({ supabaseBrowser: () => h.client }));

import { readAppleBilling } from "./account-settings";
import { APPLE_TRIAL_COLUMNS } from "./apple-plan";
import { fetchApplePlan, profileOf, resetAppleColumnsForTests } from "./client-data";
import { planView, settledPlan } from "./plan-view";

let db: FakeDb;

function trialRow(over: Record<string, unknown> = {}) {
  return {
    original_transaction_id: "2000000001",
    user_id: ME,
    product_id: "com.speakethos.app.premium.monthly",
    environment: "Production",
    status: 1,
    expires_at: new Date(NOW.getTime() + 5 * DAY).toISOString(),
    grace_until: null,
    auto_renew: true,
    billing_retry: false,
    revoked_at: null,
    last_transaction_id: "2000000001",
    transaction_signed_at: new Date(NOW.getTime() - 2 * DAY).toISOString(),
    renewal_signed_at: null,
    updated_at: new Date(NOW.getTime() - 2 * DAY).toISOString(),
    in_trial: true,
    trial_started_at: new Date(NOW.getTime() - 2 * DAY).toISOString(),
    cancelled_in_trial_at: null,
    ...over,
  };
}

const reads = () => db.state.log.filter((l) => l.table === "apple_subscriptions" && l.op === "select").length;

beforeEach(() => {
  db = fakeDb([ME]);
  h.client = db.asClient();
  resetAppleColumnsForTests();
});

describe("the plan surfaces' App Store row", () => {
  it("reads whether a free trial runs, on a database with 0043", async () => {
    db.put("apple_subscriptions", trialRow());
    const row = await fetchApplePlan(NOW);
    expect(row).toMatchObject({ original_transaction_id: "2000000001", in_trial: true, cancelled_in_trial_at: null });
    expect(reads()).toBe(1);
  });

  it("on a database before 0043, reads the plan again without the trial, once a page load", async () => {
    db.state.missingColumns.apple_subscriptions = [...APPLE_TRIAL_COLUMNS];
    db.put("apple_subscriptions", trialRow());
    const row = await fetchApplePlan(NOW);
    // The plan, whole, with no trial: never unknown, never "billed".
    expect(row).toMatchObject({ original_transaction_id: "2000000001", status: 1, auto_renew: true });
    expect(row).not.toHaveProperty("in_trial");
    expect(reads()).toBe(2);
    await fetchApplePlan(NOW);
    expect(reads()).toBe(3);
  });

  it("still says unknown for a read that fails for any other reason", async () => {
    db.state.fail.push({ table: "apple_subscriptions", op: "select", error: { code: "08006", message: "down" } });
    expect(await fetchApplePlan(NOW)).toBeUndefined();
  });
});

describe("the delete warning's read", () => {
  it("warns that a renewing plan still bills, on a database before 0043 and after it", async () => {
    for (const missing of [false, true]) {
      db = fakeDb([ME]);
      h.client = db.asClient();
      if (missing) db.state.missingColumns.apple_subscriptions = [...APPLE_TRIAL_COLUMNS];
      db.put("apple_subscriptions", trialRow());
      expect(await readAppleBilling(), missing ? "before 0043" : "with 0043").toBe(true);
      expect(reads()).toBe(1);
    }
  });

  it("a trial cancelled in Apple's sheet bills no more", async () => {
    db.put("apple_subscriptions", trialRow({ auto_renew: false, cancelled_in_trial_at: NOW.toISOString() }));
    expect(await readAppleBilling()).toBe(false);
  });

  /*
   * The rows can't be read (#813). The plan surfaces then read "billed"
   * where the App Store wrote the account's Premium (fetchApplePlan), and
   * Settings, Plan and Help say Billed by Apple while that Premium is on.
   * The delete warning says the plan keeps billing there too, and only
   * there: Privacy and data passes no profile to its plan, so its own
   * plan view never reads "billed" as Apple's.
   */
  it("where the rows can't be read, warns exactly where Settings, Plan says Billed by Apple", async () => {
    const at = (ms: number) => new Date(NOW.getTime() + ms).toISOString();
    const profiles: [string, Record<string, unknown>][] = [
      ["the App Store's Premium, on", { premium: true, premium_until: at(2 * DAY), premium_source: "apple" }],
      ["the App Store's Premium, past its backstop", { premium: true, premium_until: at(-3_600_000), premium_source: "apple" }],
      ["the App Store's Premium, cleared", { premium: false, premium_until: null, premium_source: null }],
      ["a web plan's Premium", { premium: true, premium_until: at(20 * DAY), premium_source: "stripe" }],
      ["a code's Premium", { premium: true, premium_until: null, premium_source: null }],
    ];
    let warned = 0;
    for (const [name, profile] of profiles) {
      db = fakeDb([ME]);
      h.client = db.asClient();
      resetAppleColumnsForTests();
      db.put("profiles", { user_id: ME, display_name: "Tim", equipped_pose: null, ...profile });
      const down = { code: "08006", message: "down" };
      db.state.fail.push({ table: "apple_subscriptions", op: "select", error: down }, { table: "apple_subscriptions", op: "select", error: down });
      const apple = await fetchApplePlan(NOW);
      const row = profileOf({ display_name: "Tim", equipped_pose: null, premium: profile.premium, premium_until: profile.premium_until }, NOW);
      const plan = settledPlan(planView(row, null, NOW, apple), row, apple, NOW);
      const billedByApple = plan.kind === "apple" && plan.apple?.state === "on";
      expect(await readAppleBilling(), name).toBe(billedByApple);
      warned += billedByApple ? 1 : 0;
    }
    expect(warned).toBe(1);
  });
});
