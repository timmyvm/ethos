import { createHash, X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AppleRefused,
  appleVerifier,
  defaultAppleVerifier,
  handleNotification,
  isGuestUser,
  mergeAppleRow,
  ref,
  transactionFacts,
  verifyForAccount,
  writeAppleEntitlement,
  type AppleApi,
  type AppleDeps,
  type TransactionFacts,
} from "./apple-billing";
import {
  fakeApi,
  notification,
  renewal,
  signJws,
  testChain,
  transaction,
} from "./apple-fakes";
import {
  APPLE_APP_APPLE_ID,
  APPLE_PREMIUM_PRODUCT,
  APPLE_STATUS,
  appleEntitledUntil,
  appleEntitlement,
  appleStatusAt,
  currentAppleRow,
  maskEmail,
  type AppleSubscriptionRow,
} from "./apple-plan";
import { APPLE_ROOT_CA_G3, APPLE_ROOT_CA_G3_SHA256, appleRootCertificates } from "./apple-roots";
import { BillingError, createCheckout, writePaidPremium } from "./billing";
import { fakeDb, fakeStripe } from "./billing-fakes";
import { PREMIUM_PRODUCT_ID } from "./native-store";

/**
 * The App Store's server half (plan 3.2 S) against Apple's own verifier,
 * a local chain shaped like Apple's (lib/apple-fakes.ts) and the
 * in-memory Supabase of lib/billing-fakes.ts. No call leaves the process.
 */

const ME = "6f1c2b9e-0d4a-4c1e-9a77-3b2f5e8d1c40";
const OTHER = "0b7d4c1a-5e2f-4a3b-8c9d-1e2f3a4b5c6d";
const G1 = "a1a1a1a1-1111-4111-8111-111111111111";
const G2 = "b2b2b2b2-2222-4222-8222-222222222222";
const GONE = "c3c3c3c3-3333-4333-8333-333333333333";
/** A real account nobody listed for test purchases (lib/apple-sandbox.ts). */
const STRANGER = "d4d4d4d4-4444-4444-8444-444444444444";

const DAY = 86_400_000;
const BACKSTOP = 3 * DAY;
const T0 = Date.parse("2026-12-15T00:00:00Z");

const chain = testChain();
const verifier = appleVerifier([chain.root], false);

/** Apple's WWDR G6 intermediate, from the App Store Server Library's own test vectors (REAL_APPLE_INTERMEDIATE). */
const APPLE_WWDR_G6 =
  "MIIDFjCCApygAwIBAgIUIsGhRwp0c2nvU4YSycafPTjzbNcwCgYIKoZIzj0EAwMwZzEbMBkGA1UE" +
  "AwwSQXBwbGUgUm9vdCBDQSAtIEczMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZpY2F0aW9uIEF1dGhv" +
  "cml0eTETMBEGA1UECgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcNMjEwMzE3MjAzNzEwWhcN" +
  "MzYwMzE5MDAwMDAwWjB1MUQwQgYDVQQDDDtBcHBsZSBXb3JsZHdpZGUgRGV2ZWxvcGVyIFJlbGF0" +
  "aW9ucyBDZXJ0aWZpY2F0aW9uIEF1dGhvcml0eTELMAkGA1UECwwCRzYxEzARBgNVBAoMCkFwcGxl" +
  "IEluYy4xCzAJBgNVBAYTAlVTMHYwEAYHKoZIzj0CAQYFK4EEACIDYgAEbsQKC94PrlWmZXnXgtxz" +
  "dVJL8T0SGYngDRGpngn3N6PT8JMEb7FDi4bBmPhCnZ3/sq6PF/cGcKXWsL5vOteRhyJ45x3ASP7c" +
  "OB+aao90fcpxSv/EZFbniAbNgZGhIhpIo4H6MIH3MBIGA1UdEwEB/wQIMAYBAf8CAQAwHwYDVR0j" +
  "BBgwFoAUu7DeoVgziJqkipnevr3rr9rLJKswRgYIKwYBBQUHAQEEOjA4MDYGCCsGAQUFBzABhipo" +
  "dHRwOi8vb2NzcC5hcHBsZS5jb20vb2NzcDAzLWFwcGxlcm9vdGNhZzMwNwYDVR0fBDAwLjAsoCqg" +
  "KIYmaHR0cDovL2NybC5hcHBsZS5jb20vYXBwbGVyb290Y2FnMy5jcmwwHQYDVR0OBBYEFD8vlCNR" +
  "01DJmig97bB85c+lkGKZMA4GA1UdDwEB/wQEAwIBBjAQBgoqhkiG92NkBgIBBAIFADAKBggqhkjO" +
  "PQQDAwNoADBlAjBAXhSq5IyKogMCPtw490BaB677CaEGJXufQB/EqZGd6CSjiCtOnuMTbXVXmxxc" +
  "xfkCMQDTSPxarZXvNrkxU3TkUMI33yzvFVVRT4wxWJC994OsdcZ4+RGNsYDyR5gmdr0nDGg=";

function guestEmail(id: string) {
  return `guest-${id}@guest.speakethos.com`;
}

function world(opts: { api?: boolean } = {}) {
  const db = fakeDb([ME, OTHER, G1, G2, STRANGER]);
  const people: Record<string, Record<string, unknown>> = {
    [ME]: { email: "me@example.com", app_metadata: { provider: "email" } },
    [OTHER]: { email: "tim@gmail.com", app_metadata: { provider: "google" } },
    [STRANGER]: { email: "new@example.com", app_metadata: { provider: "apple" } },
    [G1]: { email: guestEmail(G1), app_metadata: { guest_login: true } },
    [G2]: { email: guestEmail(G2), app_metadata: { guest_login: true } },
  };
  (db.client.auth.admin as unknown as { getUserById: (id: string) => Promise<unknown> }).getUserById = async (
    id: string
  ) =>
    db.state.users.has(id)
      ? { data: { user: { id, ...people[id] } }, error: null }
      : { data: { user: null }, error: { message: "User not found", status: 404 } };
  const api = fakeApi();
  let now = new Date(T0);
  const deps: AppleDeps = {
    db: db.asClient(),
    now: () => now,
    verifier,
    api: () => (opts.api === false ? null : (api as AppleApi)),
  };
  return {
    db,
    api,
    deps,
    at(ms: number) {
      now = new Date(ms);
    },
    row(id = "2000000001"): AppleSubscriptionRow | undefined {
      return db.state.tables.apple_subscriptions?.find((r) => r.original_transaction_id === id) as
        | AppleSubscriptionRow
        | undefined;
    },
    profile(id: string) {
      return db.row("profiles", id) as
        | { premium: boolean; premium_source: string | null; premium_until: string | null }
        | undefined;
    },
  };
}
type World = ReturnType<typeof world>;

function purchase(token: string | null, t: Partial<Parameters<typeof transaction>[0]> = {}) {
  return signJws(chain, transaction({ signedDate: T0, appAccountToken: token, ...t }));
}

async function notify(w: World, payload: Record<string, unknown>) {
  return handleNotification(w.deps, signJws(chain, payload));
}

let info: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  info = vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  // The two real accounts below test with sandbox purchases, as the
  // review notes' second account and Timothy's own do; STRANGER is not
  // listed (lib/apple-sandbox.ts).
  vi.stubEnv("APPLE_SANDBOX_ACCOUNTS", "Me@Example.com, tim@gmail.com");
  vi.stubEnv("APPLE_SANDBOX_OPEN", "");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

function lines(evt: string): Record<string, unknown>[] {
  return info.mock.calls
    .map((c) => {
      try {
        return JSON.parse(String(c[0])) as Record<string, unknown>;
      } catch {
        return null;
      }
    })
    .filter((l): l is Record<string, unknown> => l?.evt === evt);
}

// ---------------------------------------------------------------------

describe("Apple's root", () => {
  it("is the certificate Apple serves, with the fingerprint Apple publishes", () => {
    const file = readFileSync(new URL("./apple-roots/AppleRootCA-G3.cer", import.meta.url));
    const der = Buffer.from(APPLE_ROOT_CA_G3, "base64");
    expect(der.equals(file)).toBe(true);
    expect(createHash("sha256").update(der).digest("hex")).toBe(APPLE_ROOT_CA_G3_SHA256);
    const root = new X509Certificate(der);
    expect(root.subject).toContain("CN=Apple Root CA - G3");
    expect(new Date(root.validTo).getUTCFullYear()).toBe(2039);
  });

  it("is what Apple's real WWDR G6 intermediate chains to", () => {
    const [root] = appleRootCertificates();
    const g6 = new X509Certificate(Buffer.from(APPLE_WWDR_G6, "base64"));
    expect(g6.verify(new X509Certificate(root).publicKey)).toBe(true);
  });

  it("builds a production verifier without throwing: the app's Apple ID is a constant (C16)", () => {
    expect(APPLE_APP_APPLE_ID).toBe(6846986914);
    expect(() => appleVerifier(appleRootCertificates(), true)).not.toThrow();
    expect(() => defaultAppleVerifier()).not.toThrow();
  });

  it("sells the product the app's store contract names", () => {
    expect(APPLE_PREMIUM_PRODUCT).toBe(PREMIUM_PRODUCT_ID);
  });
});

describe("checking what Apple signed", () => {
  it("reads a sandbox transaction through the production verifier first", async () => {
    const t = await verifier.transaction(purchase(ME));
    expect(t.environment).toBe("Sandbox");
    expect(t.appAccountToken).toBe(ME);
  });

  it("reads a production transaction", async () => {
    const t = await verifier.transaction(purchase(ME, { environment: "Production" }));
    expect(t.environment).toBe("Production");
  });

  it("refuses a chain that ends at any other root, even Apple's real one with our leaf", async () => {
    const stranger = testChain();
    const forged = signJws(stranger, transaction({ signedDate: T0 }));
    await expect(verifier.transaction(forged)).rejects.toThrow();
    await expect(appleVerifier(appleRootCertificates(), false).transaction(purchase(ME))).rejects.toThrow();
  });

  it("refuses another app's transaction", async () => {
    await expect(verifier.transaction(purchase(ME, { bundleId: "com.example.other" }))).rejects.toThrow();
  });

  it("reads a sandbox notification that carries no Apple ID, and refuses a production one with another app's", async () => {
    const sandbox = notification(chain, { type: "TEST", signedDate: T0, appAppleId: null });
    expect((await verifier.notification(signJws(chain, sandbox))).notificationType).toBe("TEST");
    const wrong = notification(chain, { type: "TEST", signedDate: T0, environment: "Production", appAppleId: 1234 });
    await expect(verifier.notification(signJws(chain, wrong))).rejects.toThrow();
  });

  it("takes only Premium: another product or a one-off purchase is not a plan", async () => {
    const other = await verifier.transaction(purchase(ME, { productId: "com.speakethos.app.coins" }));
    expect(transactionFacts(other)).toBeNull();
    const oneOff = await verifier.transaction(purchase(ME, { type: "Non-Consumable" }));
    expect(transactionFacts(oneOff)).toBeNull();
  });
});

// ---------------------------------------------------------------------

function facts(t: Partial<TransactionFacts> & { signedAt: number }): TransactionFacts {
  return {
    originalTransactionId: "2000000001",
    transactionId: "2000000001",
    productId: APPLE_PREMIUM_PRODUCT,
    environment: "Sandbox",
    appAccountToken: ME,
    purchasedAt: t.signedAt,
    bought: true,
    expiresAt: t.signedAt + 30 * DAY,
    revokedAt: null,
    ...t,
  };
}

describe("a row's status (Apple's five)", () => {
  const base = { expires_at: null, grace_until: null, billing_retry: false, revoked_at: null };
  const now = new Date(T0);
  const iso = (ms: number) => new Date(ms).toISOString();

  it("1 active until the period ends, then 2 expired", () => {
    const row = { ...base, expires_at: iso(T0 + DAY) };
    expect(appleStatusAt(row, now)).toBe(APPLE_STATUS.active);
    expect(appleEntitledUntil(row, now)?.getTime()).toBe(T0 + DAY);
    expect(appleStatusAt(row, new Date(T0 + 2 * DAY))).toBe(APPLE_STATUS.expired);
    expect(appleEntitledUntil(row, new Date(T0 + 2 * DAY))).toBeNull();
  });

  it("4 in the grace period, Premium to its end; 3 once it is over or with none", () => {
    const grace = { ...base, expires_at: iso(T0 - DAY), billing_retry: true, grace_until: iso(T0 + 15 * DAY) };
    expect(appleStatusAt(grace, now)).toBe(APPLE_STATUS.gracePeriod);
    expect(appleEntitledUntil(grace, now)?.getTime()).toBe(T0 + 15 * DAY);
    expect(appleStatusAt(grace, new Date(T0 + 16 * DAY))).toBe(APPLE_STATUS.billingRetry);
    expect(appleEntitledUntil(grace, new Date(T0 + 16 * DAY))).toBeNull();
    const noGrace = { ...base, expires_at: iso(T0 - DAY), billing_retry: true };
    expect(appleStatusAt(noGrace, now)).toBe(APPLE_STATUS.billingRetry);
    expect(appleEntitledUntil(noGrace, now)).toBeNull();
  });

  it("5 revoked ends Premium at once, inside a paid period", () => {
    const row = { ...base, expires_at: iso(T0 + 20 * DAY), revoked_at: iso(T0 - 1000) };
    expect(appleStatusAt(row, now)).toBe(APPLE_STATUS.revoked);
    expect(appleEntitledUntil(row, now)).toBeNull();
  });

  it("the newest running row decides, beside an ended one", () => {
    const ended = { ...base, expires_at: iso(T0 - 40 * DAY), updated_at: iso(T0 - 40 * DAY) };
    const live = { ...base, expires_at: iso(T0 + 10 * DAY), updated_at: iso(T0 - DAY) };
    expect(appleEntitlement([ended, live], now)?.getTime()).toBe(T0 + 10 * DAY);
    expect(currentAppleRow([ended, live], now)).toBe(live);
    expect(currentAppleRow([ended], now)).toBe(ended);
  });

  it("masks another account's address to its first letter and its domain", () => {
    expect(maskEmail("tim@gmail.com")).toBe("t•••@gmail.com");
    expect(maskEmail("x7@privaterelay.appleid.com")).toBe("x•••@privaterelay.appleid.com");
    expect(maskEmail("")).toBeNull();
    expect(maskEmail("nobody")).toBeNull();
  });
});

describe("merging facts by when Apple signed them", () => {
  const now = new Date(T0);

  it("the same facts twice make the same row", () => {
    const one = mergeAppleRow(null, ME, [facts({ signedAt: T0 })], [], now);
    const two = mergeAppleRow(one, ME, [facts({ signedAt: T0 })], [], now);
    expect(two).toEqual(one);
  });

  it("an older period's transaction after a newer one leaves the newer", () => {
    const renewed = facts({ transactionId: "2000000002", signedAt: T0 + 30 * DAY, expiresAt: T0 + 60 * DAY });
    const row = mergeAppleRow(null, ME, [renewed], [], now);
    const after = mergeAppleRow(row, ME, [facts({ signedAt: T0 })], [], now);
    expect(after.expires_at).toBe(new Date(T0 + 60 * DAY).toISOString());
    expect(after.last_transaction_id).toBe("2000000002");
  });

  it("a refund of last month, signed later, leaves this month's period running", () => {
    const renewed = facts({ transactionId: "2000000002", signedAt: T0 + 30 * DAY, expiresAt: T0 + 60 * DAY });
    const row = mergeAppleRow(null, ME, [renewed], [], now);
    const refundOld = facts({ signedAt: T0 + 31 * DAY, expiresAt: T0 + 30 * DAY, revokedAt: T0 + 31 * DAY });
    expect(mergeAppleRow(row, ME, [refundOld], [], now).revoked_at).toBeNull();
  });

  it("a refund of this period revokes it, and a reversal brings it back", () => {
    const row = mergeAppleRow(null, ME, [facts({ signedAt: T0 })], [], now);
    const same = { expiresAt: T0 + 30 * DAY };
    const refunded = mergeAppleRow(row, ME, [facts({ ...same, signedAt: T0 + 1000, revokedAt: T0 + 1000 })], [], now);
    expect(refunded.status).toBe(APPLE_STATUS.revoked);
    const back = mergeAppleRow(refunded, ME, [facts({ ...same, signedAt: T0 + 2000 })], [], now);
    expect(back.status).toBe(APPLE_STATUS.active);
  });

  it("older renewal info never replaces newer", () => {
    const off = { originalTransactionId: "2000000001", signedAt: T0 + 5000, autoRenew: false, billingRetry: false, graceUntil: null };
    const on = { ...off, signedAt: T0, autoRenew: true };
    const row = mergeAppleRow(null, ME, [facts({ signedAt: T0 })], [off], now);
    expect(mergeAppleRow(row, ME, [facts({ signedAt: T0 })], [on], now).auto_renew).toBe(false);
  });
});

// ---------------------------------------------------------------------

describe("the writer: one Premium, three sources", () => {
  async function seedRow(w: World, userId: string, t: Partial<TransactionFacts> & { signedAt: number }) {
    const row = mergeAppleRow(null, userId, [facts({ ...t, appAccountToken: userId })], [], new Date(T0));
    w.db.put("apple_subscriptions", row as unknown as Record<string, unknown>);
    return row;
  }

  it("a running App Store plan writes Premium as 'apple', to its period's end plus the backstop", async () => {
    const w = world();
    await seedRow(w, ME, { signedAt: T0 });
    expect(await writeAppleEntitlement(w.deps.db, ME, new Date(T0))).toBe(true);
    expect(w.profile(ME)).toMatchObject({
      premium: true,
      premium_source: "apple",
      premium_until: new Date(T0 + 30 * DAY + BACKSTOP).toISOString(),
    });
  });

  it("never touches a code's Premium", async () => {
    const w = world();
    w.db.put("profiles", { user_id: ME, premium: true, premium_source: "code", premium_until: null });
    await seedRow(w, ME, { signedAt: T0 - 40 * DAY, expiresAt: T0 - 10 * DAY });
    expect(await writeAppleEntitlement(w.deps.db, ME, new Date(T0))).toBe(true);
    expect(w.profile(ME)).toMatchObject({ premium: true, premium_source: "code", premium_until: null });
    await seedRow(w, ME, { originalTransactionId: "2000000005", signedAt: T0 });
    await writeAppleEntitlement(w.deps.db, ME, new Date(T0));
    expect(w.profile(ME)).toMatchObject({ premium_source: "code", premium_until: null });
  });

  it("stands back while a live Stripe plan runs longer, and never ends it", async () => {
    const w = world();
    const stripeUntil = new Date(T0 + 40 * DAY + BACKSTOP).toISOString();
    w.db.put("profiles", { user_id: ME, premium: true, premium_source: "stripe", premium_until: stripeUntil });
    await seedRow(w, ME, { signedAt: T0 });
    await writeAppleEntitlement(w.deps.db, ME, new Date(T0));
    expect(w.profile(ME)).toMatchObject({ premium_source: "stripe", premium_until: stripeUntil });
    // The App Store plan ends: Stripe's Premium is not Apple's to clear.
    await writeAppleEntitlement(w.deps.db, ME, new Date(T0 + 35 * DAY));
    expect(w.profile(ME)).toMatchObject({ premium: true, premium_source: "stripe", premium_until: stripeUntil });
  });

  it("hands Premium to a Stripe plan still running when the App Store's ends", async () => {
    const w = world();
    w.db.put("billing", {
      user_id: ME,
      stripe_customer_id: "cus_1",
      status: "active",
      current_period_end: new Date(T0 + 50 * DAY).toISOString(),
    });
    await seedRow(w, ME, { signedAt: T0 });
    await writeAppleEntitlement(w.deps.db, ME, new Date(T0));
    expect(w.profile(ME)?.premium_source).toBe("apple");
    expect(await writeAppleEntitlement(w.deps.db, ME, new Date(T0 + 34 * DAY))).toBe(true);
    expect(w.profile(ME)).toMatchObject({
      premium: true,
      premium_source: "stripe",
      premium_until: new Date(T0 + 50 * DAY + BACKSTOP).toISOString(),
    });
  });

  it("hands Premium to an App Store plan still running when Stripe's ends", async () => {
    const w = world();
    w.db.put("profiles", {
      user_id: ME,
      premium: true,
      premium_source: "stripe",
      premium_until: new Date(T0 + 40 * DAY).toISOString(),
    });
    await seedRow(w, ME, { signedAt: T0 });
    expect(await writePaidPremium(w.deps.db, ME, "stripe", false, null, new Date(T0 + DAY))).toBe(true);
    expect(w.profile(ME)).toMatchObject({
      premium: true,
      premium_source: "apple",
      premium_until: new Date(T0 + 30 * DAY + BACKSTOP).toISOString(),
    });
  });

  it("clears only its own Premium when nothing else runs", async () => {
    const w = world();
    await seedRow(w, ME, { signedAt: T0 });
    await writeAppleEntitlement(w.deps.db, ME, new Date(T0));
    expect(await writeAppleEntitlement(w.deps.db, ME, new Date(T0 + 31 * DAY))).toBe(false);
    expect(w.profile(ME)).toMatchObject({ premium: false, premium_source: null, premium_until: null });
  });

  it("an ended plan beside a new one under another Apple Account gives Premium", async () => {
    const w = world();
    await seedRow(w, ME, { originalTransactionId: "1000000777", transactionId: "1000000777", signedAt: T0 - 60 * DAY, expiresAt: T0 - 30 * DAY });
    await seedRow(w, ME, { originalTransactionId: "2000000888", transactionId: "2000000888", signedAt: T0 });
    expect(await writeAppleEntitlement(w.deps.db, ME, new Date(T0))).toBe(true);
    expect(w.profile(ME)?.premium_until).toBe(new Date(T0 + 30 * DAY + BACKSTOP).toISOString());
  });
});

describe("Stripe's checkout beside the App Store", () => {
  function checkoutWorld() {
    const stripe = fakeStripe();
    const db = fakeDb([ME]);
    db.state.accounts.set(ME, { email: "me@example.com" });
    return { stripe, db, deps: { stripe: stripe.asStripe(), db: db.asClient(), now: () => new Date(T0) } };
  }
  const opts = { userId: ME, email: null, site: "https://speakethos.com", returnTo: "/you" };

  it("refuses the iPhone app's request with a 403, before Stripe is asked anything", async () => {
    const c = checkoutWorld();
    const err = await createCheckout({ ...c.deps, userAgent: "Mozilla/5.0 (iPhone) EthosApp/1.0" }, opts).catch((e) => e);
    expect(err).toBeInstanceOf(BillingError);
    expect((err as BillingError).status).toBe(403);
    expect(c.stripe.sim.callsTo("checkout.sessions.create")).toEqual([]);
    expect(c.stripe.sim.callsTo("customers.create")).toEqual([]);
  });

  it("answers { manage: 'apple' } while an App Store plan runs, and makes no second plan", async () => {
    const c = checkoutWorld();
    c.db.put("apple_subscriptions", mergeAppleRow(null, ME, [facts({ signedAt: T0 })], [], new Date(T0)) as unknown as Record<string, unknown>);
    expect(await createCheckout(c.deps, opts)).toEqual({ manage: "apple" });
    expect(c.stripe.sim.callsTo("customers.create")).toEqual([]);
  });

  it("opens Checkout on the web once the App Store plan has ended", async () => {
    const c = checkoutWorld();
    c.db.put(
      "apple_subscriptions",
      mergeAppleRow(null, ME, [facts({ signedAt: T0 - 60 * DAY })], [], new Date(T0)) as unknown as Record<string, unknown>
    );
    const out = await createCheckout(c.deps, opts);
    expect(out).toHaveProperty("url");
  });
});

// ---------------------------------------------------------------------

describe("verify: binding a purchase to the account", () => {
  it("binds a purchase made for the caller, and asks Apple for nothing more", async () => {
    const w = world();
    const out = await verifyForAccount(w.deps, ME, [purchase(ME)]);
    expect(out).toMatchObject({ kind: "ok", premium: true, plan: { status: 1, autoRenew: true, environment: "Sandbox" } });
    expect(w.row()?.user_id).toBe(ME);
    expect(w.api.calls.map((c) => c.op)).toEqual(["latest"]);
  });

  it("binds a purchase that names no account (an offer code) and writes the account onto it at Apple", async () => {
    const w = world();
    await verifyForAccount(w.deps, ME, [purchase(null)]);
    expect(w.row()?.user_id).toBe(ME);
    expect(w.api.calls).toContainEqual({ op: "setAppAccountToken", args: ["2000000001", ME] });
  });

  it("rebinds a purchase whose account is gone (a wiped guest, a deleted account)", async () => {
    const w = world();
    const out = await verifyForAccount(w.deps, ME, [purchase(GONE)]);
    expect(out.kind).toBe("ok");
    expect(w.row()?.user_id).toBe(ME);
    expect(w.api.calls).toContainEqual({ op: "setAppAccountToken", args: ["2000000001", ME] });
  });

  it("moves a plan from one guest account to another: iPhone buys, iPad restores (C15)", async () => {
    const w = world();
    await verifyForAccount(w.deps, G1, [purchase(G1)]);
    expect(w.profile(G1)?.premium).toBe(true);

    const out = await verifyForAccount(w.deps, G2, [purchase(G1)]);
    expect(out).toMatchObject({ kind: "ok", premium: true });
    expect(w.row()?.user_id).toBe(G2);
    expect(w.profile(G2)).toMatchObject({ premium: true, premium_source: "apple" });
    expect(w.profile(G1)).toMatchObject({ premium: false, premium_source: null });
    expect(w.api.calls).toContainEqual({ op: "setAppAccountToken", args: ["2000000001", G2] });
    expect(lines("apple.verify").at(-1)).toMatchObject({ moved: 1, token: "set" });
  });

  it("moves a guest account's plan to a real account that restores it", async () => {
    const w = world();
    await verifyForAccount(w.deps, G1, [purchase(G1)]);
    expect((await verifyForAccount(w.deps, ME, [purchase(G1)])).kind).toBe("ok");
    expect(w.row()?.user_id).toBe(ME);
    expect(w.profile(G1)?.premium).toBe(false);
  });

  it("refuses a plan that belongs to another real account, names it masked, and moves nothing", async () => {
    const w = world();
    await verifyForAccount(w.deps, OTHER, [purchase(OTHER)]);
    const out = await verifyForAccount(w.deps, G2, [purchase(OTHER)]);
    expect(out).toEqual({ kind: "other_account", account: "t•••@gmail.com" });
    expect(w.row()?.user_id).toBe(OTHER);
    expect(w.profile(OTHER)?.premium).toBe(true);
    expect(w.profile(G2)).toBeUndefined();
    expect(w.api.calls.filter((c) => c.op === "setAppAccountToken")).toEqual([]);
  });

  it("goes by the row's account over the token once a plan has moved", async () => {
    const w = world();
    await verifyForAccount(w.deps, G1, [purchase(G1)]);
    await verifyForAccount(w.deps, ME, [purchase(G1)]);
    // Apple's token still says G1 (say Set App Account Token failed); the row says ME.
    const out = await verifyForAccount(w.deps, OTHER, [purchase(G1)]);
    expect(out).toEqual({ kind: "other_account", account: "m•••@example.com" });
  });

  it("works without the In-App Purchase key, and says it skipped writing the token", async () => {
    const w = world({ api: false });
    const out = await verifyForAccount(w.deps, ME, [purchase(null)]);
    expect(out).toMatchObject({ kind: "ok", premium: true });
    expect(lines("apple.verify").at(-1)).toMatchObject({ bound: 1, token: "skipped" });
  });

  it("carries on when Set App Account Token fails", async () => {
    const w = world();
    w.api.failSetToken = true;
    expect((await verifyForAccount(w.deps, ME, [purchase(null)])).kind).toBe("ok");
    expect(lines("apple.verify").at(-1)).toMatchObject({ token: "failed" });
  });

  it("takes Apple's current truth when the key lets it ask: auto-renew turned off since the purchase", async () => {
    const w = world();
    w.api.answer.set("2000000001", {
      transaction: null,
      renewal: signJws(chain, renewal({ signedDate: T0 + 5000, autoRenew: false })),
    });
    const out = await verifyForAccount(w.deps, ME, [purchase(ME)]);
    expect(out).toMatchObject({ kind: "ok", plan: { autoRenew: false } });
  });

  it("refuses what does not verify, and answers the account's plan for a product that is not Premium", async () => {
    const w = world();
    const forged = signJws(testChain(), transaction({ signedDate: T0, appAccountToken: ME }));
    expect(await verifyForAccount(w.deps, ME, [forged])).toEqual({ kind: "refused" });
    const coins = purchase(ME, { productId: "com.speakethos.app.coins" });
    expect(await verifyForAccount(w.deps, ME, [coins])).toEqual({ kind: "ok", premium: false, plan: null });
  });

  it("logs one line per verify with nothing personal in it", async () => {
    const w = world();
    await verifyForAccount(w.deps, ME, [purchase(ME)]);
    const [line] = lines("apple.verify");
    expect(line).toMatchObject({ n: 1, bound: 1, env: "Sandbox", outcome: "ok", premium: true, refs: [ref("2000000001")] });
    const text = JSON.stringify(info.mock.calls);
    expect(text).not.toContain(ME);
    expect(text).not.toContain("me@example.com");
    expect(text).not.toContain("2000000001");
  });
});

// ---------------------------------------------------------------------

describe("a new purchase after a plan ended (review fix F1)", () => {
  /** The same Apple Account subscribes again: Apple keeps the original transaction id; the token is the new account. */
  const again = (token: string, at: number, t: Partial<Parameters<typeof transaction>[0]> = {}) =>
    purchase(token, { transactionId: "2000000003", signedDate: at, purchaseDate: at, ...t });

  it("binds to the account that bought it once the other real account's plan has ended", async () => {
    const w = world();
    await verifyForAccount(w.deps, OTHER, [purchase(OTHER)]);
    w.at(T0 + 40 * DAY);
    const out = await verifyForAccount(w.deps, ME, [again(ME, T0 + 40 * DAY)]);
    expect(out).toMatchObject({ kind: "ok", premium: true, plan: { status: 1 } });
    expect(w.row()).toMatchObject({ user_id: ME, last_transaction_id: "2000000003" });
    expect(w.profile(ME)).toMatchObject({ premium: true, premium_source: "apple" });
    expect(w.profile(OTHER)?.premium).toBe(false);
    // The token already names the buyer: nothing to write at Apple.
    expect(w.api.calls.filter((c) => c.op === "setAppAccountToken")).toEqual([]);
    expect(lines("apple.verify").at(-1)).toMatchObject({ moved: 1, outcome: "ok" });
  });

  it("then answers the old account's Restore with the new one, masked", async () => {
    const w = world();
    await verifyForAccount(w.deps, OTHER, [purchase(OTHER)]);
    w.at(T0 + 40 * DAY);
    await verifyForAccount(w.deps, ME, [again(ME, T0 + 40 * DAY)]);
    expect(await verifyForAccount(w.deps, OTHER, [again(ME, T0 + 40 * DAY)])).toEqual({
      kind: "other_account",
      account: "m•••@example.com",
    });
  });

  it("binds there when Apple's notification arrives before the app's verify", async () => {
    const w = world();
    await verifyForAccount(w.deps, OTHER, [purchase(OTHER)]);
    w.at(T0 + 40 * DAY);
    const n = notification(chain, {
      type: "SUBSCRIBED",
      subtype: "RESUBSCRIBE",
      signedDate: T0 + 40 * DAY,
      transaction: transaction({ signedDate: T0 + 40 * DAY, purchaseDate: T0 + 40 * DAY, transactionId: "2000000003", appAccountToken: ME }),
    });
    expect(await notify(w, n)).toBe("synced");
    expect(w.row()?.user_id).toBe(ME);
    expect(w.profile(ME)?.premium).toBe(true);
    expect(w.profile(OTHER)?.premium).toBe(false);
    expect((await verifyForAccount(w.deps, ME, [again(ME, T0 + 40 * DAY)])).kind).toBe("ok");
  });

  it("never takes a plan that is still running", async () => {
    const w = world();
    await verifyForAccount(w.deps, OTHER, [purchase(OTHER)]);
    w.at(T0 + 10 * DAY);
    const out = await verifyForAccount(w.deps, ME, [again(ME, T0 + 10 * DAY)]);
    expect(out).toEqual({ kind: "other_account", account: "t•••@gmail.com" });
    expect(w.row()?.user_id).toBe(OTHER);
  });

  it("never moves a plan on a renewal, whatever its token says", async () => {
    const w = world();
    await verifyForAccount(w.deps, OTHER, [purchase(OTHER)]);
    w.at(T0 + 40 * DAY);
    const renewal = again(ME, T0 + 40 * DAY, { transactionReason: "RENEWAL" });
    expect((await verifyForAccount(w.deps, ME, [renewal])).kind).toBe("other_account");
    expect(w.row()?.user_id).toBe(OTHER);
  });

  it("never lets an old purchase take back a plan that moved on and still runs", async () => {
    const w = world();
    await verifyForAccount(w.deps, G1, [purchase(G1)]);
    await verifyForAccount(w.deps, ME, [purchase(G1)]);
    w.at(T0 + 31 * DAY);
    const renewed = purchase(G1, { transactionId: "2000000002", signedDate: T0 + 30 * DAY, purchaseDate: T0 + 30 * DAY, transactionReason: "RENEWAL" });
    await verifyForAccount(w.deps, ME, [renewed]);
    // G1's phone still holds the first purchase, made for G1.
    expect((await verifyForAccount(w.deps, G1, [purchase(G1)])).kind).toBe("other_account");
    expect(w.row()?.user_id).toBe(ME);
  });
});

describe("sandbox purchases count only on accounts meant to test with (review fix, security F2)", () => {
  it("give an unlisted real account nothing: no row, no Premium, and the log says so", async () => {
    const w = world();
    const out = await verifyForAccount(w.deps, STRANGER, [purchase(STRANGER)]);
    expect(out).toEqual({ kind: "test_only" });
    expect(w.row()).toBeUndefined();
    expect(w.profile(STRANGER)).toBeUndefined();
    expect(lines("apple.sandbox_refused")).toEqual([{ evt: "apple.sandbox_refused", ref: ref("2000000001"), from: "verify" }]);
    expect(lines("apple.verify").at(-1)).toMatchObject({ sandbox: 1, outcome: "test_only" });
  });

  it("count on a guest account, App Review's demo sign-in, with nothing listed", async () => {
    vi.stubEnv("APPLE_SANDBOX_ACCOUNTS", "");
    const w = world();
    expect(await verifyForAccount(w.deps, G1, [purchase(G1)])).toMatchObject({ kind: "ok", premium: true });
  });

  it("count on any account while APPLE_SANDBOX_OPEN is on (a build in review)", async () => {
    vi.stubEnv("APPLE_SANDBOX_OPEN", "1");
    const w = world();
    expect(await verifyForAccount(w.deps, STRANGER, [purchase(STRANGER)])).toMatchObject({ kind: "ok", premium: true });
  });

  it("stop counting once the door closes: the plan bought while it was open ends at its next write", async () => {
    vi.stubEnv("APPLE_SANDBOX_OPEN", "1");
    const w = world();
    await verifyForAccount(w.deps, STRANGER, [purchase(STRANGER)]);
    vi.stubEnv("APPLE_SANDBOX_OPEN", "");
    w.at(T0 + DAY);
    expect(await writeAppleEntitlement(w.deps.db, STRANGER, new Date(T0 + DAY))).toBe(false);
    expect(w.profile(STRANGER)?.premium).toBe(false);
  });

  it("a production purchase counts on every account", async () => {
    const w = world();
    const out = await verifyForAccount(w.deps, STRANGER, [purchase(STRANGER, { environment: "Production" })]);
    expect(out).toMatchObject({ kind: "ok", premium: true, plan: { environment: "Production" } });
  });

  it("a guest's sandbox plan does not move to an unlisted real account on Restore", async () => {
    const w = world();
    await verifyForAccount(w.deps, G1, [purchase(G1)]);
    expect(await verifyForAccount(w.deps, STRANGER, [purchase(G1)])).toEqual({ kind: "test_only" });
    expect(w.row()?.user_id).toBe(G1);
    expect(w.profile(G1)?.premium).toBe(true);
  });

  it("a notification for an unlisted account writes nothing", async () => {
    const w = world();
    const n = notification(chain, { type: "SUBSCRIBED", signedDate: T0, transaction: transaction({ signedDate: T0, appAccountToken: STRANGER }) });
    expect(await notify(w, n)).toBe("test_only");
    expect(w.row()).toBeUndefined();
    expect(w.profile(STRANGER)).toBeUndefined();
  });

  it("is not handed Premium by Stripe's writer either", async () => {
    vi.stubEnv("APPLE_SANDBOX_OPEN", "1");
    const w = world();
    await verifyForAccount(w.deps, STRANGER, [purchase(STRANGER)]);
    vi.stubEnv("APPLE_SANDBOX_OPEN", "");
    // A web plan wrote Premium since (its own writer, lib/billing.ts), and now ends.
    Object.assign(w.db.row("profiles", STRANGER) as Record<string, unknown>, {
      premium: true,
      premium_source: "stripe",
      premium_until: new Date(T0 + 2 * DAY).toISOString(),
    });
    expect(await writePaidPremium(w.deps.db, STRANGER, "stripe", false, null, new Date(T0 + DAY))).toBe(false);
    expect(w.profile(STRANGER)).toMatchObject({ premium: false, premium_source: null });
  });
});

describe("notifications (V2)", () => {
  const sub = (signedDate: number, t: Partial<Parameters<typeof transaction>[0]> = {}) =>
    transaction({ signedDate, appAccountToken: ME, ...t });

  it("answers TEST", async () => {
    const w = world();
    expect(await notify(w, notification(chain, { type: "TEST", signedDate: T0 }))).toBe("test");
    expect(lines("apple.notify").at(-1)).toMatchObject({ type: "TEST", outcome: "test" });
  });

  it("SUBSCRIBED before the app's own verify binds through the account the purchase names", async () => {
    const w = world();
    const n = notification(chain, {
      type: "SUBSCRIBED",
      subtype: "INITIAL_BUY",
      signedDate: T0,
      transaction: sub(T0),
      renewal: renewal({ signedDate: T0 }),
      status: 1,
    });
    expect(await notify(w, n)).toBe("synced");
    expect(w.row()).toMatchObject({ user_id: ME, status: 1, auto_renew: true });
    expect(w.profile(ME)?.premium).toBe(true);
  });

  it("the same notification twice gives the same row", async () => {
    const w = world();
    const payload = signJws(
      chain,
      notification(chain, { type: "SUBSCRIBED", signedDate: T0, transaction: sub(T0), renewal: renewal({ signedDate: T0 }) })
    );
    await handleNotification(w.deps, payload);
    const first = structuredClone(w.row());
    w.at(T0 + 60_000);
    await handleNotification(w.deps, payload);
    expect(w.row()).toEqual(first);
  });

  it("a renewal that arrives before the purchase it follows keeps the later period", async () => {
    const w = world();
    const renewed = sub(T0 + 30 * DAY, { transactionId: "2000000002", purchaseDate: T0 + 30 * DAY });
    w.at(T0 + 30 * DAY);
    await notify(w, notification(chain, { type: "DID_RENEW", signedDate: T0 + 30 * DAY, transaction: renewed }));
    await notify(w, notification(chain, { type: "SUBSCRIBED", signedDate: T0, transaction: sub(T0) }));
    expect(w.row()).toMatchObject({
      last_transaction_id: "2000000002",
      expires_at: new Date(T0 + 60 * DAY).toISOString(),
    });
  });

  it("walks a plan's life: cancel, a declined renewal in grace, grace over, a refund and its reversal, expiry", async () => {
    const w = world();
    await notify(w, notification(chain, { type: "SUBSCRIBED", signedDate: T0, transaction: sub(T0), renewal: renewal({ signedDate: T0 }) }));

    // Cancel in Apple's sheet: Premium stays to the period's end.
    w.at(T0 + 5 * DAY);
    await notify(w, notification(chain, {
      type: "DID_CHANGE_RENEWAL_STATUS", subtype: "AUTO_RENEW_DISABLED", signedDate: T0 + 5 * DAY,
      transaction: sub(T0), renewal: renewal({ signedDate: T0 + 5 * DAY, autoRenew: false }),
    }));
    expect(w.row()).toMatchObject({ status: 1, auto_renew: false });
    expect(w.profile(ME)?.premium).toBe(true);

    // Turned back on, then a declined renewal: the grace period keeps Premium on to its end.
    w.at(T0 + 30 * DAY + 1000);
    await notify(w, notification(chain, {
      type: "DID_FAIL_TO_RENEW", subtype: "GRACE_PERIOD", signedDate: T0 + 30 * DAY + 1000, status: 4,
      transaction: sub(T0),
      renewal: renewal({ signedDate: T0 + 30 * DAY + 1000, billingRetry: true, gracePeriodExpiresDate: T0 + 46 * DAY }),
    }));
    expect(w.row()?.status).toBe(APPLE_STATUS.gracePeriod);
    expect(w.profile(ME)).toMatchObject({ premium: true, premium_until: new Date(T0 + 46 * DAY + BACKSTOP).toISOString() });

    // Grace over, Apple still retrying: Premium off, the plan asks for a payment method.
    w.at(T0 + 46 * DAY + 1000);
    await notify(w, notification(chain, {
      type: "GRACE_PERIOD_EXPIRED", signedDate: T0 + 46 * DAY + 1000, status: 3,
      transaction: sub(T0),
      renewal: renewal({ signedDate: T0 + 46 * DAY + 1000, billingRetry: true }),
    }));
    expect(w.row()?.status).toBe(APPLE_STATUS.billingRetry);
    expect(w.profile(ME)?.premium).toBe(false);

    // Recovered: a new period.
    const renewed = sub(T0 + 47 * DAY, { transactionId: "2000000002", purchaseDate: T0 + 47 * DAY });
    w.at(T0 + 47 * DAY);
    await notify(w, notification(chain, {
      type: "DID_RENEW", subtype: "BILLING_RECOVERY", signedDate: T0 + 47 * DAY, transaction: renewed,
      renewal: renewal({ signedDate: T0 + 47 * DAY }),
    }));
    expect(w.row()?.status).toBe(APPLE_STATUS.active);
    expect(w.profile(ME)?.premium).toBe(true);

    // Refunded: off at once, inside the paid month.
    w.at(T0 + 50 * DAY);
    const refunded = { ...renewed, signedDate: T0 + 50 * DAY, revocationDate: T0 + 50 * DAY, revocationReason: 0 };
    await notify(w, notification(chain, { type: "REFUND", signedDate: T0 + 50 * DAY, transaction: refunded }));
    expect(w.row()?.status).toBe(APPLE_STATUS.revoked);
    expect(w.profile(ME)?.premium).toBe(false);

    // The refund reversed: on again.
    w.at(T0 + 51 * DAY);
    await notify(w, notification(chain, { type: "REFUND_REVERSED", signedDate: T0 + 51 * DAY, transaction: { ...renewed, signedDate: T0 + 51 * DAY } }));
    expect(w.row()?.status).toBe(APPLE_STATUS.active);
    expect(w.profile(ME)?.premium).toBe(true);

    // Expired.
    w.at(T0 + 78 * DAY);
    await notify(w, notification(chain, {
      type: "EXPIRED", subtype: "VOLUNTARY", signedDate: T0 + 78 * DAY, status: 2,
      transaction: { ...renewed, signedDate: T0 + 78 * DAY }, renewal: renewal({ signedDate: T0 + 78 * DAY, autoRenew: false }),
    }));
    expect(w.row()?.status).toBe(APPLE_STATUS.expired);
    expect(w.profile(ME)?.premium).toBe(false);
  });

  it("logs a purchase whose account is gone as an orphan, and answers it", async () => {
    const w = world();
    const n = notification(chain, { type: "SUBSCRIBED", signedDate: T0, transaction: transaction({ signedDate: T0, appAccountToken: GONE }) });
    expect(await notify(w, n)).toBe("orphan");
    expect(w.row()).toBeUndefined();
    expect(lines("apple.notify").at(-1)).toMatchObject({ outcome: "orphan", ref: ref("2000000001") });
  });

  it("leaves a purchase that names no account for the app to bind", async () => {
    const w = world();
    const n = notification(chain, { type: "SUBSCRIBED", signedDate: T0, transaction: transaction({ signedDate: T0 }) });
    expect(await notify(w, n)).toBe("unbound");
    expect(w.row()).toBeUndefined();
  });

  it("follows the row once a plan has moved, whatever the token says", async () => {
    const w = world();
    await verifyForAccount(w.deps, G1, [purchase(G1)]);
    await verifyForAccount(w.deps, G2, [purchase(G1)]);
    w.at(T0 + 30 * DAY);
    const renewed = transaction({
      signedDate: T0 + 30 * DAY,
      transactionId: "2000000002",
      purchaseDate: T0 + 30 * DAY,
      appAccountToken: G1,
      transactionReason: "RENEWAL",
    });
    await notify(w, notification(chain, { type: "DID_RENEW", signedDate: T0 + 30 * DAY, transaction: renewed }));
    expect(w.row()?.user_id).toBe(G2);
    expect(w.profile(G2)?.premium).toBe(true);
    expect(w.profile(G1)?.premium).toBe(false);
  });

  it("refuses a notification nobody at Apple signed", async () => {
    const w = world();
    const stranger = testChain();
    const forged = signJws(stranger, notification(stranger, { type: "SUBSCRIBED", signedDate: T0, transaction: sub(T0) }));
    await expect(handleNotification(w.deps, forged)).rejects.toBeInstanceOf(AppleRefused);
    expect(w.row()).toBeUndefined();
  });
});

describe("guest accounts", () => {
  it("are the guest login's: its flag and its own address, both", () => {
    expect(isGuestUser({ id: G1, email: guestEmail(G1), app_metadata: { guest_login: true } })).toBe(true);
    expect(isGuestUser({ id: G1, email: guestEmail(G2), app_metadata: { guest_login: true } })).toBe(false);
    expect(isGuestUser({ id: G1, email: guestEmail(G1), app_metadata: {} })).toBe(false);
    expect(isGuestUser({ id: ME, email: "me@example.com", app_metadata: { guest_login: true } })).toBe(false);
  });
});
