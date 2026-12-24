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

import { bought, told } from "./bought";
import {
  PREMIUM_PRODUCT_ID,
  INTRO_READ_TIMEOUT_MS,
  STORE_PLUGIN,
  buyPremium,
  entitlements,
  finish,
  heldIntroPeriod,
  isoPeriod,
  manageSubscriptions,
  onIntroPeriod,
  onTransaction,
  periodOf,
  premiumIntroPeriod,
  products,
  purchase,
  purchaseRefusal,
  resetStoreForTests,
  restore,
  restorePlan,
  startStore,
  storeAvailable,
  toIntroOffer,
  toStoreTransaction,
  toTrialFacts,
  verifyTransactions,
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
    expect(toStoreTransaction(h.tx("1"))).toEqual({
      transactionId: "1",
      productId: PREMIUM_PRODUCT_ID,
      jws: "jws.1",
      appAccountToken: ACCOUNT,
      purchaseDate: "2026-12-16T00:00:00Z",
      willCancel: null,
    });
    expect(toStoreTransaction({ ...h.tx("2"), jwsRepresentation: undefined })).toBeNull();
    expect(toStoreTransaction(null)).toBeNull();
  });
});

/*
 * Paywall v2, WP1: what StoreKit says about the free trial before a
 * purchase (plan 4.4, 5.2), what the phone says after it, and what the
 * server read (5.3).
 */
const TRIAL_WEEK = {
  identifier: "",
  type: 0,
  price: 0,
  priceString: "A$0.00",
  currencySymbol: "$",
  currencyCode: "AUD",
  paymentMode: 0,
  numberOfPeriods: 1,
  subscriptionPeriod: { numberOfUnits: 1, unit: 1, unitString: "week" },
};

function productsAnswer(extra: Record<string, unknown>) {
  h.plugin.getProducts.mockImplementationOnce(async () => ({
    products: [
      {
        identifier: PREMIUM_PRODUCT_ID,
        title: "Ethos Premium",
        priceString: "A$12.99",
        price: 12.99,
        currencyCode: "AUD",
        subscriptionPeriod: { numberOfUnits: 1, unit: 2 },
        ...extra,
      },
    ],
  }));
}

async function oneProduct(extra: Record<string, unknown>) {
  productsAnswer(extra);
  const out = await products([PREMIUM_PRODUCT_ID]);
  if (out.status !== "ok") throw new Error(out.status);
  return out.products[0];
}

describe("premiumIntroPeriod: the offer's period for a Sandbox trial on a plan surface (#779)", () => {
  it("reads Premium's offer period from StoreKit, once a page load", async () => {
    const before = h.plugin.getProducts.mock.calls.length;
    productsAnswer({ introductoryPrice: TRIAL_WEEK, introEligibility: 1 });
    // Eligibility is spent once the trial is taken; the offer's period is still the product's.
    expect(await premiumIntroPeriod()).toEqual({ unit: "week", count: 1 });
    expect(await premiumIntroPeriod()).toEqual({ unit: "week", count: 1 });
    expect(h.plugin.getProducts.mock.calls.length - before).toBe(1);
  });

  it("is null with no offer, and asks again next time rather than holding the null", async () => {
    productsAnswer({ introductoryPrice: null });
    expect(await premiumIntroPeriod()).toBeNull();
    productsAnswer({ introductoryPrice: TRIAL_WEEK, introEligibility: 1 });
    expect(await premiumIntroPeriod()).toEqual({ unit: "week", count: 1 });
  });

  it("is null outside the app, with no StoreKit call", async () => {
    vi.stubGlobal("window", { ...bridge(false), dispatchEvent: () => true });
    const before = h.plugin.getProducts.mock.calls.length;
    expect(await premiumIntroPeriod()).toBeNull();
    expect(h.plugin.getProducts.mock.calls.length).toBe(before);
  });

  it("holds the period once read, so the next page's first frame has it without asking again", async () => {
    expect(heldIntroPeriod()).toBeNull();
    productsAnswer({ introductoryPrice: TRIAL_WEEK, introEligibility: 1 });
    await premiumIntroPeriod();
    expect(heldIntroPeriod()).toEqual({ unit: "week", count: 1 });
    const before = h.plugin.getProducts.mock.calls.length;
    expect(await premiumIntroPeriod()).toEqual({ unit: "week", count: 1 });
    expect(h.plugin.getProducts.mock.calls.length).toBe(before);
    // A test's reset forgets it.
    resetStoreForTests();
    expect(heldIntroPeriod()).toBeNull();
  });

  it("gives up after its timeout: null, so Apple's end stands, and the next read asks StoreKit again", async () => {
    expect(INTRO_READ_TIMEOUT_MS).toBeGreaterThanOrEqual(2000);
    expect(INTRO_READ_TIMEOUT_MS).toBeLessThanOrEqual(5000);
    // StoreKit never answers this page.
    h.plugin.getProducts.mockImplementationOnce(() => new Promise(() => {}));
    expect(await premiumIntroPeriod(20)).toBeNull();
    expect(heldIntroPeriod()).toBeNull();
    const before = h.plugin.getProducts.mock.calls.length;
    productsAnswer({ introductoryPrice: TRIAL_WEEK, introEligibility: 1 });
    expect(await premiumIntroPeriod(20)).toEqual({ unit: "week", count: 1 });
    expect(h.plugin.getProducts.mock.calls.length).toBe(before + 1);
  });

  it("keeps an answer that lands after the timeout for the next page, without changing the one that gave up", async () => {
    let answer: (v: { products: Record<string, unknown>[] }) => void = () => {};
    h.plugin.getProducts.mockImplementationOnce(() => new Promise((r) => (answer = r as unknown as typeof answer)));
    expect(await premiumIntroPeriod(20)).toBeNull();
    answer({
      products: [
        { identifier: PREMIUM_PRODUCT_ID, title: "Ethos Premium", priceString: "A$12.99", price: 12.99, currencyCode: "AUD", subscriptionPeriod: { numberOfUnits: 1, unit: 2 }, introductoryPrice: TRIAL_WEEK, introEligibility: 1 },
      ],
    });
    await flush();
    expect(heldIntroPeriod()).toEqual({ unit: "week", count: 1 });
  });

  it("tells a page that gave up when the late answer lands, so its plan switches to the customer's end there and then", async () => {
    let answer: (v: { products: Record<string, unknown>[] }) => void = () => {};
    h.plugin.getProducts.mockImplementationOnce(() => new Promise((r) => (answer = r as unknown as typeof answer)));
    expect(await premiumIntroPeriod(20)).toBeNull();
    const heard: unknown[] = [];
    const stop = onIntroPeriod((p) => heard.push(p));
    expect(heard).toEqual([]);
    answer({
      products: [
        { identifier: PREMIUM_PRODUCT_ID, title: "Ethos Premium", priceString: "A$12.99", price: 12.99, currencyCode: "AUD", subscriptionPeriod: { numberOfUnits: 1, unit: 2 }, introductoryPrice: TRIAL_WEEK, introEligibility: 1 },
      ],
    });
    await flush();
    expect(heard).toEqual([{ unit: "week", count: 1 }]);
    stop();
  });

  it("answers a listener at once when the period is already held, and never after it stops listening", async () => {
    productsAnswer({ introductoryPrice: TRIAL_WEEK, introEligibility: 1 });
    await premiumIntroPeriod();
    const now: unknown[] = [];
    onIntroPeriod((p) => now.push(p))();
    expect(now).toEqual([{ unit: "week", count: 1 }]);
    resetStoreForTests();
    let answer: (v: { products: Record<string, unknown>[] }) => void = () => {};
    h.plugin.getProducts.mockImplementationOnce(() => new Promise((r) => (answer = r as unknown as typeof answer)));
    expect(await premiumIntroPeriod(20)).toBeNull();
    const gone: unknown[] = [];
    onIntroPeriod((p) => gone.push(p))();
    answer({
      products: [
        { identifier: PREMIUM_PRODUCT_ID, title: "Ethos Premium", priceString: "A$12.99", price: 12.99, currencyCode: "AUD", subscriptionPeriod: { numberOfUnits: 1, unit: 2 }, introductoryPrice: TRIAL_WEEK, introEligibility: 1 },
      ],
    });
    await flush();
    expect(gone).toEqual([]);
  });

  it("tells a listener nothing when the late answer has no offer: Apple's end stands", async () => {
    let answer: (v: { products: Record<string, unknown>[] }) => void = () => {};
    h.plugin.getProducts.mockImplementationOnce(() => new Promise((r) => (answer = r as unknown as typeof answer)));
    expect(await premiumIntroPeriod(20)).toBeNull();
    const heard: unknown[] = [];
    const stop = onIntroPeriod((p) => heard.push(p));
    answer({
      products: [
        { identifier: PREMIUM_PRODUCT_ID, title: "Ethos Premium", priceString: "A$12.99", price: 12.99, currencyCode: "AUD", subscriptionPeriod: { numberOfUnits: 1, unit: 2 }, introductoryPrice: null },
      ],
    });
    await flush();
    expect(heard).toEqual([]);
    expect(heldIntroPeriod()).toBeNull();
    stop();
  });
});

describe("the introductory offer, as StoreKit describes it (paywall v2)", () => {
  it("reads a one-week free trial and the Apple Account's eligibility for it", async () => {
    const p = await oneProduct({ introductoryPrice: TRIAL_WEEK, introEligibility: 2 });
    expect(p.intro).toEqual({ price: 0, priceString: "A$0.00", paymentMode: 0, periods: 1, period: { unit: "week", count: 1 } });
    expect(p.introEligibility).toBe(2);
    // The month's own price and period are untouched.
    expect(p.displayPrice).toBe("A$12.99");
    expect(p.period).toBe("P1M");
  });

  it("reads each eligibility StoreKit can answer, and nothing else", async () => {
    for (const e of [0, 1, 2] as const) {
      expect((await oneProduct({ introductoryPrice: TRIAL_WEEK, introEligibility: e })).introEligibility).toBe(e);
    }
    // Missing (an older capgo, or Android), or anything else: unknown.
    for (const e of [undefined, null, 3, -1, "2", true]) {
      expect((await oneProduct({ introductoryPrice: TRIAL_WEEK, introEligibility: e })).introEligibility).toBe(0);
    }
  });

  it("has no offer when StoreKit gives none (capgo sends null), as v1 always took it", async () => {
    const p = await oneProduct({ introductoryPrice: null, introEligibility: 0 });
    expect(p.intro).toBeNull();
    expect(p.introEligibility).toBe(0);
    expect((await oneProduct({})).intro).toBeNull();
  });

  it("reads every unit, by name or by StoreKit's number", () => {
    const at = (subscriptionPeriod: unknown) => toIntroOffer({ ...TRIAL_WEEK, subscriptionPeriod })?.period ?? null;
    expect(at({ numberOfUnits: 3, unit: 0 })).toEqual({ unit: "day", count: 3 });
    expect(at({ numberOfUnits: 1, unit: 1 })).toEqual({ unit: "week", count: 1 });
    expect(at({ numberOfUnits: 2, unitString: "week" })).toEqual({ unit: "week", count: 2 });
    expect(at({ numberOfUnits: 1, unit: 2 })).toEqual({ unit: "month", count: 1 });
    expect(at({ numberOfUnits: 1, unitString: "year", unit: 3 })).toEqual({ unit: "year", count: 1 });
    // "unknown" falls back to the number, as isoPeriod always has.
    expect(at({ numberOfUnits: 1, unitString: "unknown", unit: 1 })).toEqual({ unit: "week", count: 1 });
    expect(periodOf({ numberOfUnits: 7, unitString: "day" })).toEqual({ unit: "day", count: 7 });
  });

  it("drops an offer it can't describe, so no trial is ever sold on a guess (plan 4.1, Fallbacks)", () => {
    expect(toIntroOffer({ ...TRIAL_WEEK, subscriptionPeriod: { numberOfUnits: 1, unit: -1 } })).toBeNull();
    expect(toIntroOffer({ ...TRIAL_WEEK, subscriptionPeriod: { numberOfUnits: 1, unit: 4 } })).toBeNull();
    expect(toIntroOffer({ ...TRIAL_WEEK, subscriptionPeriod: { numberOfUnits: 0, unit: 1 } })).toBeNull();
    expect(toIntroOffer({ ...TRIAL_WEEK, subscriptionPeriod: null })).toBeNull();
    expect(toIntroOffer({ ...TRIAL_WEEK, numberOfPeriods: 0 })).toBeNull();
    expect(toIntroOffer({ ...TRIAL_WEEK, numberOfPeriods: undefined })).toBeNull();
    expect(toIntroOffer({ ...TRIAL_WEEK, price: undefined })).toBeNull();
    expect(toIntroOffer({ ...TRIAL_WEEK, price: "free" })).toBeNull();
    expect(toIntroOffer({ ...TRIAL_WEEK, price: -1 })).toBeNull();
    expect(toIntroOffer(null)).toBeNull();
    expect(toIntroOffer("P1W")).toBeNull();
  });

  it("records the payment mode and never decides by it (plan R5)", () => {
    expect(toIntroOffer({ ...TRIAL_WEEK, paymentMode: 2 })?.paymentMode).toBe(2);
    expect(toIntroOffer({ ...TRIAL_WEEK, paymentMode: undefined })?.paymentMode).toBe(-1);
    // A paid introductory price is read as it is: whether it is a trial is lib/trial.ts's call, on the price.
    expect(toIntroOffer({ ...TRIAL_WEEK, price: 1.99, priceString: "A$1.99", paymentMode: 2 })).toMatchObject({ price: 1.99, paymentMode: 2 });
  });

  it("keeps isoPeriod's answers for the month the plan renews on", () => {
    expect(isoPeriod({ numberOfUnits: 1, unit: 2 })).toBe("P1M");
    expect(isoPeriod({ numberOfUnits: 1, unitString: "week" })).toBe("P1W");
    expect(isoPeriod({ numberOfUnits: 3, unit: 0 })).toBe("P3D");
    expect(isoPeriod({ numberOfUnits: 1, unit: 9 })).toBeNull();
    expect(isoPeriod({ numberOfUnits: 0, unit: 2 })).toBeNull();
  });
});

describe("the phone's own view of a transaction, kept for the trial reminder (paywall v2, WP3)", () => {
  it("keeps the expiry, the purchase date, willCancel and the environment", () => {
    const t = toStoreTransaction(
      h.tx("3", { expirationDate: "2026-12-23T00:00:00Z", willCancel: true, environment: "Sandbox", isTrialPeriod: undefined })
    );
    expect(t).toEqual({
      transactionId: "3",
      productId: PREMIUM_PRODUCT_ID,
      jws: "jws.3",
      appAccountToken: ACCOUNT,
      expirationDate: "2026-12-23T00:00:00Z",
      purchaseDate: "2026-12-16T00:00:00Z",
      willCancel: true,
      environment: "Sandbox",
    });
  });

  it("keeps a null willCancel as null (it never cancels), and leaves out what capgo didn't send", () => {
    const t = toStoreTransaction({ transactionId: "4", jwsRepresentation: "jws.4", willCancel: null });
    expect(t).toEqual({ transactionId: "4", productId: "", jws: "jws.4", appAccountToken: null, willCancel: null });
    expect("willCancel" in t!).toBe(true);
    const bare = toStoreTransaction({ transactionId: "5", jwsRepresentation: "jws.5" });
    expect(bare).toEqual({ transactionId: "5", productId: "", jws: "jws.5", appAccountToken: null });
    expect(Object.keys(bare!)).toEqual(["transactionId", "productId", "jws", "appAccountToken"]);
  });

  it("entitlements carry them to the re-check", async () => {
    h.state.owned = [h.tx("2000000012", { expirationDate: "2026-12-23T00:00:00Z", willCancel: false, environment: "Production" })];
    const out = await entitlements();
    expect(out.status === "ok" && out.transactions[0]).toMatchObject({ expirationDate: "2026-12-23T00:00:00Z", willCancel: false, environment: "Production" });
  });

  it("still sends the server only the signed payloads", async () => {
    h.state.purchase = "ok";
    await buyPremium(ACCOUNT);
    expect(posted[0].body).toEqual({ transactions: ["jws.2000000001"] });
  });
});

const FREE_TRIAL = {
  offer: "free_trial",
  expiresAt: "2026-12-23T00:00:00.000Z",
  purchasedAt: "2026-12-16T00:00:00.000Z",
  offerPeriod: "P1W",
  environment: "Production",
} as const;

describe("what the server read of the purchase (plan 5.3)", () => {
  it("a verified free trial: buyPremium's on carries the route's trial facts", async () => {
    answers = [{ status: 200, body: { premium: true, plan: null, trial: FREE_TRIAL } }];
    expect(await buyPremium(ACCOUNT)).toEqual({ status: "on", trial: FREE_TRIAL });
    expect(finished()).toEqual(["2000000001"]);
  });

  it("a paid purchase answers v1's { status: on } plus fields v1 ignores", async () => {
    const paid = { offer: "none", expiresAt: "2027-01-16T00:00:00.000Z", purchasedAt: "2026-12-16T00:00:00.000Z", offerPeriod: null, environment: "Production" };
    answers = [{ status: 200, body: { premium: true, plan: null, trial: paid } }];
    const out = await buyPremium(ACCOUNT);
    expect(out.status).toBe("on");
    expect(out).toEqual({ status: "on", trial: paid });
  });

  /* The review: Apple completed it and the server refused it; never "check the payment method". */
  it("a transaction the server refuses (422) is its own outcome, finished, never a failed payment", async () => {
    answers = [{ status: 422, body: { error: "This purchase couldn't be verified." } }];
    expect(await buyPremium(ACCOUNT)).toEqual({ status: "refused" });
    expect(finished()).toEqual(["2000000001"]);
  });

  it("a route that sends no trial (v1's server, or before WP2) answers exactly v1's { status: on }", async () => {
    answers = [{ status: 200, body: { premium: true, plan: null } }];
    const out = await buyPremium(ACCOUNT);
    expect(out).toEqual({ status: "on" });
    expect(Object.keys(out)).toEqual(["status"]);
  });

  it("follows the server, never the shelf: eligible on the shelf and paid at Apple is no trial; a trial the shelf never showed is one", async () => {
    // The shelf read eligibility 2; Apple charged at once.
    answers = [{ status: 200, body: { premium: true, trial: { ...FREE_TRIAL, offer: "none", offerPeriod: null } } }];
    const paid = await buyPremium(ACCOUNT);
    expect(paid.status === "on" && paid.trial?.offer).toBe("none");
    // The shelf read eligibility 0 (unknown); Apple gave the free week.
    answers = [{ status: 200, body: { premium: true, trial: FREE_TRIAL } }];
    const free = await buyPremium(ACCOUNT);
    expect(free.status === "on" && free.trial?.offer).toBe("free_trial");
  });

  it("a Sandbox trial's facts come through as Apple signed them (lib/trial.ts recomputes the dates)", async () => {
    const sandbox = { ...FREE_TRIAL, expiresAt: "2026-12-16T00:03:00.000Z", environment: "Sandbox" };
    answers = [{ status: 200, body: { premium: true, trial: sandbox } }];
    expect(await buyPremium(ACCOUNT)).toEqual({ status: "on", trial: sandbox });
  });

  it("Restore hands on what the server read, and still says none without Premium", async () => {
    h.state.owned = [h.tx("2000000007")];
    answers = [{ status: 200, body: { premium: true, trial: FREE_TRIAL } }];
    expect(await restorePlan()).toEqual({ status: "on", trial: FREE_TRIAL });
    answers = [{ status: 200, body: { premium: false, trial: { ...FREE_TRIAL, offer: "none" } } }];
    expect(await restorePlan()).toEqual({ status: "none" });
  });

  it("a malformed trial is no trial at all: the sheet says what v1 says", () => {
    expect(toTrialFacts(FREE_TRIAL)).toEqual(FREE_TRIAL);
    expect(toTrialFacts({ ...FREE_TRIAL, expiresAt: null, purchasedAt: null, offerPeriod: null })).toEqual({
      ...FREE_TRIAL,
      expiresAt: null,
      purchasedAt: null,
      offerPeriod: null,
    });
    expect(toTrialFacts({ ...FREE_TRIAL, offerPeriod: undefined })?.offerPeriod).toBeNull();
    expect(toTrialFacts({ ...FREE_TRIAL, offer: "intro" })).toBeUndefined();
    expect(toTrialFacts({ ...FREE_TRIAL, offer: undefined })).toBeUndefined();
    expect(toTrialFacts({ ...FREE_TRIAL, environment: "Xcode" })).toBeUndefined();
    expect(toTrialFacts({ ...FREE_TRIAL, environment: undefined })).toBeUndefined();
    expect(toTrialFacts({ ...FREE_TRIAL, expiresAt: "next week" })).toBeUndefined();
    expect(toTrialFacts({ ...FREE_TRIAL, purchasedAt: 1765843200000 })).toBeUndefined();
    expect(toTrialFacts(null)).toBeUndefined();
    expect(toTrialFacts("free_trial")).toBeUndefined();
  });

  it("verify passes the trial on, and leaves the key out when there is none", async () => {
    answers = [{ status: 200, body: { premium: true, trial: { offer: "free_trial" } } }];
    expect(await verifyTransactions([{ transactionId: "1", productId: PREMIUM_PRODUCT_ID, jws: "jws.1", appAccountToken: ACCOUNT }])).toEqual({
      status: "ok",
      premium: true,
    });
    answers = [{ status: 200, body: { premium: true, trial: FREE_TRIAL } }];
    expect(await verifyTransactions([{ transactionId: "1", productId: PREMIUM_PRODUCT_ID, jws: "jws.1", appAccountToken: ACCOUNT }])).toEqual({
      status: "ok",
      premium: true,
      trial: FREE_TRIAL,
    });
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
    expect((await buyPremium(ACCOUNT)).status).toBe("refused");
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

  /* The app closed, or the phone offline, before our server heard of it: the trial has begun all the same, and turns into money. */
  it("owes a trial it confirms to whoever has the app open (lib/bought.ts), and never a renewal, a paid plan or one that is not on", async () => {
    const owedBy = async (how: "left from last time" | "handed over", body: Record<string, unknown>) => {
      told();
      store.clear();
      resetStoreForTests();
      answers = [{ status: 200, body }];
      h.state.unfinished = how === "left from last time" ? [h.tx("2000000009")] : [];
      startStore();
      for (let i = 0; i < 10; i++) await flush();
      if (how === "handed over") h.state.listener?.(h.tx("2000000011"));
      for (let i = 0; i < 10; i++) await flush();
      return bought()?.out ?? null;
    };
    for (const how of ["left from last time", "handed over"] as const) {
      expect(await owedBy(how, { premium: true, trial: FREE_TRIAL }), how).toEqual({ status: "on", trial: FREE_TRIAL });
      expect(await owedBy(how, { premium: true, trial: { ...FREE_TRIAL, offer: "none" } }), how).toBeNull();
      expect(await owedBy(how, { premium: true }), how).toBeNull();
      expect(await owedBy(how, { premium: false, trial: FREE_TRIAL }), how).toBeNull();
    }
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

/* Premium's three plans (lib/premium-plans.ts; Timothy, 17 Dec). */
describe("three plans: yearly, monthly, weekly", () => {
  const YEARLY = "com.speakethos.app.premium.yearly";
  const WEEKLY = "com.speakethos.app.premium.weekly";

  it("one list, shared with the server, in the sheet's order", async () => {
    const { PREMIUM_PRODUCT_IDS } = await import("./native-store");
    const { APPLE_PRODUCTS } = await import("./apple-plan");
    expect(PREMIUM_PRODUCT_IDS).toEqual([YEARLY, PREMIUM_PRODUCT_ID, WEEKLY]);
    expect(APPLE_PRODUCTS).toBe(PREMIUM_PRODUCT_IDS);
    expect(PREMIUM_PRODUCT_ID).toBe(`${APP_SCHEME}.premium.monthly`);
  });

  it("premiumOrder sorts StoreKit's answer into the sheet's order and drops anything not Premium's", async () => {
    const { premiumOrder } = await import("./native-store");
    const p = (id: string) => ({ id, title: "", displayPrice: "x", price: 1, currencyCode: "AUD", period: null, intro: null, introEligibility: 0 as const });
    expect(premiumOrder([p(WEEKLY), p("other"), p(PREMIUM_PRODUCT_ID), p(YEARLY), p(WEEKLY)]).map((x) => x.id)).toEqual([YEARLY, PREMIUM_PRODUCT_ID, WEEKLY]);
  });

  it("buyPremium buys the plan it is handed, monthly when handed none (v1's sheet)", async () => {
    await buyPremium(ACCOUNT, YEARLY);
    await buyPremium(ACCOUNT, WEEKLY);
    await buyPremium(ACCOUNT);
    const bought = h.calls.filter((c) => c.method === "purchaseProduct").map((c) => (c.options as { productIdentifier: string }).productIdentifier);
    expect(bought).toEqual([YEARLY, WEEKLY, PREMIUM_PRODUCT_ID]);
  });

  it("buyPremium refuses an id that isn't Premium's before StoreKit is asked", async () => {
    expect(await buyPremium(ACCOUNT, "com.speakethos.app.coins")).toEqual({ status: "failed", message: "not a Premium product" });
    expect(methods()).not.toContain("purchaseProduct");
  });

  it("Restore sends every Premium plan the Apple Account holds, and nothing else", async () => {
    h.state.owned = [h.tx("1", { productIdentifier: YEARLY }), h.tx("2", { productIdentifier: WEEKLY }), h.tx("3", { productIdentifier: "com.other.app.thing" })];
    expect(await restorePlan()).toEqual({ status: "on" });
    expect(posted[0].body.transactions).toEqual(["jws.1", "jws.2"]);
  });

  it("premiumIntroPeriod reads the group's one offer off whichever plan carries it, asking for all three", async () => {
    const TWO_WEEKS = { price: 0, priceString: "A$0.00", paymentMode: 0, numberOfPeriods: 1, subscriptionPeriod: { numberOfUnits: 2, unit: 1 } };
    h.plugin.getProducts.mockImplementationOnce(async (o: unknown) => {
      h.calls.push({ method: "getProducts", options: o });
      return {
        products: [
          { identifier: WEEKLY, title: "Ethos Premium", priceString: "A$4.99", price: 4.99, currencyCode: "AUD", subscriptionPeriod: { numberOfUnits: 1, unit: 1 }, introductoryPrice: TWO_WEEKS, introEligibility: 2 },
          { identifier: YEARLY, title: "Ethos Premium", priceString: "A$79.99", price: 79.99, currencyCode: "AUD", subscriptionPeriod: { numberOfUnits: 1, unit: 3 }, introductoryPrice: TWO_WEEKS, introEligibility: 2 },
        ],
      } as never;
    });
    expect(await premiumIntroPeriod()).toEqual({ unit: "week", count: 2 });
    const asked = h.calls.find((c) => c.method === "getProducts")?.options as { productIdentifiers: string[] };
    expect(asked.productIdentifiers).toEqual([YEARLY, PREMIUM_PRODUCT_ID, WEEKLY]);
  });
});
