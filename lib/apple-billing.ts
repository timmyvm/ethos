/**
 * Premium bought through the App Store: the server half (plan 3.2 S;
 * design.md A5 to A9).
 *
 * Two doors, one sync:
 *   - POST /api/billing/apple/verify: the phone hands over StoreKit 2's
 *     signed transactions (a purchase, a renewal it heard about, Restore,
 *     the daily entitlement check). `verifyForAccount` binds each one to
 *     the caller's account and syncs it.
 *   - POST /api/billing/apple/notify: App Store Server Notifications V2.
 *     `handleNotification` finds the row (or the account the purchase was
 *     made for) and syncs it. No session: the JWS chain to Apple's root is
 *     the authentication.
 *
 * Everything Apple sends is signed (a JWS whose header carries Apple's
 * chain), and it verifies offline against Apple Root CA - G3
 * (lib/apple-roots) with Apple's own library, so the server needs no key
 * to grant Premium. The In-App Purchase key (APPLE_IAP_KEY_ID,
 * APPLE_IAP_ISSUER_ID, APPLE_IAP_KEY_P8) adds two calls when it is set:
 * Get All Subscription Statuses, which reads Apple's current truth on a
 * verify, and Set App Account Token, which writes the account onto a
 * purchase that names none or names another (a moved plan). Without it
 * both are skipped and the log says so; nothing else changes.
 *
 * Production and sandbox: every check runs with the production verifier
 * first, then the sandbox one when Apple's data says it is the sandbox's.
 * App Review and TestFlight buy in the sandbox against this same server
 * (developer.apple.com/documentation/storekit/validating-receipts-with-the-app-store),
 * so sandbox purchases are accepted here; their rows say Sandbox.
 *
 * Binding (plan 3.2 S, C15). A purchase is made with the account's id as
 * its `appAccountToken` (lib/native-store.ts). When the row, or else the
 * token, names someone other than the caller:
 *   - nobody (no token: an offer code redeemed in the App Store; or an
 *     account that is gone, a guest wiped at sign-out or a deleted one):
 *     it binds to the caller;
 *   - a guest account (docs/guest-login.md): the plan moves to the
 *     caller. A reviewer who buys on the iPhone's guest account and taps
 *     Restore on the iPad's ends with one plan, on the iPad;
 *   - any other account: 409, with that account's address masked
 *     ("t•••@gmail.com"), and nothing moves (#383: one account, one plan).
 *     Except a new purchase: once that account's plan has ended, the same
 *     Apple Account can subscribe again on another Ethos account, and
 *     Apple keeps the original transaction id. A transaction the person
 *     bought (Apple's `transactionReason` PURCHASE, never a renewal) for
 *     the caller, at a moment the row's plan had ended, binds to the
 *     caller (review fix F1: StoreKit charged for it).
 *
 * Sandbox plans give Premium only on accounts meant to test with
 * (lib/apple-sandbox.ts): a sandbox purchase is free.
 *
 * The rows keep facts with the date Apple signed them, and the status is
 * worked out from the facts (lib/apple-plan.ts), so a notification that
 * comes twice, late or out of order lands on the same row. After each
 * sync the account's Premium is written through lib/billing.ts's
 * cross-source writer, which hands Premium to a Stripe plan still
 * running when the App Store's ends, and back.
 *
 * The free trial (paywall v2 plan 5.3). Whether a purchase was a free
 * trial is read here, from what Apple signed (offerType 1, the
 * introductory offer, with offerDiscountType FREE_TRIAL), never from what
 * the sheet showed before purchase. The verify answers it as `trial`, and
 * the row keeps three facts from migration 0043: `in_trial` follows the
 * latest transaction, `trial_started_at` is set once, and
 * `cancelled_in_trial_at` is set when auto-renew goes off during one.
 * A database before 0043 has none of the three: the write goes again
 * without them, once a process, and everything else holds (the deploy
 * order in plan 5.3 keeps that from happening in production).
 *
 * The log: one `apple.verify` line per verify and one `apple.notify` line
 * per notification, with a short hash of the original transaction id
 * (`ref`), the offer (`free_trial` or `none`) and nothing personal: no
 * account id, no address.
 */

import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  AppStoreServerAPIClient,
  Environment,
  SignedDataVerifier,
  VerificationException,
  VerificationStatus,
  type JWSRenewalInfoDecodedPayload,
  type JWSTransactionDecodedPayload,
  type ResponseBodyV2DecodedPayload,
} from "@apple/app-store-server-library";
import {
  APPLE_APP_APPLE_ID,
  APPLE_BUNDLE_ID,
  APPLE_PRODUCTS,
  APPLE_TRIAL_COLUMNS,
  appleEntitledUntil,
  appleEntitlement,
  appleStatusAt,
  currentAppleRow,
  maskEmail,
  missingTrialColumn,
  type AppleEnvironment,
  type AppleStatus,
  type AppleSubscriptionRow,
} from "./apple-plan";
import { appleRootCertificates } from "./apple-roots";
import { rowsThatCount, sandboxGrant, type SandboxGrant } from "./apple-sandbox";
import { pemFromEnv } from "./apple-siwa";
import { writePaidPremium } from "./billing";
import { isGuestAccount } from "./guest-address";
import type { TrialFacts } from "./native-store";

// ---------------------------------------------------------------------
// Errors

/** Apple's data was checked and refused: a bad signature, another app's, not Premium. */
export class AppleRefused extends Error {
  constructor(message: string, readonly reason: string) {
    super(message);
    this.name = "AppleRefused";
  }
}

/** Could not be checked now (Apple's revocation check, the database): ask again later. */
export class AppleRetry extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppleRetry";
  }
}

function refusedOrRetry(e: unknown, what: string): Error {
  if (e instanceof VerificationException) {
    if (e.status === VerificationStatus.RETRYABLE_VERIFICATION_FAILURE) {
      return new AppleRetry(`${what}: Apple's revocation check didn't answer`);
    }
    return new AppleRefused(`${what} didn't verify`, VerificationStatus[e.status] ?? String(e.status));
  }
  return e instanceof Error ? e : new Error(String(e));
}

// ---------------------------------------------------------------------
// Verifying Apple's signed data

export interface AppleVerifier {
  transaction(jws: string): Promise<JWSTransactionDecodedPayload>;
  renewal(jws: string): Promise<JWSRenewalInfoDecodedPayload>;
  notification(signedPayload: string): Promise<ResponseBodyV2DecodedPayload>;
}

/** Statuses that mean "this is the other environment's data", where the sandbox's verifier gets its turn. */
const OTHER_ENVIRONMENT: readonly VerificationStatus[] = [
  VerificationStatus.INVALID_ENVIRONMENT,
  // A sandbox notification may carry no appAppleId, which the production
  // verifier reads as another app's.
  VerificationStatus.INVALID_APP_IDENTIFIER,
];

/**
 * Apple's verifier for production and the sandbox, over `roots`. With
 * `online` it also asks Apple whether a certificate was revoked and checks
 * dates against the clock (Apple's recommended setting); without it, the
 * dates are checked against the data's own signing date (tests, with a
 * local chain). The production verifier is built with the app's Apple ID
 * (C16): the library throws without it.
 */
export function appleVerifier(roots: Buffer[], online: boolean): AppleVerifier {
  const production = new SignedDataVerifier(
    roots,
    online,
    Environment.PRODUCTION,
    APPLE_BUNDLE_ID,
    APPLE_APP_APPLE_ID
  );
  const sandbox = new SignedDataVerifier(roots, online, Environment.SANDBOX, APPLE_BUNDLE_ID);
  async function either<T>(run: (v: SignedDataVerifier) => Promise<T>): Promise<T> {
    try {
      return await run(production);
    } catch (e) {
      if (!(e instanceof VerificationException) || !OTHER_ENVIRONMENT.includes(e.status)) throw e;
      try {
        return await run(sandbox);
      } catch (e2) {
        // Neither environment's: the production verifier's reason is the one to tell.
        if (e2 instanceof VerificationException && OTHER_ENVIRONMENT.includes(e2.status)) throw e;
        throw e2;
      }
    }
  }
  return {
    transaction: (jws) => either((v) => v.verifyAndDecodeTransaction(jws)),
    renewal: (jws) => either((v) => v.verifyAndDecodeRenewalInfo(jws)),
    notification: (payload) => either((v) => v.verifyAndDecodeNotification(payload)),
  };
}

let sharedVerifier: AppleVerifier | null = null;

/** The server's verifier: Apple's root, online checks. Kept between requests, so its revocation answers are cached. */
export function defaultAppleVerifier(): AppleVerifier {
  sharedVerifier ??= appleVerifier(appleRootCertificates(), true);
  return sharedVerifier;
}

// ---------------------------------------------------------------------
// The App Store Server API (only with the In-App Purchase key)

export interface AppleApi {
  /** The subscription's latest signed transaction and renewal info (Get All Subscription Statuses). */
  latest(originalTransactionId: string): Promise<{ transaction: string | null; renewal: string | null }>;
  /** Write the account onto the purchase (Set App Account Token). */
  setAppAccountToken(originalTransactionId: string, accountId: string): Promise<void>;
}

interface ApiKey {
  keyId: string;
  issuerId: string;
  privateKey: string;
}

function apiKey(): ApiKey | null {
  const keyId = process.env.APPLE_IAP_KEY_ID?.trim();
  const issuerId = process.env.APPLE_IAP_ISSUER_ID?.trim();
  const privateKey = pemFromEnv(process.env.APPLE_IAP_KEY_P8);
  if (!keyId || !issuerId || !privateKey) return null;
  return { keyId, issuerId, privateKey };
}

const apiClients = new Map<AppleEnvironment, AppStoreServerAPIClient>();

/** The App Store Server API for one environment, or null when the In-App Purchase key is not set. */
export function appleApiFor(environment: AppleEnvironment): AppleApi | null {
  const key = apiKey();
  if (!key) return null;
  let client = apiClients.get(environment);
  if (!client) {
    client = new AppStoreServerAPIClient(
      key.privateKey,
      key.keyId,
      key.issuerId,
      APPLE_BUNDLE_ID,
      environment === "Sandbox" ? Environment.SANDBOX : Environment.PRODUCTION
    );
    apiClients.set(environment, client);
  }
  const api = client;
  return {
    async latest(originalTransactionId) {
      const res = await api.getAllSubscriptionStatuses(originalTransactionId);
      for (const group of res.data ?? []) {
        for (const item of group.lastTransactions ?? []) {
          if (item.originalTransactionId === originalTransactionId) {
            return {
              transaction: item.signedTransactionInfo ?? null,
              renewal: item.signedRenewalInfo ?? null,
            };
          }
        }
      }
      return { transaction: null, renewal: null };
    },
    async setAppAccountToken(originalTransactionId, accountId) {
      await api.setAppAccountToken(originalTransactionId, { appAccountToken: accountId });
    },
  };
}

// ---------------------------------------------------------------------
// Facts, from what Apple signed

export interface TransactionFacts {
  originalTransactionId: string;
  transactionId: string;
  productId: string;
  environment: AppleEnvironment;
  /** The account the purchase was made for, lower case; null when it names none. */
  appAccountToken: string | null;
  signedAt: number;
  /** When the person paid for this period (Apple's `purchaseDate`). */
  purchasedAt: number | null;
  /** The person bought it (`transactionReason` PURCHASE), as against a renewal. */
  bought: boolean;
  expiresAt: number | null;
  revokedAt: number | null;
  /** An introductory free trial (offerType 1, FREE_TRIAL, no price), or anything else: a paid month, another offer. */
  offer: "free_trial" | "none";
  /** The offer's period as Apple signed it ("P1W"), or null outside an offer. */
  offerPeriod: string | null;
}

export interface RenewalFacts {
  originalTransactionId: string;
  signedAt: number;
  autoRenew: boolean;
  billingRetry: boolean;
  graceUntil: number | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SUBSCRIPTION = "Auto-Renewable Subscription";

function environmentOf(raw: unknown): AppleEnvironment | null {
  return raw === "Production" || raw === "Sandbox" ? raw : null;
}

/** Apple's offerType for an introductory offer (developer.apple.com/documentation/appstoreserverapi/offertype). */
const INTRODUCTORY_OFFER = 1;
/** An ISO 8601 duration as Apple writes an offer's period: "P3D", "P1W", "P1M", "P1Y". */
const ISO_PERIOD = /^P(?:\d+[YMWD])+$/;

/**
 * Whether Apple signed this transaction as an introductory free trial:
 * offerType 1 and offerDiscountType FREE_TRIAL (documentation/appstoreserverapi/
 * offerdiscounttype). A price above 0 says otherwise, whatever the rest
 * says. Anything missing reads as no trial: "You're in" then says v1's
 * words, which are true of a trial too, and never a trial's of a charge.
 */
function freeTrial(t: JWSTransactionDecodedPayload): boolean {
  if (t.offerType !== INTRODUCTORY_OFFER || t.offerDiscountType !== "FREE_TRIAL") return false;
  return !(typeof t.price === "number" && t.price > 0);
}

/**
 * A verified transaction as facts, or null when it is not Premium: another
 * product, or not a subscription. Throws on one missing what every
 * subscription transaction carries.
 */
export function transactionFacts(t: JWSTransactionDecodedPayload): TransactionFacts | null {
  if (t.type !== SUBSCRIPTION || !t.productId || !APPLE_PRODUCTS.includes(t.productId)) return null;
  const environment = environmentOf(t.environment);
  if (!t.originalTransactionId || !t.transactionId || !environment || typeof t.signedDate !== "number") {
    throw new AppleRefused("The transaction is missing its ids or dates.", "INCOMPLETE");
  }
  const token = typeof t.appAccountToken === "string" && UUID.test(t.appAccountToken)
    ? t.appAccountToken.toLowerCase()
    : null;
  return {
    originalTransactionId: t.originalTransactionId,
    transactionId: t.transactionId,
    productId: t.productId,
    environment,
    appAccountToken: token,
    signedAt: t.signedDate,
    purchasedAt: typeof t.purchaseDate === "number" ? t.purchaseDate : null,
    bought: t.transactionReason === "PURCHASE",
    expiresAt: typeof t.expiresDate === "number" ? t.expiresDate : null,
    revokedAt: typeof t.revocationDate === "number" ? t.revocationDate : null,
    offer: freeTrial(t) ? "free_trial" : "none",
    offerPeriod: typeof t.offerPeriod === "string" && ISO_PERIOD.test(t.offerPeriod) ? t.offerPeriod : null,
  };
}

/**
 * The trial facts the verify answers (paywall v2 plan 5.3; lib/native-store.ts
 * `TrialFacts`, wave 0's contract): read off a verified transaction, so
 * the sheet's "You're in" says a trial only when Apple signed one.
 */
export function trialFactsOf(t: TransactionFacts): TrialFacts {
  return {
    offer: t.offer,
    expiresAt: iso(t.expiresAt),
    purchasedAt: iso(t.purchasedAt),
    offerPeriod: t.offerPeriod,
    environment: t.environment,
  };
}

/** Verified renewal info as facts, or null when it carries no ids or date. */
export function renewalFacts(r: JWSRenewalInfoDecodedPayload): RenewalFacts | null {
  if (!r.originalTransactionId || typeof r.signedDate !== "number") return null;
  const billingRetry = r.isInBillingRetryPeriod === true;
  return {
    originalTransactionId: r.originalTransactionId,
    signedAt: r.signedDate,
    autoRenew: r.autoRenewStatus === 1,
    billingRetry,
    graceUntil: billingRetry && typeof r.gracePeriodExpiresDate === "number" ? r.gracePeriodExpiresDate : null,
  };
}

const iso = (ms: number | null): string | null => (ms == null ? null : new Date(ms).toISOString());
const ms = (s: string | null | undefined): number | null => {
  if (!s) return null;
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
};

/**
 * Whether a transaction's facts replace the row's: a later period, or the
 * same period signed again (a refund, or a refund reversed). An earlier
 * period's transaction, even one signed later (a refund of last month),
 * leaves the current period as it is.
 */
function takesTransaction(row: AppleSubscriptionRow, t: TransactionFacts): boolean {
  const signed = ms(row.transaction_signed_at);
  if (signed === null) return true;
  if (t.transactionId === row.last_transaction_id) return t.signedAt >= signed;
  const expires = ms(row.expires_at);
  if (t.expiresAt === null || expires === null) return t.signedAt >= signed;
  if (t.expiresAt !== expires) return t.expiresAt > expires;
  return t.signedAt >= signed;
}

/**
 * The row after these facts: each fact replaces the row's only when Apple
 * signed it later, so applying the same facts again, or older ones after
 * newer, changes nothing. The status is worked out last, at `now`.
 */
export function mergeAppleRow(
  existing: AppleSubscriptionRow | null,
  userId: string,
  transactions: readonly TransactionFacts[],
  renewals: readonly RenewalFacts[],
  now: Date
): AppleSubscriptionRow {
  const first = transactions[0];
  const row: AppleSubscriptionRow = existing
    ? { ...existing, user_id: userId }
    : {
        original_transaction_id: first.originalTransactionId,
        user_id: userId,
        product_id: first.productId,
        environment: first.environment,
        status: 2,
        expires_at: null,
        grace_until: null,
        auto_renew: true,
        billing_retry: false,
        revoked_at: null,
        last_transaction_id: null,
        transaction_signed_at: null,
        renewal_signed_at: null,
      };
  // A row read from a database before 0043 has no trial columns: no trial yet.
  row.in_trial = row.in_trial ?? false;
  row.trial_started_at = row.trial_started_at ?? null;
  row.cancelled_in_trial_at = row.cancelled_in_trial_at ?? null;
  for (const t of transactions) {
    // The trial's start, from any free-trial transaction Apple signed,
    // whenever it arrives: the earliest, so the order never matters.
    if (t.offer === "free_trial") row.trial_started_at = earliest(row.trial_started_at, t.purchasedAt ?? t.signedAt);
    if (!takesTransaction(row, t)) continue;
    row.product_id = t.productId;
    row.environment = t.environment;
    row.expires_at = iso(t.expiresAt);
    row.revoked_at = iso(t.revokedAt);
    row.last_transaction_id = t.transactionId;
    row.transaction_signed_at = iso(t.signedAt);
    row.in_trial = t.offer === "free_trial";
  }
  for (const r of renewals) {
    const signed = ms(row.renewal_signed_at);
    if (signed !== null && r.signedAt < signed) continue;
    row.auto_renew = r.autoRenew;
    row.billing_retry = r.billingRetry;
    row.grace_until = iso(r.graceUntil);
    row.renewal_signed_at = iso(r.signedAt);
    // Auto-renew off while the trial runs: cancelled in the trial, kept
    // from the first time it happened (plan section 9 counts these).
    if (!r.autoRenew && row.in_trial) row.cancelled_in_trial_at = earliest(row.cancelled_in_trial_at, r.signedAt);
  }
  row.status = appleStatusAt(row, now);
  row.updated_at = now.toISOString();
  return row;
}

/** The earlier of a stored date and an instant, as ISO. */
function earliest(stored: string | null | undefined, at: number): string {
  const was = ms(stored);
  return iso(was !== null && was <= at ? was : at) as string;
}

/** The facts two rows can differ in. Status and the write's time are worked out from them. */
const FACT_COLUMNS = [
  "user_id",
  "product_id",
  "environment",
  "expires_at",
  "grace_until",
  "auto_renew",
  "billing_retry",
  "revoked_at",
  "last_transaction_id",
  "transaction_signed_at",
  "renewal_signed_at",
  ...APPLE_TRIAL_COLUMNS,
] as const;

/** Dates: Postgres hands them back in its own format ("+00:00"), so they are compared as instants. */
const TIME_COLUMNS: ReadonlySet<string> = new Set([
  "expires_at",
  "grace_until",
  "revoked_at",
  "transaction_signed_at",
  "renewal_signed_at",
  "trial_started_at",
  "cancelled_in_trial_at",
]);

const TRIAL_COLUMN_SET: ReadonlySet<string> = new Set(APPLE_TRIAL_COLUMNS);

/**
 * This server process has heard the database answer for a 0043 column
 * it lacks: every later write leaves the three out straight away, so the
 * refused write is paid once a process, never once a purchase. A new
 * process asks again, so the migration is picked up on the next deploy
 * or cold start.
 */
let before0043 = false;

/** For tests: a fresh process's view of the database. */
export function resetTrialColumnsForTests(): void {
  before0043 = false;
}

/** Same facts; on a database before 0043, only the facts it keeps. */
function sameFacts(a: AppleSubscriptionRow, b: AppleSubscriptionRow): boolean {
  return FACT_COLUMNS.every((c) => {
    if (before0043 && TRIAL_COLUMN_SET.has(c)) return true;
    return TIME_COLUMNS.has(c)
      ? ms(a[c] as string | null) === ms(b[c] as string | null)
      : (a[c] ?? null) === (b[c] ?? null);
  });
}

/** The row as this database can take it: without 0043's columns before it. */
function writable(row: AppleSubscriptionRow): AppleSubscriptionRow {
  if (!before0043) return row;
  const out = { ...row };
  for (const c of APPLE_TRIAL_COLUMNS) delete out[c];
  return out;
}

// ---------------------------------------------------------------------
// The database

export interface AppleDeps {
  /** Service role. */
  db: SupabaseClient;
  now?: () => Date;
  verifier?: AppleVerifier;
  /** The App Store Server API for an environment, or null without the key. Defaults to `appleApiFor`. */
  api?: (environment: AppleEnvironment) => AppleApi | null;
}

const FOREIGN_KEY_VIOLATION = "23503";

async function rowById(db: SupabaseClient, originalTransactionId: string): Promise<AppleSubscriptionRow | null> {
  const { data, error } = await db
    .from("apple_subscriptions")
    .select("*")
    .eq("original_transaction_id", originalTransactionId)
    .maybeSingle();
  if (error) throw new AppleRetry(`apple row read failed: ${error.message}`);
  return (data as AppleSubscriptionRow | null) ?? null;
}

async function rowsFor(db: SupabaseClient, userId: string): Promise<AppleSubscriptionRow[]> {
  const { data, error } = await db.from("apple_subscriptions").select("*").eq("user_id", userId);
  if (error) throw new AppleRetry(`apple rows read failed: ${error.message}`);
  return (data ?? []) as AppleSubscriptionRow[];
}

/** Too many reads that kept changing under one sync: someone else is writing it; Apple or the phone asks again. */
const MAX_SYNC_PASSES = 3;

/**
 * Merge the facts into the row and write it, then read it back: if a sync
 * that overlapped wrote older facts after ours, merge again. Merging is
 * by Apple's signing dates, so two syncs that overlap end on the newest
 * facts whichever writes last. `owner` is the account the row is bound
 * to: `{ bind }` makes it that account (a verify), `{ keep }` keeps the
 * row's and uses `keep` only for a row that is new (a notification).
 * Returns the row as written, or null when the account is gone.
 */
async function writeRow(
  deps: AppleDeps,
  owner: { bind: string } | { keep: string },
  transactions: TransactionFacts[],
  renewals: RenewalFacts[],
  now: Date
): Promise<AppleSubscriptionRow | null> {
  const id = transactions[0].originalTransactionId;
  let existing = await rowById(deps.db, id);
  for (let pass = 1; ; pass++) {
    const userId = "bind" in owner ? owner.bind : (existing?.user_id ?? owner.keep);
    const row = mergeAppleRow(existing, userId, transactions, renewals, now);
    if (existing && sameFacts(existing, row) && existing.status === row.status) return existing;
    let { error } = await deps.db
      .from("apple_subscriptions")
      .upsert(writable(row), { onConflict: "original_transaction_id" });
    if (error && !before0043 && missingTrialColumn(error)) {
      // A database before 0043: the same row without its three trial facts.
      before0043 = true;
      note("apple.before_0043", { ref: ref(id) });
      ({ error } = await deps.db
        .from("apple_subscriptions")
        .upsert(writable(row), { onConflict: "original_transaction_id" }));
    }
    if (error) {
      if (error.code === FOREIGN_KEY_VIOLATION) return null;
      throw new AppleRetry(`apple row write failed: ${error.message}`);
    }
    const after = await rowById(deps.db, id);
    if (!after || sameFacts(after, row)) return after ?? row;
    if (pass >= MAX_SYNC_PASSES) throw new AppleRetry(`apple row ${ref(id)} kept changing while it synced`);
    existing = after;
  }
}

/**
 * The account's Premium from its App Store rows, through the writer every
 * paid source shares (lib/billing.ts). Returns the account's premium.
 */
export async function writeAppleEntitlement(
  db: SupabaseClient,
  userId: string,
  now: Date
): Promise<boolean> {
  let rows: AppleSubscriptionRow[];
  try {
    rows = await rowsThatCount(db, userId, await rowsFor(db, userId));
  } catch (e) {
    throw e instanceof AppleRetry ? e : new AppleRetry(explain(e));
  }
  const until = appleEntitlement(rows, now);
  return writePaidPremium(db, userId, "apple", until !== null, until, now);
}

/** What the plan surfaces need from the account's current App Store row (C1). */
export interface ApplePlan {
  status: AppleStatus;
  expiresAt: string | null;
  graceUntil: string | null;
  autoRenew: boolean;
  environment: AppleEnvironment;
}

export async function applePlanFor(db: SupabaseClient, userId: string, now: Date): Promise<ApplePlan | null> {
  const row = currentAppleRow(await rowsFor(db, userId), now);
  if (!row) return null;
  return {
    status: appleStatusAt(row, now),
    expiresAt: row.expires_at,
    graceUntil: row.grace_until,
    autoRenew: row.auto_renew,
    environment: row.environment,
  };
}

// ---------------------------------------------------------------------
// Accounts

type Account =
  | { kind: "gone" }
  | { kind: "guest" }
  | { kind: "account"; email: string | null; sandbox: SandboxGrant | null };

/**
 * The guest login made this account: the server's flag in app_metadata
 * and the address naming the account's own id (lib/guest-address.ts,
 * the guest login's own test).
 */
export const isGuestUser = isGuestAccount;

async function accountOf(db: SupabaseClient, id: string): Promise<Account> {
  const { data, error } = await db.auth.admin.getUserById(id);
  const user = data?.user ?? null;
  if (!user) {
    const status = (error as { status?: number } | null)?.status;
    if (status === 404 || /not found/i.test(error?.message ?? "")) return { kind: "gone" };
    throw new AppleRetry(`account read failed: ${error?.message ?? "no user"}`);
  }
  if (isGuestUser(user)) return { kind: "guest" };
  return { kind: "account", email: user.email ?? null, sandbox: sandboxGrant(user) };
}

/** Whether a Sandbox plan may be bound to this account (lib/apple-sandbox.ts): guests always. */
function takesSandbox(account: Account): boolean {
  return account.kind === "guest" || (account.kind === "account" && account.sandbox !== null);
}

/**
 * A new purchase, not the row's: the person bought it (never a renewal,
 * whose token may still name an account a plan moved away from), and the
 * row's plan had ended when they did. StoreKit sells a plan only to an
 * Apple Account that holds none running, so this is that Apple Account
 * subscribing again, for the account the purchase names.
 */
function boughtAfterEnd(row: AppleSubscriptionRow, t: TransactionFacts): boolean {
  if (!t.bought || t.purchasedAt === null) return false;
  if (t.transactionId === row.last_transaction_id) return false;
  return appleEntitledUntil(row, new Date(t.purchasedAt)) === null;
}

type Binding =
  | { kind: "caller"; setToken: boolean; movedFrom: string | null }
  | { kind: "other"; account: string | null };

/** Who this purchase belongs to, by the plan's binding rule (top of file). */
async function bindingFor(
  db: SupabaseClient,
  callerId: string,
  facts: TransactionFacts,
  existing: AppleSubscriptionRow | null
): Promise<Binding> {
  const caller = callerId.toLowerCase();
  const owner = existing?.user_id?.toLowerCase() ?? facts.appAccountToken;
  const tokenIsCaller = facts.appAccountToken === caller;
  if (!owner || owner === caller) return { kind: "caller", setToken: !tokenIsCaller, movedFrom: null };
  if (existing && tokenIsCaller && boughtAfterEnd(existing, facts)) {
    return { kind: "caller", setToken: false, movedFrom: existing.user_id };
  }
  const account = await accountOf(db, owner);
  if (account.kind === "gone") return { kind: "caller", setToken: true, movedFrom: null };
  if (account.kind === "guest") {
    return { kind: "caller", setToken: true, movedFrom: existing ? existing.user_id : null };
  }
  return { kind: "other", account: maskEmail(account.email) };
}

// ---------------------------------------------------------------------
// The log

/** A short, stable stand-in for the original transaction id: enough to follow one plan through the log. */
export function ref(originalTransactionId: string): string {
  return createHash("sha256").update(originalTransactionId).digest("hex").slice(0, 12);
}

function note(evt: string, fields: Record<string, unknown>): void {
  console.info(JSON.stringify({ evt, ...fields }));
}

// ---------------------------------------------------------------------
// Verify (the phone)

export type VerifyOutcome =
  /**
   * `trial`: the newest Premium transaction the request sent that was
   * verified and kept, as Apple signed it (plan 5.3); null when none was.
   */
  | { kind: "ok"; premium: boolean; plan: ApplePlan | null; trial: TrialFacts | null }
  /** The plan is on another account; `account` is its address, masked. */
  | { kind: "other_account"; account: string | null }
  /** A sandbox purchase on an account not meant to test with (lib/apple-sandbox.ts). */
  | { kind: "test_only" }
  /** Nothing sent was a verified Premium purchase. */
  | { kind: "refused" };

/**
 * Check the transactions the phone sent for the account `callerId`, bind
 * each, sync it, and write the account's Premium. Throws AppleRetry when
 * something could not be checked or written now.
 */
export async function verifyForAccount(
  deps: AppleDeps,
  callerId: string,
  jwsList: readonly string[]
): Promise<VerifyOutcome> {
  const now = deps.now?.() ?? new Date();
  const verifier = deps.verifier ?? defaultAppleVerifier();
  const apiFor = deps.api ?? appleApiFor;
  const tally = { bound: 0, moved: 0, other: 0, sandbox: 0, refused: 0, skipped: 0, token: "none" as string };
  const refs: string[] = [];
  let other: string | null | undefined;
  let env: AppleEnvironment | null = null;
  const touched = new Set<string>();
  /** The caller, read once and only for a sandbox purchase. */
  let me: Account | undefined;
  /** The newest kept transaction the phone sent: what the trial answer is read from. */
  let newest: TransactionFacts | null = null;

  for (const jws of jwsList) {
    let facts: TransactionFacts | null;
    try {
      facts = transactionFacts(await verifier.transaction(jws));
    } catch (e) {
      const err = refusedOrRetry(e, "transaction");
      if (err instanceof AppleRefused) {
        tally.refused++;
        continue;
      }
      throw err;
    }
    if (!facts) {
      tally.skipped++;
      continue;
    }
    env ??= facts.environment;
    refs.push(ref(facts.originalTransactionId));

    const existing = await rowById(deps.db, facts.originalTransactionId);
    const binding = await bindingFor(deps.db, callerId, facts, existing);
    if (binding.kind === "other") {
      tally.other++;
      if (other === undefined) other = binding.account;
      continue;
    }
    if (facts.environment === "Sandbox") {
      me ??= await accountOf(deps.db, callerId);
      if (!takesSandbox(me)) {
        tally.sandbox++;
        note("apple.sandbox_refused", { ref: ref(facts.originalTransactionId), from: "verify" });
        continue;
      }
    }

    // Apple's current truth, when the key lets us ask: the newest
    // transaction and renewal info for this subscription.
    const transactions = [facts];
    const renewals: RenewalFacts[] = [];
    const api = apiFor(facts.environment);
    if (api) {
      try {
        const latest = await api.latest(facts.originalTransactionId);
        if (latest.transaction) {
          const t = transactionFacts(await verifier.transaction(latest.transaction));
          if (t && t.originalTransactionId === facts.originalTransactionId) transactions.push(t);
        }
        if (latest.renewal) {
          const r = renewalFacts(await verifier.renewal(latest.renewal));
          if (r && r.originalTransactionId === facts.originalTransactionId) renewals.push(r);
        }
      } catch (e) {
        note("apple.status_failed", { ref: ref(facts.originalTransactionId), why: explain(e) });
      }
    }

    const row = await writeRow(deps, { bind: callerId }, transactions, renewals, now);
    if (!row) throw new AppleRetry("the account went while its plan was written");
    tally.bound++;
    if (!newest || newerPurchase(facts, newest)) newest = facts;
    touched.add(callerId);
    if (binding.movedFrom) {
      tally.moved++;
      touched.add(binding.movedFrom);
    }
    if (binding.setToken) {
      if (!api) tally.token = "skipped";
      else {
        try {
          await api.setAppAccountToken(facts.originalTransactionId, callerId);
          tally.token = "set";
        } catch (e) {
          tally.token = "failed";
          note("apple.set_token_failed", { ref: ref(facts.originalTransactionId), why: explain(e) });
        }
      }
    }
  }

  // The account a plan moved away from loses it now, not at its backstop.
  for (const userId of touched) if (userId !== callerId) await writeAppleEntitlement(deps.db, userId, now);

  const outcome: VerifyOutcome =
    tally.bound === 0 && tally.other > 0
      ? { kind: "other_account", account: other ?? null }
      : tally.bound === 0 && tally.sandbox > 0
        ? { kind: "test_only" }
      : tally.bound === 0 && tally.refused > 0
        ? { kind: "refused" }
        : {
            kind: "ok",
            premium: await writeAppleEntitlement(deps.db, callerId, now),
            plan: await applePlanFor(deps.db, callerId, now),
            trial: newest ? trialFactsOf(newest) : null,
          };
  note("apple.verify", {
    n: jwsList.length,
    ...tally,
    env,
    refs,
    outcome: outcome.kind,
    premium: outcome.kind === "ok" ? outcome.premium : null,
    offer: outcome.kind === "ok" && outcome.trial ? outcome.trial.offer : "none",
  });
  return outcome;
}

/** Whether `a` was bought after `b`: by purchase date, then by Apple's signing date. */
function newerPurchase(a: TransactionFacts, b: TransactionFacts): boolean {
  const pa = a.purchasedAt ?? a.signedAt;
  const pb = b.purchasedAt ?? b.signedAt;
  return pa !== pb ? pa > pb : a.signedAt > b.signedAt;
}

// ---------------------------------------------------------------------
// Notifications (Apple)

export type NotifyOutcome =
  | "test"
  /** Synced, and the account's Premium written. */
  | "synced"
  /** Nothing to sync: a summary, another product, no transaction. */
  | "ignored"
  /** The purchase names no account and no row holds it yet: the app binds it on its next verify. */
  | "unbound"
  /** The account it names is gone (deleted, or a guest wiped). Apple, not us, refunds. */
  | "orphan"
  /** A sandbox purchase for an account not meant to test with (lib/apple-sandbox.ts): not written. */
  | "test_only";

/**
 * One App Store Server Notification V2. Throws AppleRefused for a payload
 * that does not verify (the route answers 400, and a forged one touches
 * nothing) and AppleRetry when it could not be synced now (500, so Apple
 * sends it again).
 */
export async function handleNotification(deps: AppleDeps, signedPayload: string): Promise<NotifyOutcome> {
  const now = deps.now?.() ?? new Date();
  const verifier = deps.verifier ?? defaultAppleVerifier();
  let payload: ResponseBodyV2DecodedPayload;
  try {
    payload = await verifier.notification(signedPayload);
  } catch (e) {
    throw refusedOrRetry(e, "notification");
  }
  const line: Record<string, unknown> = {
    type: payload.notificationType ?? null,
    subtype: payload.subtype ?? null,
    env: payload.data?.environment ?? payload.summary?.environment ?? null,
    // The transaction's offer once it is read; "none" for a notification that carries none.
    offer: "none",
  };
  const done = (outcome: NotifyOutcome, extra: Record<string, unknown> = {}): NotifyOutcome => {
    note("apple.notify", { ...line, outcome, ...extra });
    return outcome;
  };

  if (payload.notificationType === "TEST") return done("test");
  const data = payload.data;
  if (!data?.signedTransactionInfo) return done("ignored");

  let facts: TransactionFacts | null;
  let renewal: RenewalFacts | null = null;
  try {
    facts = transactionFacts(await verifier.transaction(data.signedTransactionInfo));
    if (facts && data.signedRenewalInfo) {
      renewal = renewalFacts(await verifier.renewal(data.signedRenewalInfo));
    }
  } catch (e) {
    throw refusedOrRetry(e, "notification's transaction");
  }
  if (!facts) return done("ignored");
  line.ref = ref(facts.originalTransactionId);
  line.offer = facts.offer;
  if (typeof data.status === "number") line.apple_status = data.status;

  const existing = await rowById(deps.db, facts.originalTransactionId);
  let owner = existing?.user_id ?? null;
  /** Set when this notification binds the plan to an account: a new row, or a new purchase for another account. */
  let bindTo: string | null = null;
  if (
    existing &&
    facts.appAccountToken &&
    facts.appAccountToken !== existing.user_id.toLowerCase() &&
    boughtAfterEnd(existing, facts)
  ) {
    // The same Apple Account subscribed again on another Ethos account
    // after this plan ended (review fix F1): the purchase is that account's.
    bindTo = facts.appAccountToken;
  } else if (!owner) {
    if (!facts.appAccountToken) return done("unbound");
    bindTo = facts.appAccountToken;
  }
  if (bindTo) {
    const account = await accountOf(deps.db, bindTo);
    if (account.kind === "gone") return done("orphan");
    if (facts.environment === "Sandbox" && !takesSandbox(account)) {
      note("apple.sandbox_refused", { ref: line.ref, from: "notify" });
      return done("test_only");
    }
    owner = bindTo;
  }

  const renewals = renewal && renewal.originalTransactionId === facts.originalTransactionId ? [renewal] : [];
  const row = await writeRow(deps, bindTo ? { bind: bindTo } : { keep: owner as string }, [facts], renewals, now);
  if (!row) return done("orphan");
  await writeAppleEntitlement(deps.db, row.user_id, now);
  if (existing && existing.user_id !== row.user_id) await writeAppleEntitlement(deps.db, existing.user_id, now);
  return done("synced", { status: row.status, ...(existing && existing.user_id !== row.user_id ? { moved: 1 } : {}) });
}

function explain(e: unknown): string {
  if (e instanceof VerificationException) return `VerificationException ${VerificationStatus[e.status] ?? e.status}`;
  if (e instanceof Error) return `${e.name}: ${e.message}`;
  return String(e);
}
