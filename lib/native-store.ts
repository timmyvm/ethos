/**
 * The App Store, from the page (plan C1, C2; design.md A3, A4, A10).
 *
 * Inside the iPhone app Premium is bought through Apple's in-app
 * purchase, on @capgo/native-purchases (its plugin is `NativePurchases`
 * on the bridge). This file is the page's only way to it, so the paywall,
 * Settings, Plan and the shell (lib/native-shell.ts) never touch the
 * plugin themselves.
 *
 * This is the contract, ahead of the code (Wave 0): every call answers
 * `{ status: "unavailable" }` and `storeAvailable()` is false, so no
 * purchase UI shows anywhere yet (C7: purchase UI shows only where
 * `storeAvailable()` is true). C1 fills it in, with these signatures:
 *
 *   - imported dynamically, inside the app only, as lib/native-oauth.ts
 *     is, and the plugin too, so a browser downloads no native code;
 *   - `purchase` is made with the account's id as the transaction's
 *     `appAccountToken` (a Supabase id is a UUID);
 *   - a purchased transaction is finished only after
 *     /api/billing/apple/verify has answered 200 (`autoFinishTransactions`
 *     off), so one the server never heard of comes back on the next start;
 *   - `restore()` (AppStore.sync, which can ask for the Apple Account
 *     password) runs only from a Restore tap, never from the shell or the
 *     daily check, which read `entitlements()`;
 *   - nothing here throws: a missing plugin, an old build or a refusal
 *     is an answer.
 */

/** The one product: Premium, monthly (App Store Connect, the "Premium" group). */
export const PREMIUM_PRODUCT_ID = "com.speakethos.app.premium.monthly";

/** The capgo plugin's name on the bridge (`registerPlugin("NativePurchases")`). */
export const STORE_PLUGIN = "NativePurchases";

/** No store here: the web, a build without the plugin, or not yet built (this stub). */
export type StoreUnavailable = { status: "unavailable" };

/** The store answered with an error. `message` is for the log, never shown as it is. */
export type StoreFailed = { status: "failed"; message: string };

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
}

/** A transaction, as the page hands it to the server. */
export interface StoreTransaction {
  transactionId: string;
  productId: string;
  /** StoreKit 2's signed transaction (`jwsRepresentation`): what /api/billing/apple/verify takes. */
  jws: string;
  /** The account id the purchase was made for, or null on one made without it. */
  appAccountToken: string | null;
}

export type ProductsResult = { status: "ok"; products: StoreProduct[] } | StoreFailed | StoreUnavailable;

export type PurchaseResult =
  | { status: "purchased"; transaction: StoreTransaction }
  /** Ask to Buy, or a bank's check: it arrives later through `onTransaction`. */
  | { status: "pending" }
  | { status: "cancelled" }
  | StoreFailed
  | StoreUnavailable;

export type FinishResult = { status: "finished" } | StoreFailed | StoreUnavailable;

/** The Apple Account's current entitlements, verified on the phone (the server verifies again). */
export type EntitlementsResult = { status: "ok"; transactions: StoreTransaction[] } | StoreFailed | StoreUnavailable;

export type ManageResult = { status: "shown" } | StoreFailed | StoreUnavailable;

const unavailable = (): StoreUnavailable => ({ status: "unavailable" });

/**
 * Whether this page can buy: inside the app, on a build that carries the
 * store plugin. Read after mount, never during render.
 */
export function storeAvailable(): boolean {
  return false;
}

/** The products for these ids, with StoreKit's prices. */
export async function products(ids: readonly string[]): Promise<ProductsResult> {
  return unavailable();
}

/** Buy `productId` for the account `accountId` (its id is the transaction's `appAccountToken`). */
export async function purchase(productId: string, accountId: string): Promise<PurchaseResult> {
  return unavailable();
}

/** Finish a transaction, once the server has answered 200 for it. */
export async function finish(transactionId: string): Promise<FinishResult> {
  return unavailable();
}

/** Restore purchases: AppStore.sync, then the entitlements. Only ever from a Restore tap. */
export async function restore(): Promise<EntitlementsResult> {
  return unavailable();
}

/** The current entitlements, without asking for a password (the daily check). */
export async function entitlements(): Promise<EntitlementsResult> {
  return unavailable();
}

/** Apple's own subscriptions sheet, over the app. */
export async function manageSubscriptions(): Promise<ManageResult> {
  return unavailable();
}

/**
 * Hear every transaction StoreKit hands the app after the purchase call
 * (a renewal, an approved Ask to Buy, one left unfinished last time).
 * Answers the way to stop listening. Started by the shell at launch.
 */
export function onTransaction(cb: (transaction: StoreTransaction) => void): () => void {
  return () => {};
}
