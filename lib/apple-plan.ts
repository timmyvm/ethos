/**
 * Premium bought through the App Store, as the database keeps it (plan S;
 * design.md A7 to A9).
 *
 * Pure: no key, no network and no `server-only`, so the one rule for
 * "is this App Store plan running, and to when" is shared by the server
 * (lib/apple-billing.ts writes the rows, lib/billing.ts hands Premium
 * between Stripe and Apple) and by the plan surfaces, which read the
 * account's own rows (migration 0042 lets a session select them).
 *
 * One row per subscription, keyed by Apple's original transaction id.
 * An account can hold several: a plan that ended under one Apple Account
 * beside a new one under another (plan 3.2 S). The newest running row
 * decides.
 *
 * A row holds facts, each from the newest thing Apple signed about it:
 *   - the transaction (its period's end, a refund), by the transaction's
 *     `signedDate` and its period;
 *   - the renewal (auto-renew, Apple retrying a declined renewal, the
 *     grace period's end), by the renewal info's `signedDate`.
 * The status is worked out from those facts and the clock, Apple's own
 * five (developer.apple.com/documentation/appstoreserverapi/status), so a
 * notification that arrives twice, late or out of order lands on the
 * same row (#379's rule: current truth, never the event).
 */

import { PREMIUM_MONTHLY, PREMIUM_PRODUCT_IDS } from "./premium-plans";

/** The app's bundle id: StoreKit's, Sign in with Apple's client id, App Store Connect's. */
export const APPLE_BUNDLE_ID = "com.speakethos.app";

/**
 * The app's Apple ID (App Store Connect, App Information). Public: it is
 * the number in the App Store URL. A constant, never a variable (plan
 * C16): Apple's verifier refuses to verify production data without it,
 * and review buys in the sandbox, so a missing variable would pass review
 * and break the first real purchase.
 */
export const APPLE_APP_APPLE_ID = 6846986914;

/** Premium, monthly: the plan 1.0.0 was built on (App Store Connect, the "Premium" group). */
export const APPLE_PREMIUM_PRODUCT = PREMIUM_MONTHLY;

/**
 * The products a row may hold: Premium's three plans (lib/premium-plans.ts,
 * the list the phone asks StoreKit for), yearly, monthly and weekly. A
 * verify, a notification and the entitlement take any of them, and a row
 * keeps the one Apple signed last, so a change of plan inside the group
 * lands on the same row. Anything else Apple signs for this app is not Premium.
 */
export const APPLE_PRODUCTS: readonly string[] = PREMIUM_PRODUCT_IDS;

/**
 * Premium outlives a paid plan's paid time by this much, in case the
 * notice that ends it is lost (lib/billing.ts writePaidPremium, for
 * Stripe and the App Store alike). Here so the browser can tell when an
 * App Store row could still be the Premium on the profile (#809), and
 * when Apple may still bill one past its end (`appleMayRenew`, #811).
 */
export const PREMIUM_BACKSTOP_MS = 3 * 24 * 60 * 60 * 1000;

export type AppleEnvironment = "Production" | "Sandbox";

/** Apple's five: 1 active, 2 expired, 3 billing retry, 4 grace period, 5 revoked. */
export type AppleStatus = 1 | 2 | 3 | 4 | 5;

export const APPLE_STATUS = {
  active: 1,
  expired: 2,
  billingRetry: 3,
  gracePeriod: 4,
  revoked: 5,
} as const satisfies Record<string, AppleStatus>;

/** `public.apple_subscriptions` (migration 0042). Dates are ISO strings, as PostgREST gives them. */
export interface AppleSubscriptionRow {
  original_transaction_id: string;
  user_id: string;
  product_id: string;
  environment: AppleEnvironment;
  /** The status worked out when the row was last written; read it again with `appleStatusAt`. */
  status: AppleStatus;
  /** The current period's end. */
  expires_at: string | null;
  /** While Apple retries a declined renewal with a grace period: when the grace ends. */
  grace_until: string | null;
  auto_renew: boolean;
  /** Apple is retrying a declined renewal. */
  billing_retry: boolean;
  /** Refunded or revoked: Premium ends at once. */
  revoked_at: string | null;
  last_transaction_id: string | null;
  /** The `signedDate` of the transaction these facts came from. */
  transaction_signed_at: string | null;
  /** The `signedDate` of the renewal info these facts came from. */
  renewal_signed_at: string | null;
  updated_at?: string | null;
  /*
   * The free trial (migration 0043, paywall v2 plan 5.3), from the
   * verified transaction's offer (offerType 1, FREE_TRIAL). Absent on a
   * database before 0043, which every reader takes as no trial.
   */
  /** The latest transaction this row holds was a free trial's. Follows that transaction, so a renewal clears it. */
  in_trial?: boolean;
  /** When the trial was bought: set once, never cleared. */
  trial_started_at?: string | null;
  /** When auto-renew first went off while `in_trial` was true. For counting (plan section 9); nothing reads it back. */
  cancelled_in_trial_at?: string | null;
}

/** 0043's three columns: what a database before it does not have. */
export const APPLE_TRIAL_COLUMNS = ["in_trial", "trial_started_at", "cancelled_in_trial_at"] as const;

/** What the plan surfaces read from a database before 0043 (C1): the row's facts, never its keys. */
export const APPLE_ROW_COLUMNS_BEFORE_0043 =
  "original_transaction_id, product_id, environment, status, expires_at, grace_until, auto_renew, billing_retry, revoked_at, updated_at";

/** What the plan surfaces read (C1): the row's facts, never its keys, and whether a free trial runs (0043). */
export const APPLE_ROW_COLUMNS = `${APPLE_ROW_COLUMNS_BEFORE_0043}, ${APPLE_TRIAL_COLUMNS.join(", ")}`;

/**
 * Postgres's and PostgREST's answer for a read or a write that names a
 * column 0043 adds, on a database that has not had it (applied by hand,
 * plan 5.3): 42703 ("column apple_subscriptions.in_trial does not
 * exist") or PGRST204 ("Could not find the 'in_trial' column ... in the
 * schema cache"), naming one of the three. The reads and the write then
 * go again without them, once a page load or a server process, as the
 * spine does for 0037 (lib/client-data.ts).
 */
export function missingTrialColumn(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const message = error.message ?? "";
  return (
    (error.code === "42703" || error.code === "PGRST204" || /column/i.test(message)) &&
    /\b(in_trial|trial_started_at|cancelled_in_trial_at)\b/.test(message)
  );
}

type Facts = Pick<
  AppleSubscriptionRow,
  "expires_at" | "grace_until" | "billing_retry" | "revoked_at"
>;

function at(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : null;
}

/** Apple's status for these facts at `now`. */
export function appleStatusAt(row: Facts, now: Date): AppleStatus {
  if (row.revoked_at) return APPLE_STATUS.revoked;
  const t = now.getTime();
  const expires = at(row.expires_at);
  if (expires !== null && expires > t) return APPLE_STATUS.active;
  if (row.billing_retry) {
    const grace = at(row.grace_until);
    return grace !== null && grace > t ? APPLE_STATUS.gracePeriod : APPLE_STATUS.billingRetry;
  }
  return APPLE_STATUS.expired;
}

/**
 * When this row's Premium runs to, or null when it gives none now: an
 * active period's end, or the grace period's end while Apple retries.
 * A refund ends it at once; a renewal Apple is still retrying without a
 * grace period gives none (design.md A9).
 */
export function appleEntitledUntil(row: Facts, now: Date): Date | null {
  const status = appleStatusAt(row, now);
  if (status === APPLE_STATUS.active) {
    const expires = at(row.expires_at) as number;
    const grace = row.billing_retry ? at(row.grace_until) : null;
    return new Date(grace !== null && grace > expires ? grace : expires);
  }
  if (status === APPLE_STATUS.gracePeriod) return new Date(at(row.grace_until) as number);
  return null;
}

/**
 * Whether Apple may still bill this App Store plan (#811): it renews
 * (auto-renew on, never refunded), and Apple runs it now (active, in its
 * grace period, or retrying a declined renewal), or it is past its end
 * inside its backstop (its end plus `PREMIUM_BACKSTOP_MS`), Apple's
 * notice that it renewed or is retrying the charge not yet landed (#809).
 * The one rule for Settings, Plan and Help (lib/plan-view.ts
 * `settledPlan`) and for the delete confirm's warning that the plan
 * keeps billing (lib/account-settings.ts `appleStillBills`), so the
 * three say the same of the same row.
 */
export function appleMayRenew(row: Facts & Pick<AppleSubscriptionRow, "auto_renew">, now: Date): boolean {
  if (row.auto_renew !== true || row.revoked_at) return false;
  if (appleStatusAt(row, now) !== APPLE_STATUS.expired) return true;
  const end = at(row.expires_at);
  return end !== null && end + PREMIUM_BACKSTOP_MS > now.getTime();
}

/** The account's App Store Premium across its rows: the latest end among the running ones, or null. */
export function appleEntitlement(rows: readonly Facts[], now: Date): Date | null {
  let best: Date | null = null;
  for (const row of rows) {
    const until = appleEntitledUntil(row, now);
    if (until && (!best || until > best)) best = until;
  }
  return best;
}

/**
 * The row a plan surface shows: the running one that runs longest, else
 * the one that ended last (for "Ended"). Null for none.
 */
export function currentAppleRow<T extends Facts & { updated_at?: string | null }>(
  rows: readonly T[],
  now: Date
): T | null {
  let pick: T | null = null;
  let pickUntil: Date | null = null;
  for (const row of rows) {
    const until = appleEntitledUntil(row, now);
    if (until) {
      if (!pickUntil || until > pickUntil) {
        pick = row;
        pickUntil = until;
      }
    }
  }
  if (pick) return pick;
  const ended = (r: T) => at(r.revoked_at) ?? at(r.grace_until) ?? at(r.expires_at) ?? at(r.updated_at) ?? 0;
  for (const row of rows) if (!pick || ended(row) > ended(pick)) pick = row;
  return pick;
}

/**
 * An address as the other-account answer shows it: the first letter, then
 * the domain ("t•••@gmail.com"). Enough for the person who owns it to know
 * it, and nothing for anyone else.
 */
export function maskEmail(email: string | null | undefined): string | null {
  const e = (email ?? "").trim();
  const atSign = e.lastIndexOf("@");
  if (atSign < 1 || atSign === e.length - 1) return null;
  return `${e[0]}•••${e.slice(atSign)}`;
}
