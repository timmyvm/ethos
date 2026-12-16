import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APP_SCHEME } from "./native-oauth";

/*
 * The App Store from the page (plan C1). Capgo's plugin is replaced by a
 * fake that answers the way its Swift does (NativePurchasesPlugin.swift,
 * +PurchaseHandling.swift: a pending or cancelled purchase is a rejection
 * with StoreKit's words), the bridge by a stand-in that lists or omits its
 * class, and the server by a fetch that answers per test.
 */

const ACCOUNT = "6f1d2c3a-0b4e-4f5a-9c8d-7e6f5a4b3c2d";

const h = vi.hoisted(() => {
  const calls: { method: string; options?: unknown }[] = [];
  const state = {
    purchase: "ok" as "ok" | "pending" | "cancel" | "fail",
    owned: [] as Record<string, unknown>[],
    unfinished: [] as Record<string, unknown>[],
    listener: null as ((t: Record<string, unknown>) => void) | null,
    session: { user: { id: "6f1d2c3a-0b4e-4f5a-9c8d-7e6f5a4b3c2d", is_anonymous: false }, access_token: "tok" } as unknown,
  };
  const tx = (id: string, extra: Record<string, unknown> = {}) => ({
    transactionId: id,
    productIdentifier: "com.speakethos.app.premium.monthly",
    purchaseDate: "2026-12-16T00:00:00Z",
    jwsRepresentation: `jws.${id}`,
    appAccountToken: "6F1D2C3A-0B4E-4F5A-9C8D-7E6F5A4B3C2D",
    willCancel: null,
    ...extra,
  });
  const plugin = {
    getProducts: vi.fn(async (o: unknown) => {
      calls.push({ method: "getProducts", options: o });
      return {
        products: [
          { identifier: "com.speakethos.app.premium.monthly", title: "Ethos Premium", priceString: "US$9.99", price: 9.99, currencyCode: "USD", subscriptionPeriod: { numberOfUnits: 1, unit: 2 } },
        ],
      };
    }),
    purchaseProduct: vi.fn(async (o: unknown) => {
      calls.push({ method: "purchaseProduct", options: o });
      if (state.purchase === "pending") throw { message: "Transaction pending" };
      if (state.purchase === "cancel") throw { message: "User cancelled" };
      if (state.purchase === "fail") throw { message: "Cannot connect to iTunes Store" };
      return { ...tx("2000000001"), needsFinish: true };
    }),
    finishTransaction: vi.fn(async (o: unknown) => {
      calls.push({ method: "finishTransaction", options: o });
    }),
    getPurchases: vi.fn(async (o: unknown) => {
      calls.push({ method: "getPurchases", options: o });
      return { purchases: state.owned };
    }),
    getUnfinishedTransactions: vi.fn(async () => {
      calls.push({ method: "getUnfinishedTransactions" });
      return { transactions: state.unfinished };
    }),
    restorePurchases: vi.fn(async () => {
      calls.push({ method: "restorePurchases" });
    }),
    manageSubscriptions: vi.fn(async () => {
      calls.push({ method: "manageSubscriptions" });
    }),
    addListener: vi.fn(async (event: string, cb: (t: Record<string, unknown>) => void) => {
      calls.push({ method: "addListener", options: event });
      state.listener = cb;
      return { remove: async () => void (state.listener = null) };
    }),
  };
  return { calls, state, plugin, tx };
});

vi.mock("@capgo/native-purchases", () => ({ NativePurchases: h.plugin }));
vi.mock("./supabase-browser", () => ({
  supabaseBrowser: () => ({ auth: { getSession: async () => ({ data: { session: h.state.session } }) } }),
}));
vi.mock("./held", () => ({ forgetProfile: () => {} }));

import {
  PREMIUM_PRODUCT_ID,
  STORE_PLUGIN,
  buyPremium,
  entitlements,
  finish,
  isoPeriod,
  manageSubscriptions,
  onTransaction,
  products,
  purchase,
  purchaseRefusal,
  resetStoreForTests,
  restore,
  restorePlan,
  startStore,
  storeAvailable,
  toStoreTransaction,
} from "./native-store";

type Answer = { status: number; body?: Record<string, unknown> } | "offline";
let answers: Answer[] = [];
let posted: { url: string; body: { transactions: string[] }; auth: string | null }[] = [];

function bridge(withStore: boolean) {
  return {
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => "ios",
      PluginHeaders: withStore ? [{ name: "NativePurchases", methods: [] }] : [{ name: "App", methods: [] }],
    },
  };
}

const store = new Map<string, string>();
beforeEach(() => {
  resetStoreForTests();
  h.calls.length = 0;
  h.state.purchase = "ok";
  h.state.owned = [];
  h.state.unfinished = [];
  h.state.listener = null;
  h.state.session = { user: { id: ACCOUNT, is_anonymous: false }, access_token: "tok" };
  answers = [];
  posted = [];
  store.clear();
  vi.stubGlobal("window", { ...bridge(true), dispatchEvent: () => true });
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  });
  vi.stubGlobal("fetch", async (url: string, init: { body: string; headers: Record<string, string> }) => {
    posted.push({ url, body: JSON.parse(init.body), auth: init.headers.Authorization ?? null });
    const a = answers.shift() ?? { status: 200, body: { premium: true, plan: null } };
    if (a === "offline") throw new TypeError("Failed to fetch");
    return { ok: a.status >= 200 && a.status < 300, status: a.status, json: async () => a.body ?? {} };
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const methods = () => h.calls.map((c) => c.method);
const finished = () => h.calls.filter((c) => c.method === "finishTransaction").map((c) => (c.options as { transactionId: string }).transactionId);
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("where the store is", () => {
  it("is the app, on a build whose bridge carries capgo's class", () => {
    expect(storeAvailable(bridge(true))).toBe(true);
    // Builds 5.1 and 7 carry no store plugin: nothing that buys is drawn.
    expect(storeAvailable(bridge(false))).toBe(false);
    // A browser, even one that loaded @capacitor/core, is never native.
    expect(storeAvailable({ Capacitor: { isNativePlatform: () => false, PluginHeaders: [{ name: STORE_PLUGIN }] } })).toBe(false);
    expect(storeAvailable(null)).toBe(false);
  });

  it("asks nothing of a build without the plugin, and never throws", async () => {
    vi.stubGlobal("window", bridge(false));
    expect(await products([PREMIUM_PRODUCT_ID])).toEqual({ status: "unavailable" });
    expect(await purchase(PREMIUM_PRODUCT_ID, ACCOUNT)).toEqual({ status: "unavailable" });
    expect(await finish("2000001043762129")).toEqual({ status: "unavailable" });
    expect(await restore()).toEqual({ status: "unavailable" });
    expect(await entitlements()).toEqual({ status: "unavailable" });
    expect(await manageSubscriptions()).toEqual({ status: "unavailable" });
    expect(h.calls).toHaveLength(0);
  });
});

describe("what the store answers, mapped", () => {
  it("prices from StoreKit, never from lib/pricing.ts, with the month as P1M", async () => {
    const out = await products([PREMIUM_PRODUCT_ID]);
    expect(out).toEqual({
      status: "ok",
      products: [{ id: PREMIUM_PRODUCT_ID, title: "Ethos Premium", displayPrice: "US$9.99", price: 9.99, currencyCode: "USD", period: "P1M", intro: null, introEligibility: 0 }],
    });
    expect(isoPeriod({ numberOfUnits: 1, unitString: "month" })).toBe("P1M");
    expect(isoPeriod({ numberOfUnits: 1, unit: 3 })).toBe("P1Y");
    expect(isoPeriod(null)).toBeNull();
  });

  it("buys for the account's id, never finished by the plugin", async () => {
    const out = await purchase(PREMIUM_PRODUCT_ID, ACCOUNT.toUpperCase());
    expect(out.status).toBe("purchased");
    const opts = h.calls.find((c) => c.method === "purchaseProduct")?.options as Record<string, unknown>;
    expect(opts.appAccountToken).toBe(ACCOUNT);
    expect(opts.autoAcknowledgePurchases).toBe(false);
    expect(await purchase(PREMIUM_PRODUCT_ID, "not-a-uuid")).toEqual({ status: "failed", message: "account id is not a UUID" });
  });

  it("reads StoreKit's own words: pending, cancelled, or a failure", async () => {
    h.state.purchase = "pending";
    expect(await purchase(PREMIUM_PRODUCT_ID, ACCOUNT)).toEqual({ status: "pending" });
    h.state.purchase = "cancel";
    expect(await purchase(PREMIUM_PRODUCT_ID, ACCOUNT)).toEqual({ status: "cancelled" });
    h.state.purchase = "fail";
    expect(await purchase(PREMIUM_PRODUCT_ID, ACCOUNT)).toEqual({ status: "failed", message: "Cannot connect to iTunes Store" });
    expect(purchaseRefusal("User cancelled").status).toBe("cancelled");
  });

  it("hands the server only a signed transaction, its account token in lower case", () => {
    expect(toStoreTransaction(h.tx("1"))).toEqual({ transactionId: "1", productId: PREMIUM_PRODUCT_ID, jws: "jws.1", appAccountToken: ACCOUNT });
    expect(toStoreTransaction({ ...h.tx("2"), jwsRepresentation: undefined })).toBeNull();
    expect(toStoreTransaction(null)).toBeNull();
  });
});

describe("a purchase, end to end (design.md A4)", () => {
  it("verifies, then finishes, and only after the server's 200", async () => {
    const out = await buyPremium(ACCOUNT);
    expect(out).toEqual({ status: "on" });
    expect(posted).toHaveLength(1);
    expect(posted[0].url).toBe("/api/billing/apple/verify");
    expect(posted[0].body).toEqual({ transactions: ["jws.2000000001"] });
    expect(posted[0].auth).toBe("Bearer tok");
    expect(methods().indexOf("finishTransaction")).toBeGreaterThan(methods().indexOf("purchaseProduct"));
    expect(finished()).toEqual(["2000000001"]);
  });

  it("keeps the transaction when the server didn't answer, so the next start sends it again", async () => {
    answers = ["offline"];
    expect(await buyPremium(ACCOUNT)).toEqual({ status: "kept", error: null });
    answers = [{ status: 503, body: { error: "Ethos couldn't confirm the purchase yet." } }];
    expect(await buyPremium(ACCOUNT)).toEqual({ status: "kept", error: "Ethos couldn't confirm the purchase yet." });
    expect(finished()).toEqual([]);
  });

  it("keeps it on a 409 and names the account that holds the plan", async () => {
    answers = [{ status: 409, body: { error: "This plan is on another Ethos account, t•••@gmail.com.", otherAccount: "t•••@gmail.com" } }];
    expect(await buyPremium(ACCOUNT)).toEqual({ status: "other", account: "t•••@gmail.com" });
    expect(finished()).toEqual([]);
  });

  it("finishes a 422, which can never be Premium and would come back on every start", async () => {
    answers = [{ status: 422, body: {} }];
    expect((await buyPremium(ACCOUNT)).status).toBe("failed");
    expect(finished()).toEqual(["2000000001"]);
  });

  it("finishes a test purchase the server gives no Premium to, and says why (security F2)", async () => {
    answers = [{ status: 422, body: { error: "Test purchases unlock Premium on test accounts only.", testOnly: true } }];
    expect(await buyPremium(ACCOUNT)).toEqual({ status: "testOnly" });
    expect(finished()).toEqual(["2000000001"]);
  });

  it("sends nothing to the server for a pending or cancelled purchase", async () => {
    h.state.purchase = "pending";
    expect(await buyPremium(ACCOUNT)).toEqual({ status: "pending" });
    h.state.purchase = "cancel";
    expect(await buyPremium(ACCOUNT)).toEqual({ status: "cancelled" });
    expect(posted).toHaveLength(0);
  });

  it("asks for an account when the session is anonymous", async () => {
    h.state.session = { user: { id: ACCOUNT, is_anonymous: true }, access_token: "tok" };
    expect(await buyPremium(ACCOUNT)).toEqual({ status: "needsAccount" });
    expect(posted).toHaveLength(0);
  });
});

describe("Restore, from a tap only (design.md A10, C15)", () => {
  it("syncs with Apple, sends what the Apple Account holds, and says Premium is on", async () => {
    h.state.owned = [h.tx("2000000007")];
    expect(await restorePlan()).toEqual({ status: "on" });
    expect(methods()).toContain("restorePurchases");
    expect(posted[0].body.transactions).toEqual(["jws.2000000007"]);
  });

  it("says there is nothing to restore when the Apple Account holds no plan", async () => {
    expect(await restorePlan()).toEqual({ status: "none" });
    expect(posted).toHaveLength(0);
  });

  it("names the other account a real account's plan stays with", async () => {
    h.state.owned = [h.tx("2000000007")];
    answers = [{ status: 409, body: { otherAccount: "t•••@gmail.com" } }];
    expect(await restorePlan()).toEqual({ status: "other", account: "t•••@gmail.com" });
  });

  it("finishes only what StoreKit still held unfinished", async () => {
    h.state.owned = [h.tx("2000000007")];
    h.state.unfinished = [h.tx("2000000008")];
    expect(await restorePlan()).toEqual({ status: "on" });
    expect(posted[0].body.transactions).toEqual(["jws.2000000007", "jws.2000000008"]);
    expect(finished()).toEqual(["2000000008"]);
  });

  it("asks for an account first when there is none", async () => {
    h.state.session = null;
    expect(await restorePlan()).toEqual({ status: "needsAccount" });
    expect(methods()).not.toContain("restorePurchases");
  });
});

describe("the shell's part (startStore)", () => {
  it("never restores: it listens, confirms what StoreKit left unfinished, and checks the account's own plan once a day", async () => {
    h.state.unfinished = [h.tx("2000000009")];
    h.state.owned = [h.tx("2000000009"), h.tx("2000000010", { appAccountToken: "11111111-2222-4333-8444-555555555555" })];
    startStore();
    for (let i = 0; i < 10; i++) await flush();
    expect(methods()).not.toContain("restorePurchases");
    expect(methods()).toContain("addListener");
    expect(posted[0].body.transactions).toEqual(["jws.2000000009"]);
    expect(finished()).toEqual(["2000000009"]);
    // The daily check sends only a transaction made for this account: moving a plan waits for a tap.
    expect(posted[1].body.transactions).toEqual(["jws.2000000009"]);
    expect(store.get("ethos.store.checked")).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    // A transaction StoreKit hands over later is confirmed and finished too.
    h.state.listener?.(h.tx("2000000011"));
    for (let i = 0; i < 10; i++) await flush();
    expect(posted.at(-1)?.body.transactions).toEqual(["jws.2000000011"]);
    expect(finished()).toContain("2000000011");
  });

  it("checks once a day, and starts once", async () => {
    store.set("ethos.store.checked", (() => {
      const d = new Date();
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    })());
    h.state.owned = [h.tx("2000000009")];
    startStore();
    startStore();
    for (let i = 0; i < 10; i++) await flush();
    expect(posted).toHaveLength(0);
    expect(h.calls.filter((c) => c.method === "addListener")).toHaveLength(1);
  });

  it("does nothing on a build without the plugin", async () => {
    vi.stubGlobal("window", bridge(false));
    startStore();
    for (let i = 0; i < 5; i++) await flush();
    expect(h.calls).toHaveLength(0);
  });

  it("stops listening when told to", async () => {
    let heard = 0;
    const stop = onTransaction(() => heard++);
    for (let i = 0; i < 5; i++) await flush();
    stop();
    stop();
    h.state.listener?.(h.tx("1"));
    expect(heard).toBe(0);
  });
});

describe("the names the store answers to", () => {
  it("sells one product, under the app's own bundle id", () => {
    expect(PREMIUM_PRODUCT_ID).toBe(`${APP_SCHEME}.premium.monthly`);
  });

  it("calls capgo's plugin by the name its Swift registers", () => {
    const swift = readFileSync(
      "node_modules/@capgo/native-purchases/ios/Sources/NativePurchasesPlugin/NativePurchasesPlugin.swift",
      "utf8"
    );
    expect(swift).toContain(`jsName = "${STORE_PLUGIN}"`);
  });

  it("reads the words capgo's Swift rejects with for a pending and a cancelled purchase", () => {
    const swift = readFileSync(
      "node_modules/@capgo/native-purchases/ios/Sources/NativePurchasesPlugin/NativePurchasesPlugin+PurchaseHandling.swift",
      "utf8"
    );
    expect(swift).toContain('call.reject("Transaction pending")');
    expect(swift).toContain('call.reject("User cancelled")');
    expect(purchaseRefusal("Transaction pending").status).toBe("pending");
  });

  it("the shell never calls restore, and imports the plugin only dynamically", () => {
    const shell = readFileSync("lib/native-shell.ts", "utf8");
    expect(shell).toMatch(/startStore\(\)/);
    expect(shell).not.toMatch(/restore\(|restorePlan\(/);
    const src = readFileSync("lib/native-store.ts", "utf8");
    expect(src).not.toMatch(/^import [^t][^\n]*@capgo\/native-purchases/m);
    expect(src).toMatch(/import\("@capgo\/native-purchases"\)/);
  });
});
