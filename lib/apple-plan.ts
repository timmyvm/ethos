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

/** Premium, monthly: the one product (App Store Connect, the "Premium" group). */
export const APPLE_PREMIUM_PRODUCT = "com.speakethos.app.premium.monthly";

/** The products a row may hold. Anything else Apple signs for this app is not Premium. */
export const APPLE_PRODUCTS: readonly string[] = [APPLE_PREMIUM_PRODUCT];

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
}

/** What the plan surfaces read (C1): the row's facts, never its keys. */
export const APPLE_ROW_COLUMNS =
  "original_transaction_id, product_id, environment, status, expires_at, grace_until, auto_renew, billing_retry, revoked_at, updated_at";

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
