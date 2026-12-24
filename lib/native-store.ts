/**
 * The App Store, from the page (plan C1, C2, C15; design.md A3, A4, A10).
 *
 * Inside the iPhone app Premium is bought through Apple's in-app
 * purchase, on @capgo/native-purchases (its plugin is `NativePurchases`
 * on the bridge). This file is the page's only way to it, so the paywall,
 * Settings, Plan and the shell (lib/native-shell.ts) never touch the
 * plugin themselves.
 *
 *   - The plugin is imported dynamically, inside the app only, as
 *     lib/native-oauth.ts is, so a browser downloads no native code; and
 *     only on a build that carries it (`storeAvailable`: the bridge lists
 *     its class), so builds 5.1 and 7 on TestFlight, which have none,
 *     never draw a purchase they cannot make (C7).
 *   - A purchase is made with the account's id as the transaction's
 *     `appAccountToken` (a Supabase id is a UUID), so the server binds it
 *     to the account that bought it.
 *   - A purchased transaction is finished only after
 *     /api/billing/apple/verify has answered 200 (capacitor.config.ts sets
 *     `autoFinishTransactions` off), so one the server never heard of
 *     (offline, a 503) stays unfinished and is sent again by the shell on
 *     the next start (`startStore`, StoreKit's unfinished list). A 409
 *     (the plan is another Ethos account's) also stays unfinished, so
 *     signing in to the account that owns it confirms it then. A 422 is
 *     finished: nothing it carries is Premium, and it would come back on
 *     every start.
 *   - `restore()` (AppStore.sync, which can ask for the Apple Account
 *     password) runs only from a Restore tap, the paywall's and Settings,
 *     Plan's. The shell's start and its once-a-day check read
 *     `entitlements()` (Transaction.currentEntitlements), which asks for
 *     nothing.
 *   - Paywall v2 (docs/paywall-v2/plan.md, 4.4, 5.2, 5.3): a product
 *     carries StoreKit's introductory offer and this Apple Account's
 *     eligibility for it, and the server's 200 carries what it read of the
 *     newest transaction (`trial`), which a purchase and a restore hand on.
 *     Whether to show a trial is lib/trial.ts's question; v1 reads none of it.
 *   - Nothing here throws: a missing plugin, an old build, the store's
 *     refusal or the server's is an answer.
 */
import type { NativePurchasesPlugin, PURCHASE_TYPE, Transaction as CapgoTransaction } from "@capgo/native-purchases";
import { owe } from "./bought";
import { forgetProfile } from "./held";
import { PREMIUM_MONTHLY, PREMIUM_PRODUCT_IDS, isPremiumProduct } from "./premium-plans";
import { withTimeout } from "./load";
import { isNativeApp, nativePlatform } from "./native";
import { phoneStore } from "./store";
import { supabaseBrowser } from "./supabase-browser";

/** Premium, monthly: the plan v1's sheet sells, and `buyPremium`'s default (App Store Connect, the "Premium" group). */
export const PREMIUM_PRODUCT_ID = PREMIUM_MONTHLY;

/** Premium's three plans, yearly, monthly, weekly (lib/premium-plans.ts): the server's `APPLE_PRODUCTS` too. */
export { PREMIUM_PRODUCT_IDS };

/** The capgo plugin's name on the bridge (`registerPlugin("NativePurchases")`). */
export const STORE_PLUGIN = "NativePurchases";

/** Capgo's subscription type ("subs"). Android reads it; iOS ignores it. Said as the string so no enum is loaded. */
const SUBS = "subs" as PURCHASE_TYPE;

/** No store here: the web, a build without the plugin, or fallback B. */
type StoreUnavailable = { status: "unavailable" };

/** The store answered with an error. `message` is for the log, never shown as it is. */
type StoreFailed = { status: "failed"; message: string };

/**
 * A subscription's introductory offer as StoreKit describes it (paywall v2
 * plan, 4.4 and 5.2; capgo's `introductoryPrice`). A free trial is price
 * 0 with the person eligible; `paymentMode` is kept but never trusted,
 * because capgo's numbering and StoreKit 1's disagree, so the price
 * decides (plan R5).
 */
export interface StoreIntroOffer {
  /** The offer's price: 0 for a free trial. */
  price: number;
  /** StoreKit's formatting of it. Never shown: a trial is said in words, never as "0.00". */
  priceString: string;
  /** capgo's payment mode (0 free trial, 1 pay up front, 2 pay as you go, as its iOS mapping numbers them). Recorded, never trusted. */
  paymentMode: number;
  /** How many periods the offer runs (1 for a one-week trial). */
  periods: number;
  /** One period's length: 1 week for Ethos's trial. */
  period: { unit: "day" | "week" | "month" | "year"; count: number };
}

/**
 * Whether this Apple Account may take the product's introductory offer,
 * StoreKit's `isEligibleForIntroOffer` as capgo reports it: 0 unknown,
 * 1 ineligible, 2 eligible. iOS sets it only on a product that has an
 * offer; it belongs to the Apple Account, never the Ethos account, so the
 * server is never asked (plan 4.4).
 */
type IntroEligibility = 0 | 1 | 2;

/** A product as StoreKit describes it. Prices are StoreKit's, never lib/pricing.ts's. */
export interface StoreProduct {
  id: string;
  /** StoreKit's display name ("Ethos Premium"). */
  title: string;
  /** The price in the shopper's storefront, formatted by StoreKit ("A$12.99"): the sheet's largest figure. */
  displayPrice: string;
  price: number;
  currencyCode: string;
  /** The renewal period, ISO 8601 ("P1M"), or null when StoreKit gives none. */
  period: string | null;
  /** The introductory offer on the product, or null with none (paywall v2, WP1). v1's sheet never reads it. */
  intro: StoreIntroOffer | null;
  /** StoreKit's answer on the offer for this Apple Account; 0 when it gave none. */
  introEligibility: IntroEligibility;
}

/** A transaction, as the page hands it to the server. */
export interface StoreTransaction {
  transactionId: string;
  productId: string;
  /** StoreKit 2's signed transaction (`jwsRepresentation`): what /api/billing/apple/verify takes. */
  jws: string;
  /** The account id the purchase was made for, or null on one made without it. */
  appAccountToken: string | null;
  /*
   * What the phone's own entitlement says (capgo's iOS transaction,
   * TransactionHelpers.swift), for the trial reminder's re-check
   * (paywall v2, WP3). The server never takes these: it reads the signed
   * payload. Absent where capgo gives none.
   */
  /** When the current period ends, ISO 8601: a trial's last moment, or the paid month's. */
  expirationDate?: string;
  /** When this transaction was bought, ISO 8601. */
  purchaseDate?: string;
  /** True once auto-renew is off; null when StoreKit could not say, which never cancels anything. */
  willCancel?: boolean | null;
  /** "Production", "Sandbox" or "Xcode": sandbox and TestFlight run periods in minutes. */
  environment?: string;
}

/**
 * What the server read off the newest verified Premium transaction in a
 * verify (paywall v2 plan, 5.3): whether it was a free trial, and its
 * dates as Apple signed them. From the verified JWS, never from what the
 * sheet showed before purchase, so "You're in" says a trial only when
 * there was one.
 */
export interface TrialFacts {
  /** "free_trial" for an introductory free trial (offerType 1, offerDiscountType FREE_TRIAL); "none" for anything else. */
  offer: "free_trial" | "none";
  /** The transaction's expiresDate, ISO 8601, or null when it carried none. */
  expiresAt: string | null;
  /** Its purchaseDate, ISO 8601, or null. */
  purchasedAt: string | null;
  /** The offer's period, ISO 8601 ("P1W"), or null outside an offer. */
  offerPeriod: string | null;
  /** Apple's environment: sandbox and TestFlight shorten periods, so dates there are recomputed (plan 4.1). */
  environment: "Production" | "Sandbox";
}

type ProductsResult = { status: "ok"; products: StoreProduct[] } | StoreFailed | StoreUnavailable;

type PurchaseResult =
  | { status: "purchased"; transaction: StoreTransaction }
  /** Ask to Buy, or a bank's check: it arrives later through `onTransaction`. */
  | { status: "pending" }
  | { status: "cancelled" }
  | StoreFailed
  | StoreUnavailable;

type FinishResult = { status: "finished" } | StoreFailed | StoreUnavailable;

/** The Apple Account's current entitlements, verified on the phone (the server verifies again). */
type EntitlementsResult = { status: "ok"; transactions: StoreTransaction[] } | StoreFailed | StoreUnavailable;

type ManageResult = { status: "shown" } | StoreFailed | StoreUnavailable;

const unavailable = (): StoreUnavailable => ({ status: "unavailable" });
const failed = (e: unknown): StoreFailed => ({ status: "failed", message: messageOf(e) });

function messageOf(e: unknown): string {
  if (typeof e === "string") return e;
  const m = (e as { message?: unknown } | null)?.message;
  return typeof m === "string" && m ? m : "store error";
}

/* ---- the plugin ---------------------------------------------------------- */

type BridgeWithHeaders = {
  Capacitor?: {
    PluginHeaders?: { name?: string }[];
    isPluginAvailable?: (name: string) => boolean;
  };
};

/** Whether the bridge this page runs under carries `name`'s native class. */
function bridgeHas(name: string, w: unknown): boolean {
  try {
    const cap = (w as BridgeWithHeaders | null | undefined)?.Capacitor;
    if (Array.isArray(cap?.PluginHeaders)) return cap.PluginHeaders.some((h) => h?.name === name);
    return cap?.isPluginAvailable?.(name) === true;
  } catch {
    return false;
  }
}

/**
 * Whether this page can buy: inside the iPhone app, on a build whose
 * bridge carries the store plugin. Read after mount, never during render.
 * Fallback B (lib/app-money.ts `premiumOffered`) is the paywall's and
 * Settings' own question, asked beside this one.
 */
export function storeAvailable(w?: unknown): boolean {
  const host = w === undefined ? (typeof window === "undefined" ? null : window) : w;
  if (!host) return false;
  const bridge = host as Parameters<typeof isNativeApp>[0];
  return isNativeApp(bridge) && nativePlatform(bridge) === "ios" && bridgeHas(STORE_PLUGIN, host);
}

/*
 * Held in a box, never handed to a promise bare: a Capacitor plugin is a
 * proxy that answers every property, `then` included, so a promise
 * resolved with it calls `then` on the plugin and never settles
 * (lib/native-reminders.ts found it first).
 */
let loading: Promise<{ plugin: NativePurchasesPlugin } | null> | null = null;

function loadPlugin(): Promise<{ plugin: NativePurchasesPlugin } | null> {
  if (!storeAvailable()) return Promise.resolve(null);
  if (!loading) {
    loading = import("@capgo/native-purchases").then(
      (m) => ({ plugin: m.NativePurchases }),
      () => null
    );
  }
  return loading;
}

/** For tests: forget the loaded plugin. */
export function resetStoreForTests(): void {
  loading = null;
  introPeriodRead = null;
  introPeriodHeld = null;
  introListeners.clear();
  shellStarted = false;
  inFlight.clear();
}

type CapgoPeriod = { numberOfUnits?: number; unit?: number; unitString?: string };

/** StoreKit's Product.SubscriptionPeriod.Unit as capgo numbers it (StoreKitPayloadExtensions.swift): 0 day, 1 week, 2 month, 3 year. */
const PERIOD_UNITS = ["day", "week", "month", "year"] as const;

/** One period from capgo's shape, or null when its unit or count can't be read. */
export function periodOf(p: CapgoPeriod | null | undefined): StoreIntroOffer["period"] | null {
  if (!p || !Number.isInteger(p.numberOfUnits) || (p.numberOfUnits ?? 0) < 1) return null;
  const named = PERIOD_UNITS.find((u) => u === p.unitString);
  const unit = named ?? (typeof p.unit === "number" ? PERIOD_UNITS[p.unit] : undefined);
  return unit ? { unit, count: p.numberOfUnits as number } : null;
}

/** "P1M" from StoreKit's period, or null. */
export function isoPeriod(p: CapgoPeriod | null | undefined): string | null {
  const period = periodOf(p);
  return period ? `P${period.count}${period.unit[0].toUpperCase()}` : null;
}

/**
 * Capgo's `introductoryPrice` (Product+CapacitorPurchasesPlugin.swift,
 * from StoreKit's `subscription.introductoryOffer`), or null with none, or
 * with a price, period or count that can't be read: an offer we can't
 * describe is never sold as one (plan 4.1, Fallbacks).
 */
export function toIntroOffer(raw: unknown): StoreIntroOffer | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as { price?: unknown; priceString?: unknown; paymentMode?: unknown; numberOfPeriods?: unknown; subscriptionPeriod?: unknown };
  const price = typeof o.price === "number" || typeof o.price === "string" ? Number(o.price) : NaN;
  if (!Number.isFinite(price) || price < 0) return null;
  const periods = Number(o.numberOfPeriods);
  if (!Number.isInteger(periods) || periods < 1) return null;
  const period = periodOf(o.subscriptionPeriod as CapgoPeriod | null | undefined);
  if (!period) return null;
  const mode = Number(o.paymentMode);
  return {
    price,
    priceString: typeof o.priceString === "string" ? o.priceString : "",
    paymentMode: Number.isInteger(mode) ? mode : -1,
    periods,
    period,
  };
}

/** Capgo's `introEligibility` (IntroEligibilityMapper: 0 unknown, 1 ineligible, 2 eligible); anything else is unknown. */
function toIntroEligibility(raw: unknown): IntroEligibility {
  return raw === 1 || raw === 2 ? raw : 0;
}

/** Capgo's transaction, as the server takes it; null without a signed payload (nothing to verify). */
export function toStoreTransaction(t: Partial<CapgoTransaction> | null | undefined): StoreTransaction | null {
  if (!t || typeof t.transactionId !== "string" || !t.transactionId) return null;
  if (typeof t.jwsRepresentation !== "string" || !t.jwsRepresentation) return null;
  const tx: StoreTransaction = {
    transactionId: t.transactionId,
    productId: typeof t.productIdentifier === "string" ? t.productIdentifier : "",
    jws: t.jwsRepresentation,
    appAccountToken: typeof t.appAccountToken === "string" && t.appAccountToken ? t.appAccountToken.toLowerCase() : null,
  };
  // The phone's own view of the plan (TransactionHelpers.swift), kept for
  // the trial reminder's re-check. Never sent: the server reads the JWS.
  if (typeof t.expirationDate === "string" && t.expirationDate) tx.expirationDate = t.expirationDate;
  if (typeof t.purchaseDate === "string" && t.purchaseDate) tx.purchaseDate = t.purchaseDate;
  // capgo sends NSNull, read as null, when StoreKit couldn't say: kept as null, which never cancels.
  if (typeof t.willCancel === "boolean" || t.willCancel === null) tx.willCancel = t.willCancel;
  if (typeof t.environment === "string" && t.environment) tx.environment = t.environment;
  return tx;
}

const ISO_INSTANT = (v: unknown): v is string => typeof v === "string" && v.length > 0 && Number.isFinite(Date.parse(v));

/**
 * The verify route's `trial` (plan 5.3), or undefined when it sent none or
 * sent one that doesn't read: then the sheet says what v1 says, because
 * a trial is only ever said when the server read one.
 */
export function toTrialFacts(raw: unknown): TrialFacts | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const t = raw as Record<string, unknown>;
  if (t.offer !== "free_trial" && t.offer !== "none") return undefined;
  if (t.environment !== "Production" && t.environment !== "Sandbox") return undefined;
  const date = (v: unknown): string | null | undefined => (v === null || v === undefined ? null : ISO_INSTANT(v) ? v : undefined);
  const expiresAt = date(t.expiresAt);
  const purchasedAt = date(t.purchasedAt);
  if (expiresAt === undefined || purchasedAt === undefined) return undefined;
  const offerPeriod = typeof t.offerPeriod === "string" && t.offerPeriod ? t.offerPeriod : null;
  return { offer: t.offer, expiresAt, purchasedAt, offerPeriod, environment: t.environment };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Capgo rejects a purchase that did not complete with StoreKit's own
 * words (NativePurchasesPlugin+PurchaseHandling.swift): "User cancelled"
 * and "Transaction pending". Anything else is a failure.
 */
export function purchaseRefusal(e: unknown): PurchaseResult {
  const m = messageOf(e);
  if (/user cancel/i.test(m) || /cancelled|canceled/i.test(m)) return { status: "cancelled" };
  if (/pending/i.test(m)) return { status: "pending" };
  return { status: "failed", message: m };
}

/* ---- the calls ----------------------------------------------------------- */

/** The products for these ids, with StoreKit's prices. */
export async function products(ids: readonly string[]): Promise<ProductsResult> {
  const p = (await loadPlugin())?.plugin;
  if (!p) return unavailable();
  try {
    const { products: list } = await p.getProducts({ productIdentifiers: [...ids], productType: SUBS });
    return {
      status: "ok",
      products: (list ?? [])
        .filter((x) => typeof x?.identifier === "string" && typeof x.priceString === "string" && x.priceString)
        .map((x) => ({
          id: x.identifier,
          title: x.title ?? "",
          displayPrice: x.priceString,
          price: Number(x.price) || 0,
          currencyCode: x.currencyCode ?? "",
          period: isoPeriod(x.subscriptionPeriod),
          // Paywall v2 reads these (lib/trial.ts `trialOffer`); v1's sheet never does.
          intro: toIntroOffer(x.introductoryPrice),
          introEligibility: toIntroEligibility(x.introEligibility),
        })),
    };
  } catch (e) {
    return failed(e);
  }
}

let introPeriodRead: Promise<StoreIntroOffer["period"] | null> | null = null;
/** The period once StoreKit has said it, for the rest of the page load (`heldIntroPeriod`). */
let introPeriodHeld: StoreIntroOffer["period"] | null = null;
/** Plan surfaces still waiting for the period after their read gave up (`onIntroPeriod`). */
const introListeners = new Set<(period: StoreIntroOffer["period"]) => void>();

/**
 * How long a plan surface waits for StoreKit's period before Apple's own
 * end stands (#783): a Sandbox round trip often takes a second or more,
 * and a read that never answers must not hold the plan's skeleton for
 * the rest of the page load.
 */
export const INTRO_READ_TIMEOUT_MS = 4000;

/**
 * Premium's introductory offer period as StoreKit gives it to this phone,
 * or null (no store, no offer, a failed read, or no answer within `ms`).
 * Only for a free trial in Sandbox, whose App Store row holds Apple's
 * shortened end (a week in 3 minutes): the plan surfaces add this period
 * to the trial's start, as the sheet does (lib/trial.ts `rowTrialEnd`,
 * #779). The period is the product's, so it is there after the trial has
 * spent the eligibility.
 *
 * One read a page load. A null is asked again next time, and so is a
 * read that timed out: its cached promise is cleared, so a later mount
 * retries. An answer that lands after the timeout is still held for the
 * next page (`heldIntroPeriod`), and told to every surface still
 * listening (`onIntroPeriod`), so the page that gave up switches to the
 * customer's end when it lands (#791).
 */
export function premiumIntroPeriod(ms: number = INTRO_READ_TIMEOUT_MS): Promise<StoreIntroOffer["period"] | null> {
  if (introPeriodHeld) return Promise.resolve(introPeriodHeld);
  if (!introPeriodRead) {
    // One offer across the group: the first plan, in the sheet's order, that carries one.
    const asked = products(PREMIUM_PRODUCT_IDS).then(
      (r) => (r.status === "ok" ? (premiumOrder(r.products).find((p) => p.intro)?.intro?.period ?? null) : null),
      () => null
    );
    void asked.then((p) => {
      if (!p) return;
      introPeriodHeld = p;
      for (const hear of [...introListeners]) hear(p);
      introListeners.clear();
    });
    const read = withTimeout(asked, ms).catch(() => null);
    introPeriodRead = read;
    void read.then((p) => {
      if (!p && introPeriodRead === read) introPeriodRead = null;
    });
  }
  return introPeriodRead;
}

/**
 * The period, if StoreKit has already said it on this page load; null
 * otherwise. Read synchronously, so a plan surface mounted after the
 * first read (a move to You, then Settings) draws the customer's end in
 * its first frame instead of waiting on StoreKit again (lib/use-plan.ts).
 */
export function heldIntroPeriod(): StoreIntroOffer["period"] | null {
  return introPeriodHeld;
}

/**
 * Hear the period when StoreKit says it, however late (#791): a plan
 * surface whose read gave up at `INTRO_READ_TIMEOUT_MS` draws Apple's end
 * meanwhile, and switches to the customer's when the answer lands, with
 * no move to another page. Told at once when it is already held; a late
 * answer with no offer tells nobody, so Apple's end stands. Returns the
 * way to stop listening.
 */
export function onIntroPeriod(hear: (period: StoreIntroOffer["period"]) => void): () => void {
  if (introPeriodHeld) {
    hear(introPeriodHeld);
    return () => {};
  }
  introListeners.add(hear);
  return () => {
    introListeners.delete(hear);
  };
}

/** StoreKit's products in the sheet's order (yearly, monthly, weekly), anything not Premium's left out. */
export function premiumOrder(list: readonly StoreProduct[]): StoreProduct[] {
  return PREMIUM_PRODUCT_IDS.flatMap((id) => list.filter((p) => p.id === id).slice(0, 1));
}

/** Buy `productId` for the account `accountId` (its id is the transaction's `appAccountToken`). */
export async function purchase(productId: string, accountId: string): Promise<PurchaseResult> {
  if (!UUID.test(accountId)) return { status: "failed", message: "account id is not a UUID" };
  const p = (await loadPlugin())?.plugin;
  if (!p) return unavailable();
  try {
    const t = await p.purchaseProduct({
      productIdentifier: productId,
      productType: SUBS,
      appAccountToken: accountId.toLowerCase(),
      // Never finished by the plugin: only after the server's 200.
      autoAcknowledgePurchases: false,
    });
    const tx = toStoreTransaction(t);
    return tx ? { status: "purchased", transaction: tx } : { status: "failed", message: "no signed transaction" };
  } catch (e) {
    return purchaseRefusal(e);
  }
}

/** Finish a transaction, once the server has answered 200 for it. */
export async function finish(transactionId: string): Promise<FinishResult> {
  const p = (await loadPlugin())?.plugin;
  if (!p) return unavailable();
  try {
    await p.finishTransaction({ transactionId });
    return { status: "finished" };
  } catch (e) {
    return failed(e);
  }
}

/** The current entitlements, without asking for a password (the shell's start and the daily check). */
export async function entitlements(): Promise<EntitlementsResult> {
  const p = (await loadPlugin())?.plugin;
  if (!p) return unavailable();
  try {
    const { purchases } = await p.getPurchases({ productType: SUBS, onlyCurrentEntitlements: true });
    return { status: "ok", transactions: (purchases ?? []).map(toStoreTransaction).filter((t): t is StoreTransaction => !!t) };
  } catch (e) {
    return failed(e);
  }
}

/** The transactions StoreKit still holds unfinished: bought, never confirmed by the server. */
export async function unfinished(): Promise<EntitlementsResult> {
  const p = (await loadPlugin())?.plugin;
  if (!p) return unavailable();
  try {
    const { transactions } = await p.getUnfinishedTransactions();
    return { status: "ok", transactions: (transactions ?? []).map(toStoreTransaction).filter((t): t is StoreTransaction => !!t) };
  } catch (e) {
    return failed(e);
  }
}

/** Restore purchases: AppStore.sync, then the entitlements. Only ever from a Restore tap. */
export async function restore(): Promise<EntitlementsResult> {
  const p = (await loadPlugin())?.plugin;
  if (!p) return unavailable();
  try {
    await p.restorePurchases();
  } catch (e) {
    return failed(e);
  }
  return entitlements();
}

/** Apple's own subscriptions sheet, over the app. */
export async function manageSubscriptions(): Promise<ManageResult> {
  const p = (await loadPlugin())?.plugin;
  if (!p) return unavailable();
  try {
    await p.manageSubscriptions();
    return { status: "shown" };
  } catch (e) {
    return failed(e);
  }
}

/**
 * Hear every transaction StoreKit hands the app after the purchase call
 * (a renewal, an approved Ask to Buy, a purchase made while the page was
 * away). Answers the way to stop listening.
 */
export function onTransaction(cb: (transaction: StoreTransaction) => void): () => void {
  let stopped = false;
  let handle: { remove: () => Promise<void> } | null = null;
  void loadPlugin().then(async (box) => {
    if (!box || stopped) return;
    try {
      const h = await box.plugin.addListener("transactionUpdated", (t) => {
        const tx = toStoreTransaction(t);
        if (tx && !stopped) cb(tx);
      });
      if (stopped) void h.remove().catch(() => {});
      else handle = h;
    } catch {
      /* A build whose plugin cannot listen: the start's unfinished list still catches them. */
    }
  });
  return () => {
    if (stopped) return;
    stopped = true;
    void handle?.remove().catch(() => {});
  };
}

/* ---- the server ---------------------------------------------------------- */

/** What /api/billing/apple/verify answered, as the page acts on it. */
type VerifyAnswer =
  /** Checked and kept: the account's Premium as the server now has it, and the trial facts the route answered (paywall v2; v1 ignores them). */
  | { status: "ok"; premium: boolean; trial?: TrialFacts }
  /** The plan is on another Ethos account (409); `account` its masked address. */
  | { status: "other"; account: string | null }
  /** No session, or an anonymous one: a plan needs an account. */
  | { status: "needsAccount" }
  /** Nothing sent was a verified Ethos purchase (422): never will be. */
  | { status: "refused" }
  /** A sandbox purchase on an account not meant to test with (422 `testOnly`). */
  | { status: "testOnly" }
  /** The server, Apple or the network didn't answer (0, 429, 5xx): try again later. */
  | { status: "retry"; error: string | null };

/** A request that has not answered by now is reported, not waited on. */
const VERIFY_TIMEOUT_MS = 25_000;

async function bearer(): Promise<string | null> {
  try {
    const db = supabaseBrowser();
    if (!db) return null;
    const { data } = await db.auth.getSession();
    const s = data.session;
    if (!s || s.user?.is_anonymous) return null;
    return s.access_token ?? null;
  } catch {
    return null;
  }
}

/** The signed-in account's id, or null with no session or an anonymous one. */
export async function accountId(): Promise<string | null> {
  try {
    const db = supabaseBrowser();
    if (!db) return null;
    const { data } = await db.auth.getSession();
    const u = data.session?.user;
    return u && !u.is_anonymous ? u.id : null;
  } catch {
    return null;
  }
}

/** Send StoreKit's signed transactions to the server, which checks them with Apple's root and binds them. */
export async function verifyTransactions(list: readonly StoreTransaction[]): Promise<VerifyAnswer> {
  const jws = [...new Set(list.map((t) => t.jws))].slice(0, 10);
  if (jws.length === 0) return { status: "refused" };
  const token = await bearer();
  if (!token) return { status: "needsAccount" };
  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), VERIFY_TIMEOUT_MS) : null;
  let res: Response;
  try {
    res = await fetch("/api/billing/apple/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ transactions: jws }),
      signal: controller?.signal,
    });
  } catch {
    return { status: "retry", error: null };
  } finally {
    if (timer) clearTimeout(timer);
  }
  const body = ((await res.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (res.ok) {
    const trial = toTrialFacts(body.trial);
    return trial ? { status: "ok", premium: body.premium === true, trial } : { status: "ok", premium: body.premium === true };
  }
  if (res.status === 409) return { status: "other", account: typeof body.otherAccount === "string" ? body.otherAccount : null };
  if (res.status === 401 || res.status === 403) return { status: "needsAccount" };
  if (res.status === 422 && body.testOnly === true) return { status: "testOnly" };
  if (res.status === 400 || res.status === 422) return { status: "refused" };
  // The route's own sentence for "couldn't confirm yet" (503) is written to be shown; anything else gets ours.
  return { status: "retry", error: res.status === 503 && typeof body.error === "string" ? body.error : null };
}

/* ---- the flows the screens run ------------------------------------------- */

/** What a purchase or a restore came to, as the paywall and Settings, Plan say it. */
export type PlanOutcome =
  /** Checked by the server: Premium is on this account; `trial` what the server read of the purchase (paywall v2; v1 ignores it). */
  | { status: "on"; trial?: TrialFacts }
  /** Restore: no running App Store plan on this Apple Account. */
  | { status: "none" }
  /** The plan is on another Ethos account (409). */
  | { status: "other"; account: string | null }
  | { status: "needsAccount" }
  /** Ask to Buy, or a bank's check: Premium comes when it is approved. */
  | { status: "pending" }
  | { status: "cancelled" }
  /** Bought, and not confirmed yet (offline, a 503): kept unfinished, and sent again on the next start. */
  | { status: "kept"; error: string | null }
  /**
   * Apple completed the purchase and the server refused the transaction
   * (400, 422): finished, so it is never sent again. Its own state (the
   * review of the premium-states round): never the payment-method line,
   * which is false here and would invite a second purchase. v1's sheet
   * reads it as failed, as it always has.
   */
  | { status: "refused" }
  /** The store refused or failed: nothing was bought. */
  | { status: "failed"; message: string }
  /** A test purchase, on an account the server doesn't give test Premium to. */
  | { status: "testOnly" }
  | StoreUnavailable;

/** Transactions whose verify is out now, so the shell's listener and the paywall never send one twice at once. */
const inFlight = new Set<string>();

/**
 * Verify, then finish what the server kept. Finished on a 200, and on a
 * 422 (it will never be Premium); kept on a 409, a missing session and a
 * failure to answer, so it comes back.
 */
async function confirm(list: readonly StoreTransaction[], finishable: ReadonlySet<string>): Promise<VerifyAnswer> {
  const fresh = list.filter((t) => !inFlight.has(t.transactionId));
  if (fresh.length === 0) return { status: "retry", error: null };
  for (const t of fresh) inFlight.add(t.transactionId);
  try {
    const answer = await verifyTransactions(fresh);
    if (answer.status === "ok" || answer.status === "refused" || answer.status === "testOnly") {
      for (const t of fresh) if (finishable.has(t.transactionId)) await finish(t.transactionId);
    }
    return answer;
  } finally {
    for (const t of fresh) inFlight.delete(t.transactionId);
  }
}

/**
 * Buy Premium for the signed-in account: StoreKit's sheet, then the
 * server, then finish. `productId` is one of Premium's plans (v1's sheet
 * passes none: monthly); any other id is refused before StoreKit is asked.
 */
export async function buyPremium(account: string, productId: string = PREMIUM_PRODUCT_ID): Promise<PlanOutcome> {
  if (!isPremiumProduct(productId)) return { status: "failed", message: "not a Premium product" };
  const bought = await purchase(productId, account);
  if (bought.status !== "purchased") return bought;
  const tx = bought.transaction;
  const answer = await confirm([tx], new Set([tx.transactionId]));
  // The server's reading of the purchase rides along; v1's sheet reads only the status.
  if (answer.status === "ok") return answer.trial ? { status: "on", trial: answer.trial } : { status: "on" };
  if (answer.status === "other") return { status: "other", account: answer.account };
  if (answer.status === "needsAccount") return { status: "needsAccount" };
  if (answer.status === "refused") return { status: "refused" };
  if (answer.status === "testOnly") return answer;
  return { status: "kept", error: answer.error };
}

/**
 * Restore purchases, from a tap: Apple's sync (it may ask for the Apple
 * Account's password), then every current entitlement and every
 * unfinished transaction to the server. Between two guest accounts the
 * server moves the plan to this one (C15); a real account's plan stays
 * where it is and the answer names it.
 */
export async function restorePlan(): Promise<PlanOutcome> {
  if (!(await accountId())) return { status: "needsAccount" };
  const synced = await restore();
  if (synced.status === "unavailable") return synced;
  if (synced.status === "failed") {
    return purchaseRefusal(synced.message).status === "cancelled"
      ? { status: "cancelled" }
      : { status: "failed", message: synced.message };
  }
  const open = await unfinished();
  const openIds = new Set(open.status === "ok" ? open.transactions.map((t) => t.transactionId) : []);
  const all = [...synced.transactions, ...(open.status === "ok" ? open.transactions : [])];
  const byId = new Map(all.map((t) => [t.transactionId, t]));
  const list = [...byId.values()].filter((t) => t.productId === "" || isPremiumProduct(t.productId));
  if (list.length === 0) return { status: "none" };
  const answer = await confirm(list, openIds);
  if (answer.status === "ok") {
    if (!answer.premium) return { status: "none" };
    return answer.trial ? { status: "on", trial: answer.trial } : { status: "on" };
  }
  if (answer.status === "other") return { status: "other", account: answer.account };
  if (answer.status === "needsAccount") return { status: "needsAccount" };
  if (answer.status === "refused") return { status: "none" };
  if (answer.status === "testOnly") return answer;
  return { status: "kept", error: answer.error };
}

/* ---- the shell's part ------------------------------------------------------ */

/** The device's last daily check, as a local date. A convenience, never state anyone relies on. */
const DAILY_KEY = "ethos.store.checked";

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const readDaily = (): string | null => phoneStore.getItem(DAILY_KEY);

/** Where nothing is kept, the check runs again next start, which costs one request. */
const writeDaily = (v: string): void => phoneStore.setItem(DAILY_KEY, v);

/** Told when the server confirmed a purchase the page didn't start (a renewal, Ask to Buy, last time's). */
export const STORE_CONFIRMED_EVENT = "ethos:store-confirmed";

let shellStarted = false;

/**
 * Started once per page by the shell (lib/native-shell.ts):
 *   - every transaction StoreKit hands over from now on is confirmed and
 *     finished (`transactionUpdated`): capgo's own listener starts with
 *     the app, before any page, so the page also asks
 *   - StoreKit's unfinished list once: a purchase whose confirm never
 *     reached the server (offline, a 503, the app closed) is confirmed now;
 *   - once a day per device, the account's own current entitlement goes
 *     to the server, which heals a lost notification before the 3-day
 *     backstop runs out (design.md A4 step 7). Only a transaction made
 *     for this account: moving a plan between accounts waits for a
 *     Restore tap.
 * Never `restore()`: that can ask for a password, and only a tap may.
 */
export function startStore(): void {
  if (shellStarted || !storeAvailable()) return;
  shellStarted = true;
  const told = (trial?: TrialFacts) => {
    // The profile's Premium moved: the next read asks the server again.
    forgetProfile();
    // A trial is a first purchase and never a renewal: it has just begun, and
    // this phone has not said so (lib/bought.ts).
    if (trial?.offer === "free_trial") owe({ status: "on", trial });
    try {
      window.dispatchEvent(new Event(STORE_CONFIRMED_EVENT));
    } catch {}
  };
  onTransaction((tx) => {
    void accountId().then(async (me) => {
      if (!me) return;
      const a = await confirm([tx], new Set([tx.transactionId]));
      if (a.status === "ok") told(a.premium ? a.trial : undefined);
    });
  });
  void (async () => {
    const me = await accountId();
    if (!me) return;
    const open = await unfinished();
    if (open.status === "ok" && open.transactions.length > 0) {
      const ids = new Set(open.transactions.map((t) => t.transactionId));
      const a = await confirm(open.transactions, ids);
      if (a.status === "ok") told(a.premium ? a.trial : undefined);
    }
    const day = today();
    if (readDaily() === day) return;
    const now = await entitlements();
    if (now.status !== "ok") return;
    const mine = now.transactions.filter((t) => t.appAccountToken === me.toLowerCase());
    if (mine.length > 0) {
      const a = await verifyTransactions(mine);
      if (a.status === "retry") return;
    }
    writeDaily(day);
  })();
}
