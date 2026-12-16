/**
 * The price ladder's server (DECISIONS #377).
 *
 * One Stripe Product, seven monthly AUD Prices found by lookup key
 * (`ethos_ladder_m1` to `_m7`, lib/pricing.ts). Checkout always starts a
 * NEW subscription on month 1. After every paid month the server moves
 * the subscription's single item onto the next rung's Price with
 * proration "none", so the NEXT renewal charges the next rung. No
 * Subscription Schedules: a schedule-managed subscription cannot have
 * its cancellation changed directly, and the customer portal will not
 * manage it.
 *
 * `syncCustomer` is the one function every webhook event and every
 * route runs. It reads Stripe's current truth (never an event's
 * snapshot), so it is idempotent and order-independent, and it reads
 * Stripe again after writing, running again if anything moved, so two
 * syncs that overlap cannot leave the older one's state standing:
 *
 *   1. the user: the billing row by customer, else the customer's
 *      `metadata.user_id`;
 *   2. the plan: the newest live (or first-payment-pending) subscription,
 *      else the newest of any status;
 *   3. the month: that subscription's paid invoices billed for its
 *      creation or a renewal. A declined card leaves its invoice open,
 *      so the count holds through Stripe's retries;
 *   4. the copy: the billing row and the profile's entitlement, written
 *      BEFORE the step below, so a price problem can never hold back
 *      Premium starting or ending;
 *   5. the step: a live plan's item moves to the rung for month + 1.
 *      When it cannot, the row's next price is what Stripe will really
 *      charge, never the rung it missed, and the webhook retries;
 *   6. the void: an ended plan's unpaid invoices are voided, so nobody
 *      can pay for a month Premium never covers.
 *
 * Checkout closes every older open Checkout first, so two tabs never
 * become two plans; an in-app cancel ends every live plan regardless.
 *
 * Fail closed on money: every price is checked against LADDER_CENTS
 * before anyone is charged it, so Stripe never bills an amount the
 * paywall did not say.
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { PREMIUM_BACKSTOP_MS, appleEntitlement, type AppleSubscriptionRow } from "./apple-plan";
import { rowsThatCount } from "./apple-sandbox";
import type { BillingRow } from "./client-data";
import { getUserFromAuthHeader, supabaseAdmin, type AuthedUser } from "./db";
import { inEthosShell } from "./native";
import {
  CURRENCY,
  FLOOR_MONTH,
  LADDER_CENTS,
  LOOKUP_KEYS,
  formatAud,
  monthForLookupKey,
  priceForMonth,
  rungIndex,
} from "./pricing";
import { consumeRateLimit } from "./rate-limit";
import { billingConfigured, stripeClient, stripeLivemode } from "./stripe";

// ---------------------------------------------------------------------
// Statuses

/** A plan still running: it renews, or Stripe is still retrying it. */
export const LIVE_STATUSES: readonly string[] = [
  "active",
  "trialing",
  "past_due",
  "unpaid",
];

/** What Premium runs on. past_due keeps it through the retry window. */
export const ENTITLED_STATUSES: readonly string[] = [
  "active",
  "trialing",
  "past_due",
];

/** A plan that can be the current one: live, or its first payment pending. */
const CANDIDATE_STATUSES: readonly string[] = [...LIVE_STATUSES, "incomplete"];

/** Ended for good; a new plan starts at month 1. */
const ENDED_STATUSES: readonly string[] = ["canceled", "incomplete_expired"];

/** Its first payment is pending, or expired unpaid: there was never a plan to cancel. */
const NEVER_STARTED: readonly string[] = ["incomplete", "incomplete_expired"];

/** The invoices that count as a paid month of the plan. */
const MONTH_REASONS: readonly string[] = [
  "subscription_create",
  "subscription_cycle",
];

export function isLive(status: string | null | undefined): boolean {
  return status != null && LIVE_STATUSES.includes(status);
}

export function isEntitled(status: string | null | undefined): boolean {
  return status != null && ENTITLED_STATUSES.includes(status);
}

/** Ended for good: nothing on it can be charged again. */
export function hasEnded(status: string | null | undefined): boolean {
  return status != null && ENDED_STATUSES.includes(status);
}

/** The webhook acts on exactly these; scripts/stripe-setup.mjs subscribes to them. */
export const HANDLED_EVENTS: readonly string[] = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_failed",
  "invoice.payment_action_required",
  "invoice.upcoming",
];

/** Premium outlives the paid period by this much, in case the ended webhook is lost (lib/apple-plan.ts). */
const BACKSTOP_MS = PREMIUM_BACKSTOP_MS;
/**
 * How long a Checkout stays payable: Stripe's minimum is 30 minutes after
 * it makes the session, so a little more, never its default of a day.
 */
const CHECKOUT_TTL_S = 35 * 60;
const PRICE_CACHE_MS = 10 * 60 * 1000;
const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";
/** An auth user id as Supabase writes it. Anything else names nobody here. */
const USER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ---------------------------------------------------------------------
// Errors and dependencies

/** An answer for the person, with the status it travels on. */
export class BillingError extends Error {
  readonly status: 403 | 404 | 409 | 502;
  /** For the server log only. */
  readonly detail: string | null;
  constructor(status: 403 | 404 | 409 | 502, message: string, detail?: string) {
    super(message);
    this.name = "BillingError";
    this.status = status;
    this.detail = detail ?? null;
  }
}

const NO_PLAN = "There's no plan on this account.";
const ENDED = "This plan has ended. A new one starts at month 1.";
const ALREADY_ENDING = "This plan is already set to end.";
const PRICES_WRONG =
  "Premium's prices aren't set up right on this server, so nothing was charged. Try again later.";
/**
 * Stripe's checkout asked for from inside the iPhone app. The app buys
 * through the App Store (3.1.1); its paywall never asks (lib/app-money.ts),
 * so only a build that forgot would read this.
 */
const IN_APP_CHECKOUT = "Checkout isn't open in the app.";

export interface BillingDeps {
  stripe: Stripe;
  /** Service role: the billing table and the profile's premium columns. */
  db: SupabaseClient;
  /** The clock, for tests. */
  now?: () => Date;
  /**
   * The key charges real money (lib/stripe.ts stripeLivemode). Only then
   * is a customer it can't see forgotten; on a test key it fails closed.
   */
  livemode?: boolean;
  /**
   * The caller's user agent, for a route's request (guardBillingRoute).
   * Checkout refuses the iPhone app's (`EthosApp/`, lib/native.ts).
   */
  userAgent?: string | null;
}

export interface SyncResult {
  billing: BillingRow | null;
  /** The account's premium after this sync: a paid plan, or a code. */
  premium: boolean;
}

// ---------------------------------------------------------------------
// The ladder's prices

export interface LadderPrice {
  /** 1 to 7; 7 is the floor and repeats forever. */
  month: number;
  id: string;
  cents: number;
  /** The Stripe Product the rung belongs to. */
  product: string;
}

let priceCache = new WeakMap<object, { at: number; prices: LadderPrice[] }>();

/** Tests only: forget every verified price list. */
export function clearLadderCache(): void {
  priceCache = new WeakMap();
}

/**
 * What is wrong with `price` as month `month`'s rung, or null when it
 * is exactly what the paywall says: AUD, the ladder's amount, GST
 * inclusive, monthly, licensed, per unit, active, and no price in any
 * other currency (Checkout would charge a buyer abroad that one, even
 * with Adaptive Pricing off). `currency_options` is only there when the
 * list expanded it; expanded, it holds AUD itself too.
 */
export function ladderPriceProblem(
  price: Stripe.Price,
  month: number
): string | null {
  const want = LADDER_CENTS[rungIndex(month)];
  if (!price.active) return "archived";
  if (price.currency !== CURRENCY) return `currency ${price.currency}`;
  const others = Object.keys(price.currency_options ?? {}).filter((c) => c !== CURRENCY);
  if (others.length > 0) return `currency_options ${others.join(", ")}`;
  if (price.type !== "recurring" || !price.recurring) return "not recurring";
  if (price.recurring.interval !== "month") return `interval ${price.recurring.interval}`;
  if (price.recurring.interval_count !== 1)
    return `interval_count ${price.recurring.interval_count}`;
  if (price.recurring.usage_type !== "licensed") return "metered";
  if (price.billing_scheme !== "per_unit") return "tiered";
  if (price.transform_quantity != null) return "transform_quantity set";
  if (price.unit_amount !== want) return `unit_amount ${price.unit_amount}, ladder says ${want}`;
  if (price.tax_behavior !== "inclusive") return `tax_behavior ${price.tax_behavior}`;
  return null;
}

/**
 * The seven rungs, month 1 first, each verified. Cached for ten
 * minutes per client. Missing or wrong throws: nothing is charged.
 */
export async function ladderPrices(
  stripe: Stripe,
  now: number = Date.now()
): Promise<LadderPrice[]> {
  const hit = priceCache.get(stripe);
  if (hit && now - hit.at < PRICE_CACHE_MS) return hit.prices;

  const found = await stripe.prices.list({
    lookup_keys: [...LOOKUP_KEYS],
    active: true,
    limit: 100,
    expand: ["data.currency_options"],
  });
  const prices = LOOKUP_KEYS.map((key, i) => {
    const matches = found.data.filter((p) => p.lookup_key === key);
    if (matches.length !== 1) {
      throw new BillingError(502, PRICES_WRONG, `${key}: ${matches.length} active prices`);
    }
    const problem = ladderPriceProblem(matches[0], i + 1);
    if (problem) {
      throw new BillingError(502, PRICES_WRONG, `${key} (${matches[0].id}): ${problem}`);
    }
    return {
      month: i + 1,
      id: matches[0].id,
      cents: LADDER_CENTS[i],
      product: productId(matches[0].product),
    };
  });
  priceCache.set(stripe, { at: now, prices });
  return prices;
}

function rungFor(prices: LadderPrice[], month: number): LadderPrice {
  return prices[rungIndex(month)];
}

function productId(product: string | { id: string } | null | undefined): string {
  return typeof product === "string" ? product : (product?.id ?? "");
}

/**
 * A price the ladder may move a plan off: one of its rungs, or a monthly
 * AUD price on a rung's product (a rung whose lookup key the setup
 * script moved to a corrected price). Anything else, a yearly plan or a
 * comp made by hand, is left as it is: moving it would change its
 * interval or currency and bill it at once.
 */
function onLadder(price: Stripe.Price, rungs: LadderPrice[]): boolean {
  if (rungs.some((r) => r.id === price.id)) return true;
  const product = productId(price.product);
  return (
    product !== "" &&
    rungs.some((r) => r.product === product) &&
    price.currency === CURRENCY &&
    price.recurring?.interval === "month" &&
    price.recurring?.interval_count === 1
  );
}

// ---------------------------------------------------------------------
// The billing row

interface StoredBilling extends BillingRow {
  user_id: string;
  stripe_customer_id: string;
  stripe_subscription_id: string | null;
}

const BILLING_COLUMNS =
  "user_id, stripe_customer_id, stripe_subscription_id, status, ladder_month, price_cents, next_price_cents, current_period_end, cancel_at_period_end";

function publicRow(row: BillingRow): BillingRow {
  return {
    status: row.status,
    ladder_month: row.ladder_month,
    price_cents: row.price_cents,
    next_price_cents: row.next_price_cents,
    current_period_end: row.current_period_end,
    cancel_at_period_end: row.cancel_at_period_end,
  };
}

async function billingBy(
  db: SupabaseClient,
  column: "user_id" | "stripe_customer_id",
  value: string
): Promise<StoredBilling | null> {
  const { data, error } = await db
    .from("billing")
    .select(BILLING_COLUMNS)
    .eq(column, value)
    .maybeSingle();
  if (error) throw new Error(`billing read failed: ${error.message}`);
  return (data as unknown as StoredBilling | null) ?? null;
}

/** Stripe's answer for a customer id it can't see. */
function missingCustomer(e: unknown): boolean {
  const x = e as { code?: string; param?: string; message?: string } | null;
  return (
    x?.code === "resource_missing" &&
    (x.param === "customer" || /no such customer/i.test(x.message ?? ""))
  );
}

/**
 * Whether a stored customer can never be charged by this key: deleted in
 * the dashboard (Stripe cancelled its plans), or, on a live key, one the
 * key can't see at all (a test customer left behind by the switch to
 * live). On a test key a customer it can't see may be a live one, so
 * that throws, and nothing is forgotten.
 */
async function customerGone(
  stripe: Stripe,
  customerId: string,
  livemode: boolean | undefined
): Promise<boolean> {
  try {
    const customer = await stripe.customers.retrieve(customerId);
    return "deleted" in customer && customer.deleted === true;
  } catch (e) {
    if (livemode && (e as { code?: string } | null)?.code === "resource_missing") return true;
    throw e;
  }
}

/** A billing row's plan columns with no plan in them. */
const NO_PLAN_ROW: BillingRow = {
  status: null,
  ladder_month: 0,
  price_cents: null,
  next_price_cents: null,
  current_period_end: null,
  cancel_at_period_end: false,
};

/**
 * The account's Stripe customer, made on first need. The idempotency
 * key makes two taps one customer; a lost insert race re-reads the
 * winner's row. A stored customer this key can never charge (deleted, or
 * the other mode's) is replaced, under a key of its own so Stripe never
 * replays the old one.
 */
export async function ensureCustomer(
  deps: BillingDeps,
  userId: string,
  email: string | null
): Promise<string> {
  const existing = await billingBy(deps.db, "user_id", userId);
  if (existing) {
    const stale = existing.stripe_customer_id;
    if (!(await customerGone(deps.stripe, stale, deps.livemode))) return stale;
    const customer = await deps.stripe.customers.create(
      { ...(email ? { email } : {}), metadata: { user_id: userId } },
      { idempotencyKey: `ethos-customer-${userId}-${stale}` }
    );
    const { error } = await deps.db
      .from("billing")
      .update({ stripe_customer_id: customer.id, stripe_subscription_id: null, ...NO_PLAN_ROW })
      .eq("user_id", userId)
      .eq("stripe_customer_id", stale);
    if (error) throw new Error(`billing write failed: ${error.message}`);
    console.error(`billing: ${userId} moved off ${stale}, which this key can't charge, to ${customer.id}`);
    // Another request may have replaced it first; the row says which won.
    return (await billingBy(deps.db, "user_id", userId))?.stripe_customer_id ?? customer.id;
  }

  const customer = await deps.stripe.customers.create(
    { ...(email ? { email } : {}), metadata: { user_id: userId } },
    { idempotencyKey: `ethos-customer-${userId}` }
  );
  const { error } = await deps.db
    .from("billing")
    .insert({ user_id: userId, stripe_customer_id: customer.id });
  if (!error) return customer.id;
  if (error.code === UNIQUE_VIOLATION) {
    const winner = await billingBy(deps.db, "user_id", userId);
    if (winner) return winner.stripe_customer_id;
  }
  throw new Error(`billing insert failed: ${error.message}`);
}

// ---------------------------------------------------------------------
// Reading Stripe's truth

/** Paid months of one subscription: paid invoices for its creation or a renewal. */
export async function paidMonths(
  stripe: Stripe,
  subscriptionId: string
): Promise<number> {
  let count = 0;
  let after: string | undefined;
  for (;;) {
    const page = await stripe.invoices.list({
      subscription: subscriptionId,
      status: "paid",
      limit: 100,
      ...(after ? { starting_after: after } : {}),
    });
    for (const invoice of page.data) {
      if (invoice.status !== "paid") continue;
      if (!invoice.billing_reason || !MONTH_REASONS.includes(invoice.billing_reason)) continue;
      const owner = invoice.parent?.subscription_details?.subscription;
      const ownerId = typeof owner === "string" ? owner : owner?.id;
      if (ownerId && ownerId !== subscriptionId) continue;
      count++;
    }
    const last = page.data[page.data.length - 1];
    if (!page.has_more || !last) return count;
    after = last.id;
  }
}

interface Plan {
  sub: Stripe.Subscription;
  months: number;
}

function entitledRank(status: string): number {
  return isEntitled(status) ? 2 : isLive(status) ? 1 : 0;
}

/**
 * The plan this account is on: the newest candidate, or with several,
 * the one with the most paid months (then the one Premium runs on, then
 * the newest). Nothing is cancelled automatically; a duplicate is
 * logged for a person to look at. Checkout closes older sessions so one
 * should never start, and an in-app cancel ends every live plan.
 */
async function currentPlan(
  stripe: Stripe,
  customerId: string,
  subs: Stripe.Subscription[]
): Promise<Plan | null> {
  const newest = [...subs].sort((a, b) => b.created - a.created);
  const candidates = newest.filter((s) => CANDIDATE_STATUSES.includes(s.status));
  const pool = candidates.length > 0 ? candidates : newest.slice(0, 1);
  if (pool.length === 0) return null;
  if (pool.length === 1) {
    return { sub: pool[0], months: await paidMonths(stripe, pool[0].id) };
  }

  const counted = await Promise.all(
    pool.map(async (sub) => ({ sub, months: await paidMonths(stripe, sub.id) }))
  );
  counted.sort(
    (a, b) =>
      b.months - a.months ||
      entitledRank(b.sub.status) - entitledRank(a.sub.status) ||
      b.sub.created - a.sub.created
  );
  const live = counted.filter((p) => isLive(p.sub.status));
  if (live.length > 1) {
    console.error(
      `billing: ${live.length} live plans on ${customerId}; kept ${counted[0].sub.id} ` +
        `(${counted[0].months} paid), left ${live
          .filter((p) => p !== counted[0])
          .map((p) => `${p.sub.id} (${p.months} paid)`)
          .join(", ")} for a person to look at`
    );
  }
  return counted[0];
}

/**
 * The plan's item: `period` dates the plan, `step` is the item the
 * ladder may move. Checkout makes exactly one; with any other count the
 * dates still read from the first, but nothing is stepped, because
 * moving one item of several would charge an amount nobody was shown.
 */
function planItem(sub: Stripe.Subscription): {
  period: Stripe.SubscriptionItem | null;
  step: Stripe.SubscriptionItem | null;
} {
  const items = sub.items?.data ?? [];
  if (items.length !== 1) {
    console.error(`billing: ${sub.id} has ${items.length} items; the ladder steps only one`);
  }
  return { period: items[0] ?? null, step: items.length === 1 ? items[0] : null };
}

/**
 * Set to end when the paid period runs out, or sooner. A cancel date
 * later than that (one support can pick in the dashboard) still renews
 * at least once first, so the plan is not ending yet: it shows its next
 * charge, and cancel can still bring the end forward to this period.
 */
function endsThisPeriod(sub: Stripe.Subscription): boolean {
  if (sub.cancel_at_period_end) return true;
  if (sub.cancel_at == null) return false;
  const end = sub.items?.data?.[0]?.current_period_end ?? null;
  return end == null || sub.cancel_at <= end;
}

/**
 * What ends a plan at the end of its paid period. A cancel date already
 * set is moved to the period's end rather than mixed with the flag.
 */
function cancelAtPeriodEnd(sub: Stripe.Subscription): Stripe.SubscriptionUpdateParams {
  const end = sub.items?.data?.[0]?.current_period_end ?? null;
  return sub.cancel_at != null && end != null
    ? { cancel_at: end }
    : { cancel_at_period_end: true };
}

// ---------------------------------------------------------------------
// Sync

interface Synced {
  userId: string;
  customerId: string;
  /** Every subscription the sync read, the plan's as stepped. */
  subs: Stripe.Subscription[];
  subscription: Stripe.Subscription | null;
  billing: BillingRow;
  premium: boolean;
  /** The rung step failed; everything else was written. */
  stepError: unknown;
  /** An ended plan's unpaid invoice did not void; everything else was written. */
  voidError: unknown;
}

/** Who a Stripe customer is; null (logged) when nobody we know. */
async function userForCustomer(
  deps: BillingDeps,
  customerId: string
): Promise<string | null> {
  const row = await billingBy(deps.db, "stripe_customer_id", customerId);
  if (row) return row.user_id;

  let claimed: string | null = null;
  try {
    const customer = await deps.stripe.customers.retrieve(customerId);
    claimed = "metadata" in customer ? customer.metadata?.user_id?.trim() || null : null;
  } catch (e) {
    if ((e as { code?: string })?.code !== "resource_missing") throw e;
  }
  if (!claimed) {
    console.error(`billing: customer ${customerId} names no user; not synced`);
    return null;
  }
  // Another product on the same Stripe account may keep its own kind of
  // user id here. Postgres would refuse it as a uuid, and the webhook
  // would answer 500 for days over a customer that was never ours.
  if (!USER_ID.test(claimed)) {
    console.error(
      `billing: customer ${customerId} names user ${JSON.stringify(claimed)}, not an Ethos id; not synced`
    );
    return null;
  }
  const theirs = await billingBy(deps.db, "user_id", claimed);
  if (theirs && theirs.stripe_customer_id !== customerId) {
    console.error(
      `billing: customer ${customerId} claims user ${claimed}, who is on ${theirs.stripe_customer_id}; not synced`
    );
    return null;
  }
  return claimed;
}

/** Who writes a paid plan's Premium. A code's Premium ('code') is given, and never written here. */
export type PaidSource = "stripe" | "apple";

/** A table this server's database does not have yet (a migration not applied): PostgREST's two answers. */
function missingTable(error: { code?: string } | null): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

/**
 * When the account's App Store Premium runs to (lib/apple-plan.ts), or
 * null when no App Store plan is running. Before migration 0042 is
 * applied there is no table, and so no App Store plan. A sandbox plan
 * counts only on an account meant to test with (lib/apple-sandbox.ts).
 */
export async function appleRunsTo(
  db: SupabaseClient,
  userId: string,
  now: Date
): Promise<Date | null> {
  const { data, error } = await db
    .from("apple_subscriptions")
    .select("environment, expires_at, grace_until, billing_retry, revoked_at")
    .eq("user_id", userId);
  if (error) {
    if (missingTable(error)) return null;
    throw new Error(`apple plan read failed: ${error.message}`);
  }
  return appleEntitlement(await rowsThatCount(db, userId, (data ?? []) as AppleSubscriptionRow[]), now);
}

/**
 * When the account's Stripe plan runs to, from the billing row the last
 * sync wrote, or null when no plan there gives Premium. Its period's end
 * is the date that sync gave Premium (`paidTo` in syncPass).
 */
async function stripeRunsTo(db: SupabaseClient, userId: string, now: Date): Promise<Date | null> {
  const { data, error } = await db
    .from("billing")
    .select("status, current_period_end")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    if (missingTable(error)) return null;
    throw new Error(`billing read failed: ${error.message}`);
  }
  const row = data as { status: string | null; current_period_end: string | null } | null;
  if (!row || !isEntitled(row.status)) return null;
  return row.current_period_end ? new Date(row.current_period_end) : now;
}

/**
 * Premium on the profile, for one paid source: Stripe's sync and the App
 * Store's (lib/apple-billing.ts) both write through here (design.md A8).
 * A running plan writes premium with its source and a backstop expiry
 * (its paid time plus BACKSTOP_MS, so a lost ending still ends it); an
 * ended one clears ONLY a premium its own source wrote. A premium given
 * by code is never touched. Returns the account's premium afterwards.
 *
 * Two paid plans at once (bought on the web, then through the App Store
 * outside the app) hand Premium between them, both ways:
 *   - the source writing stands back while the other's Premium runs
 *     longer, and takes over when its own runs longer, so a lost event on
 *     one never ends Premium while the other is paid;
 *   - when the source that wrote Premium ends, the other, if it is still
 *     running, takes it over in the same write. It stood back while the
 *     first ran, so nothing else would ever write it.
 */
export async function writePaidPremium(
  db: SupabaseClient,
  userId: string,
  source: PaidSource,
  entitled: boolean,
  paidUntil: Date | null,
  now: Date
): Promise<boolean> {
  const { data, error } = await db
    .from("profiles")
    .select("premium, premium_until, premium_source")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`profile read failed: ${error.message}`);
  const profile = data as {
    premium: boolean | null;
    premium_until: string | null;
    premium_source: string | null;
  } | null;
  // A premium this source did not write, still running. A code's premium
  // has no end; one that somehow ran out is no reason to withhold a paid one.
  const given =
    Boolean(profile?.premium) &&
    profile?.premium_source !== source &&
    (!profile?.premium_until || new Date(profile.premium_until) > now);
  const other: PaidSource = source === "stripe" ? "apple" : "stripe";

  if (entitled) {
    const until = new Date((paidUntil ?? now).getTime() + BACKSTOP_MS);
    // The other paid plan wrote it and runs at least as long: leave it.
    // A code, or anything else, is left whatever its date.
    const outlasted =
      profile?.premium_source === other &&
      profile.premium_until != null &&
      new Date(profile.premium_until) < until;
    if (given && !outlasted) return true;
    const { error: writeError } = await db.from("profiles").upsert(
      {
        user_id: userId,
        premium: true,
        premium_source: source,
        premium_until: until.toISOString(),
      },
      { onConflict: "user_id" }
    );
    if (writeError) throw new Error(`premium write failed: ${writeError.message}`);
    return true;
  }

  if (profile?.premium_source === source) {
    const otherUntil =
      other === "apple" ? await appleRunsTo(db, userId, now) : await stripeRunsTo(db, userId, now);
    const patch = otherUntil
      ? {
          premium: true,
          premium_source: other,
          premium_until: new Date(otherUntil.getTime() + BACKSTOP_MS).toISOString(),
        }
      : { premium: false, premium_until: null, premium_source: null };
    const { error: clearError } = await db
      .from("profiles")
      .update(patch)
      .eq("user_id", userId)
      .eq("premium_source", source);
    if (clearError) throw new Error(`premium clear failed: ${clearError.message}`);
    return otherUntil != null;
  }
  return given;
}

/** Stripe's Premium: the sync's own call into writePaidPremium. */
function writeEntitlement(
  db: SupabaseClient,
  userId: string,
  entitled: boolean,
  paidUntil: Date | null,
  now: Date
): Promise<boolean> {
  return writePaidPremium(db, userId, "stripe", entitled, paidUntil, now);
}

/**
 * Move a live plan's item to the rung for month + 1. Null when it is
 * already there. Never moves it down: paid months only ever grow, so an
 * item on a later rung means this sync read Stripe before a newer one
 * did, and stepping back would charge more than the ladder promised.
 */
async function stepRung(
  stripe: Stripe,
  sub: Stripe.Subscription,
  item: Stripe.SubscriptionItem,
  months: number
): Promise<Stripe.Subscription | null> {
  const rungs = await ladderPrices(stripe);
  const next = rungFor(rungs, months + 1);
  if (item.price.id === next.id) return null;
  if (!onLadder(item.price, rungs)) {
    console.error(`billing: ${sub.id} is on ${item.price.id}, not a ladder price; left as it is`);
    return null;
  }
  const at = monthForLookupKey(item.price.lookup_key);
  if (at !== null && rungIndex(at) > rungIndex(months + 1)) {
    console.error(
      `billing: ${sub.id} is on month ${at}'s price with ${months} paid; left there, never stepped back`
    );
    return null;
  }
  return stripe.subscriptions.update(
    sub.id,
    { items: [{ id: item.id, price: next.id }], proration_behavior: "none" },
    { idempotencyKey: `ethos-ladder-${sub.id}-${months + 1}` }
  );
}

/** A sync gives up and throws (so Stripe retries) after this many reads that kept changing. */
const MAX_SYNC_PASSES = 3;

/**
 * What one pass read, as a string two reads can be compared by: every
 * subscription's status, cancel, end and items, and the plan's paid
 * months (a renewal paid an hour after its period rolled changes nothing
 * else).
 */
function readPrint(subs: Stripe.Subscription[], months: number): string {
  return JSON.stringify({
    months,
    subs: subs
      .map((s) => [
        s.id,
        s.status,
        s.cancel_at_period_end,
        s.cancel_at ?? null,
        s.ended_at ?? null,
        (s.items?.data ?? []).map((i) => [
          i.id,
          i.price?.id ?? null,
          i.current_period_end ?? null,
          i.quantity ?? 1,
        ]),
      ])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  });
}

/**
 * The sync, checked after it writes. Stripe delivers events at once and
 * in no order, so two syncs can overlap, and the writes are plain
 * overwrites: one that read Stripe before a change and wrote after a
 * newer sync would leave the older state standing (Premium on after a
 * plan ended, or off after it started), with no event left to fix it.
 * So after its writes a pass reads Stripe again: unchanged, any later
 * change has its own event whose sync reads and writes after this one;
 * changed, the pass runs again from the fresh read. Reading again BEFORE
 * writing would leave the window open.
 */
async function syncInner(
  deps: BillingDeps,
  customerId: string
): Promise<Synced | null> {
  const userId = await userForCustomer(deps, customerId);
  if (!userId) return null;

  for (let pass = 1; ; pass++) {
    const out = await syncPass(deps, customerId, userId);
    if (!out) return null;
    if (out.print === null) return out.synced; // nothing left in Stripe to check against
    const subs = (
      await deps.stripe.subscriptions.list({ customer: customerId, status: "all", limit: 20 })
    ).data;
    const planId = out.synced.subscription?.id ?? null;
    const months = planId ? await paidMonths(deps.stripe, planId) : 0;
    if (readPrint(subs, months) === out.print) return out.synced;
    if (pass >= MAX_SYNC_PASSES) {
      throw new Error(`billing: ${customerId} kept changing while it synced; Stripe will retry`);
    }
  }
}

/** One read of Stripe and every write it implies. */
async function syncPass(
  deps: BillingDeps,
  customerId: string,
  userId: string
): Promise<{ synced: Synced; print: string | null } | null> {
  const { stripe, db } = deps;
  const now = deps.now?.() ?? new Date();

  let subs: Stripe.Subscription[];
  try {
    subs = (
      await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 20 })
    ).data;
  } catch (e) {
    if (missingCustomer(e) && (await customerGone(stripe, customerId, deps.livemode))) {
      return { synced: await forgetPlan(deps, customerId, userId, now), print: null };
    }
    throw e;
  }
  const plan = await currentPlan(stripe, customerId, subs);
  const sub = plan?.sub ?? null;
  const months = plan?.months ?? 0;
  const status = sub?.status ?? null;
  const live = isLive(status);
  const { period, step } = sub ? planItem(sub) : { period: null, step: null };

  const ending = Boolean(live && sub && endsThisPeriod(sub));
  // The day the paid time runs to: the period's end, or an earlier
  // cancel_at date when one is set. A plan that ended reads the day it
  // ended: one whose retries ran out had already rolled into a month
  // nobody paid for, and that month's end is no date to show anyone.
  let paidToS = period?.current_period_end ?? null;
  if (ending && sub?.cancel_at != null && (paidToS == null || sub.cancel_at < paidToS)) {
    paidToS = sub.cancel_at;
  }
  if (sub && ENDED_STATUSES.includes(sub.status) && sub.ended_at != null) {
    paidToS = sub.ended_at;
  }
  const paidTo = paidToS != null ? new Date(paidToS * 1000) : null;

  const billing: BillingRow = {
    status,
    ladder_month: months,
    price_cents: months >= 1 ? priceForMonth(months) : null,
    next_price_cents: live && !ending ? priceForMonth(months + 1) : null,
    current_period_end: paidTo ? paidTo.toISOString() : null,
    cancel_at_period_end: ending,
  };

  const { error } = await db.from("billing").upsert(
    {
      user_id: userId,
      stripe_customer_id: customerId,
      stripe_subscription_id: sub?.id ?? null,
      ...billing,
      updated_at: now.toISOString(),
    },
    { onConflict: "user_id" }
  );
  if (error) {
    if (error.code === FOREIGN_KEY_VIOLATION) {
      // The user this customer names is gone, so a plan here charges an
      // account that no longer exists, with no way to cancel it from the
      // app: a Checkout paid after the account was deleted. End it. Only
      // plans on the ladder: a customer found by metadata alone may be
      // another product's on a shared Stripe account. A failure throws,
      // so the webhook answers 500 and Stripe retries until it is ended.
      const rungs = await ladderPrices(stripe);
      const ours = (s: Stripe.Subscription) => {
        const items = s.items?.data ?? [];
        return items.length > 0 && items.every((i) => onLadder(i.price, rungs));
      };
      const ended = await endPlans(stripe, customerId, ours);
      await voidEndedOn(stripe, customerId, ours);
      console.error(
        `billing: user ${userId} no longer exists; ${customerId} not synced` +
          (ended > 0 ? `; ended ${ended} plan(s), and any month already paid needs a refund by hand` : "")
      );
      return null;
    }
    throw new Error(`billing write failed: ${error.message}`);
  }

  const premium = await writeEntitlement(db, userId, isEntitled(status), paidTo, now);

  let subscription = sub;
  let stepError: unknown = null;
  if (sub && step && live && months >= 1) {
    try {
      subscription = (await stepRung(stripe, sub, step, months)) ?? sub;
    } catch (e) {
      stepError = e;
    }
  }
  // When the plan is not on its rung after all (the step failed, or the
  // plan is not one the ladder steps), say what the next renewal will
  // really charge, never the rung it missed.
  if (subscription && billing.next_price_cents != null) {
    const real = renewalCents(subscription);
    if (real !== billing.next_price_cents) {
      billing.next_price_cents = real;
      const { error: fixError } = await db
        .from("billing")
        .update({ next_price_cents: real })
        .eq("user_id", userId);
      if (fixError) throw new Error(`billing write failed: ${fixError.message}`);
    }
  }

  // Last, so it never holds back the copy or the step: an ended plan's
  // unpaid invoice can no longer be paid.
  let voidError: unknown = null;
  const ended = new Set(subs.filter((x) => x.status === "canceled").map((x) => x.id));
  if (ended.size > 0) {
    try {
      await voidUnpaid(stripe, customerId, ended);
    } catch (e) {
      voidError = e;
    }
  }

  const read = subscription
    ? subs.map((x) => (x.id === subscription.id ? subscription : x))
    : subs;
  return {
    synced: { userId, customerId, subs: read, subscription, billing, premium, stepError, voidError },
    // What Stripe should hold now: the read, with the plan as stepped.
    print: readPrint(read, sub ? months : 0),
  };
}

/**
 * The row of a customer this key can never charge (a test customer after
 * the switch to live keys) no longer shows its plan, and the Premium it
 * gave ends. The customer id stays until checkout replaces it.
 */
async function forgetPlan(
  deps: BillingDeps,
  customerId: string,
  userId: string,
  now: Date
): Promise<Synced> {
  const { error } = await deps.db
    .from("billing")
    .update({ stripe_subscription_id: null, ...NO_PLAN_ROW, updated_at: now.toISOString() })
    .eq("user_id", userId)
    .eq("stripe_customer_id", customerId);
  if (error) throw new Error(`billing write failed: ${error.message}`);
  const premium = await writeEntitlement(deps.db, userId, false, null, now);
  console.error(`billing: ${customerId} can't be charged by this key; ${userId}'s plan cleared`);
  return {
    userId,
    customerId,
    subs: [],
    subscription: null,
    billing: { ...NO_PLAN_ROW },
    premium,
    stepError: null,
    voidError: null,
  };
}

/** What the plan's next renewal charges as Stripe has it: every item, at its quantity. */
function renewalCents(sub: Stripe.Subscription): number | null {
  let total = 0;
  for (const item of sub.items?.data ?? []) {
    if (item.price?.unit_amount == null) return null;
    total += item.price.unit_amount * (item.quantity ?? 1);
  }
  return total;
}

/**
 * The unpaid invoices of these ended plans, voided. When the retries run
 * out Stripe cancels the plan but leaves its declined renewal open (or
 * uncollectible), still payable from the failed-payment email or the
 * portal's invoice history: paying it would buy a month Premium never
 * covers. Returns how many it voided.
 */
async function voidUnpaid(
  stripe: Stripe,
  customerId: string,
  ended: ReadonlySet<string>
): Promise<number> {
  if (ended.size === 0) return 0;
  let voided = 0;
  for (const status of ["open", "uncollectible"] as const) {
    let after: string | undefined;
    for (let pass = 0; pass < 50; pass++) {
      const page = await stripe.invoices.list({
        customer: customerId,
        status,
        limit: 100,
        ...(after ? { starting_after: after } : {}),
      });
      // A voided invoice leaves the status filter, so the cursor is the
      // last one left as it is.
      let kept: string | undefined;
      for (const invoice of page.data) {
        const owner = invoice.parent?.subscription_details?.subscription;
        const ownerId = typeof owner === "string" ? owner : owner?.id;
        if (!ownerId || !ended.has(ownerId)) {
          kept = invoice.id;
          continue;
        }
        await stripe.invoices.voidInvoice(invoice.id, {}, { idempotencyKey: `ethos-void-${invoice.id}` });
        voided++;
      }
      if (!page.has_more) break;
      after = kept ?? after;
    }
  }
  return voided;
}

/**
 * Account deletion and the deleted-user backstop: the unpaid invoices of
 * every ended plan on the customer that `which` picks, voided, so nothing
 * on an account that is gone can still be paid.
 */
export async function voidEndedInvoices(
  stripe: Stripe,
  customerId: string,
  opts: { which?: (sub: Stripe.Subscription) => boolean; livemode?: boolean } = {}
): Promise<number> {
  try {
    return await voidEndedOn(stripe, customerId, opts.which ?? (() => true));
  } catch (e) {
    // The other mode's customer: nothing on it can be paid with this key.
    if (missingCustomer(e) && (await customerGone(stripe, customerId, opts.livemode))) return 0;
    throw e;
  }
}

async function voidEndedOn(
  stripe: Stripe,
  customerId: string,
  which: (sub: Stripe.Subscription) => boolean
): Promise<number> {
  const ended = new Set<string>();
  let after: string | undefined;
  for (;;) {
    const page = await stripe.subscriptions.list({
      customer: customerId,
      status: "canceled",
      limit: 100,
      ...(after ? { starting_after: after } : {}),
    });
    for (const sub of page.data) if (which(sub)) ended.add(sub.id);
    const last = page.data[page.data.length - 1];
    if (!page.has_more || !last) break;
    after = last.id;
  }
  return voidUnpaid(stripe, customerId, ended);
}

/**
 * THE sync. Every webhook event lands here. Throws when anything fails,
 * the rung step and the voiding of an ended plan's invoice included, so
 * Stripe retries the event; returns null (logged, never thrown) for a
 * customer that is nobody we know.
 */
export async function syncCustomer(
  deps: BillingDeps,
  customerId: string
): Promise<SyncResult | null> {
  const synced = await syncInner(deps, customerId);
  if (!synced) return null;
  if (synced.stepError) throw synced.stepError;
  if (synced.voidError) throw synced.voidError;
  return { billing: synced.billing, premium: synced.premium };
}

/** The same sync for a person's own request: a failed step or void is logged, not theirs to see. */
async function syncForRoute(
  deps: BillingDeps,
  customerId: string
): Promise<Synced | null> {
  const synced = await syncInner(deps, customerId);
  if (synced?.stepError) {
    console.error(`billing: rung step failed for ${customerId}`, explain(synced.stepError));
  }
  if (synced?.voidError) {
    console.error(`billing: an ended plan's invoice didn't void for ${customerId}`, explain(synced.voidError));
  }
  return synced;
}

/** The profile's premium alone, for an account with no billing row. */
async function storedPremium(
  db: SupabaseClient,
  userId: string,
  now: Date
): Promise<boolean> {
  const { data, error } = await db
    .from("profiles")
    .select("premium, premium_until")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`profile read failed: ${error.message}`);
  const profile = data as { premium: boolean | null; premium_until: string | null } | null;
  if (!profile?.premium) return false;
  return !profile.premium_until || new Date(profile.premium_until) > now;
}

/** Sync the account behind a user id. No billing row: nothing to ask Stripe. */
export async function syncUser(deps: BillingDeps, userId: string): Promise<SyncResult> {
  const now = deps.now?.() ?? new Date();
  const row = await billingBy(deps.db, "user_id", userId);
  if (!row) return { billing: null, premium: await storedPremium(deps.db, userId, now) };
  const synced = await syncForRoute(deps, row.stripe_customer_id);
  if (!synced) return { billing: publicRow(row), premium: await storedPremium(deps.db, userId, now) };
  return { billing: synced.billing, premium: synced.premium };
}

/** The account's plan, synced; 404 when it has none. */
async function syncedPlan(
  deps: BillingDeps,
  userId: string
): Promise<Synced & { subscription: Stripe.Subscription }> {
  const row = await billingBy(deps.db, "user_id", userId);
  if (!row) throw new BillingError(404, NO_PLAN);
  const synced = await syncForRoute(deps, row.stripe_customer_id);
  const sub = synced?.subscription;
  // A first payment still pending, or one that never came, never started a plan.
  if (!synced || !sub || NEVER_STARTED.includes(sub.status)) {
    throw new BillingError(404, NO_PLAN);
  }
  return { ...synced, subscription: sub };
}

// ---------------------------------------------------------------------
// Cancel and resume

/**
 * After a Stripe write that went through: the synced copy, or, when that
 * sync fails, `fallback`, built from what Stripe now holds. A change that
 * happened is never answered as one that didn't; the webhook the change
 * fires repairs the copy.
 */
async function afterWrite(
  deps: BillingDeps,
  customerId: string,
  fallback: SyncResult
): Promise<SyncResult> {
  try {
    const after = await syncForRoute(deps, customerId);
    return after ? { billing: after.billing, premium: after.premium } : fallback;
  } catch (e) {
    console.error(
      `billing: Stripe changed ${customerId}, but the copy didn't sync; the webhook will repair it`,
      explain(e)
    );
    return fallback;
  }
}

/** A renewal was declined: Stripe is retrying it, or the retries ran out on a plan it keeps open. */
const DECLINED_STATUSES: readonly string[] = ["past_due", "unpaid"];

/**
 * Cancel. A paid month runs out: Premium runs until the period's end,
 * and the plan keeps its place on the ladder until the cancel takes
 * effect. A declined plan ends now instead, and the renewal Stripe was
 * retrying is voided: set to end later, it stays open and Stripe keeps
 * retrying it, so someone who cancelled because their card was declined
 * could still be charged for the month they declined. Premium ends with
 * it, which is honest: it was only on while the retries ran.
 *
 * Every live plan on the account is cancelled, the one it reads last. A
 * duplicate should never exist (createCheckout closes older Checkouts),
 * but if one slipped through, cancelling only the plan the app shows
 * would leave the other billing after the person thought they had
 * stopped, and it would become "the plan" once the first one ended.
 */
export async function cancelPlan(deps: BillingDeps, userId: string): Promise<SyncResult> {
  const synced = await syncedPlan(deps, userId);
  const sub = synced.subscription;
  if (!isLive(sub.status)) throw new BillingError(409, ENDED);
  const declined = (s: Stripe.Subscription) => DECLINED_STATUSES.includes(s.status);
  const toEnd = synced.subs
    .filter((s) => isLive(s.status) && (declined(s) || !endsThisPeriod(s)))
    .sort((a, b) => Number(a.id === sub.id) - Number(b.id === sub.id));
  if (toEnd.length === 0) throw new BillingError(409, ALREADY_ENDING);

  const endedNow = new Set<string>();
  let endedAt: number | null = null;
  for (const s of toEnd) {
    if (declined(s)) {
      const ended = await deps.stripe.subscriptions.cancel(s.id);
      endedNow.add(s.id);
      if (s.id === sub.id) endedAt = ended.ended_at ?? null;
    } else {
      await deps.stripe.subscriptions.update(s.id, cancelAtPeriodEnd(s));
    }
  }
  // The sync's own void step, run here so it never waits on the copy
  // syncing. A failure is logged, not answered: the plan did end, Stripe
  // stops collecting an ended plan's invoices, and the deleted event's
  // sync voids it and throws until it has.
  if (endedNow.size > 0) {
    try {
      await voidUnpaid(deps.stripe, synced.customerId, endedNow);
    } catch (e) {
      console.error(`billing: a cancelled declined plan's invoice didn't void for ${synced.customerId}`, explain(e));
    }
  }

  const now = deps.now?.() ?? new Date();
  return afterWrite(deps, synced.customerId, endedNow.has(sub.id)
    ? {
        // What Stripe holds: the plan ended, and Premium with it. A code's
        // Premium, if any, comes back with the webhook's sync.
        billing: {
          ...synced.billing,
          status: "canceled",
          next_price_cents: null,
          cancel_at_period_end: false,
          current_period_end: new Date(endedAt != null ? endedAt * 1000 : now.getTime()).toISOString(),
        },
        premium: false,
      }
    : {
        billing: { ...synced.billing, cancel_at_period_end: true, next_price_cents: null },
        premium: synced.premium,
      });
}

/**
 * Undo a pending cancel. The plan never ended, so it keeps its month
 * and its next price. A plan that already ended cannot come back: a new
 * one starts at month 1 through checkout.
 */
export async function resumePlan(deps: BillingDeps, userId: string): Promise<SyncResult> {
  const synced = await syncedPlan(deps, userId);
  const sub = synced.subscription;
  if (!isLive(sub.status)) throw new BillingError(409, ENDED);
  if (!synced.billing.cancel_at_period_end) {
    return { billing: synced.billing, premium: synced.premium };
  }

  let updated = await deps.stripe.subscriptions.update(
    sub.id,
    sub.cancel_at_period_end ? { cancel_at_period_end: false } : { cancel_at: "" }
  );
  // A cancel_at date can outlive the flag; clear it too. Still ending if
  // this fails, which is close to unchanged, so it may answer 502.
  if (updated.cancel_at != null) {
    updated = await deps.stripe.subscriptions.update(sub.id, { cancel_at: "" });
  }
  // An earlier cancel date may have shortened the end the row showed.
  const end = updated.items?.data?.[0]?.current_period_end;
  return afterWrite(deps, synced.customerId, {
    billing: {
      ...synced.billing,
      status: updated.status,
      cancel_at_period_end: false,
      next_price_cents:
        renewalCents(updated) ?? priceForMonth(synced.billing.ladder_month + 1),
      current_period_end:
        end != null ? new Date(end * 1000).toISOString() : synced.billing.current_period_end,
    },
    premium: synced.premium,
  });
}

// ---------------------------------------------------------------------
// Checkout and the portal

/**
 * The words above Checkout's pay button: the whole ladder, the renewal
 * and the reset rule, before anyone pays (Australian Consumer Law).
 * Built from LADDER_CENTS so it can never disagree with the charge.
 */
export function checkoutDisclosure(): string {
  const [first, ...rest] = LADDER_CENTS.map(formatAud);
  const floor = rest[rest.length - 1];
  const between = rest.slice(0, -1).join(", ");
  return (
    `Renews monthly until you cancel. ${first} for the first month, then a dollar less ` +
    `each month you stay: ${between}, and ${floor} from month ${FLOOR_MONTH} on. ` +
    `Cancel any time and Premium runs to the end of the month you paid for. ` +
    `If your plan ends, a new one starts again at ${first}. ` +
    `A declined card keeps your place while we retry.`
  );
}

/**
 * Close every Checkout this customer still has open, so it can never be
 * paid. A session paid (or lapsed) since the list is no longer open and
 * is skipped: its plan, if any, is in Stripe now for the caller to find.
 */
async function expireOpenCheckouts(stripe: Stripe, customerId: string): Promise<void> {
  // Each pass re-lists from the top: an expired session drops out of the
  // "open" filter, so a cursor on it would point nowhere.
  for (let pass = 0; pass < 10; pass++) {
    const page = await stripe.checkout.sessions.list({
      customer: customerId,
      status: "open",
      limit: 100,
    });
    for (const session of page.data) {
      try {
        await stripe.checkout.sessions.expire(session.id);
      } catch (e) {
        const now = await stripe.checkout.sessions.retrieve(session.id);
        if (now.status === "open") throw e;
      }
    }
    if (!page.has_more) return;
  }
  throw new Error(`billing: ${customerId} still has open Checkout Sessions after 10 passes`);
}

/** Whether the customer has a plan running, or one whose first payment is pending. */
async function hasPlan(stripe: Stripe, customerId: string): Promise<boolean> {
  const subs = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 20 });
  return subs.data.some((s) => CANDIDATE_STATUSES.includes(s.status));
}

/**
 * The checkout route's answer when the account already has a plan: open
 * the portal, never a second plan. A first payment still pending counts
 * (a debit that settles over days, or a confirmation left unfinished):
 * the portal's invoices are where it can be finished.
 */
export function hasPlanToManage(status: string | null | undefined): boolean {
  return status != null && CANDIDATE_STATUSES.includes(status);
}

export type CheckoutOutcome = { url: string } | { manage: true } | { manage: "apple" };

/**
 * A Checkout Session for a NEW plan on month 1's price: its URL, or
 * `{ manage: true }` when a plan turned up while the older Checkouts were
 * being closed.
 *
 * Never a second plan beside an App Store one: an account whose App Store
 * plan is running answers `{ manage: "apple" }` (its plan is managed in
 * the Apple Account), and the iPhone app's own request is refused with a
 * 403, since the app buys only through the App Store (3.1.1, design.md
 * A8). Both are answered before Stripe is asked anything.
 *
 * Two open Checkouts would be two plans, both billed every month: a
 * second tap (another tab, phone then laptop) makes a new session while
 * the first is still payable. So every older open one is closed first,
 * then Stripe is asked again for a plan (one paid a moment ago is no
 * longer open, so the close cannot catch it), and the new session lasts
 * half an hour rather than a day.
 */
export async function createCheckout(
  deps: BillingDeps,
  opts: { userId: string; email: string | null; site: string; returnTo: string }
): Promise<CheckoutOutcome> {
  if (inEthosShell(deps.userAgent)) throw new BillingError(403, IN_APP_CHECKOUT);
  if (await appleRunsTo(deps.db, opts.userId, deps.now?.() ?? new Date())) {
    return { manage: "apple" };
  }
  // Verify the ladder before anything is made, so a wrong price stops here.
  const first = rungFor(await ladderPrices(deps.stripe), 1);
  const customer = await ensureCustomer(deps, opts.userId, opts.email);
  await expireOpenCheckouts(deps.stripe, customer);
  if (await hasPlan(deps.stripe, customer)) return { manage: true };

  const nowS = Math.floor((deps.now?.() ?? new Date()).getTime() / 1000);
  const session = await deps.stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    line_items: [{ price: first.id, quantity: 1 }],
    client_reference_id: opts.userId,
    metadata: { user_id: opts.userId },
    subscription_data: { metadata: { user_id: opts.userId } },
    success_url: `${opts.site}/you?checkout=done`,
    cancel_url: `${opts.site}${opts.returnTo}`,
    allow_promotion_codes: false,
    // Everyone pays the A$ amount the paywall and the text below show,
    // never Stripe's conversion of it, nor a price in another currency.
    currency: CURRENCY,
    adaptive_pricing: { enabled: false },
    custom_text: { submit: { message: checkoutDisclosure() } },
    expires_at: nowS + CHECKOUT_TTL_S,
  });
  if (!session.url) throw new Error(`checkout session ${session.id} came back without a url`);
  return { url: session.url };
}

/** A customer portal session: card, invoices, cancel. Returns its URL. */
export async function openPortal(
  deps: BillingDeps,
  opts: { userId: string; site: string; returnTo: string; configuration?: string | null }
): Promise<string> {
  const row = await billingBy(deps.db, "user_id", opts.userId);
  if (!row) throw new BillingError(404, NO_PLAN);
  if (!row.stripe_subscription_id) {
    // Back from checkout before the webhook landed: ask Stripe.
    const synced = await syncForRoute(deps, row.stripe_customer_id);
    if (!synced?.subscription) throw new BillingError(404, NO_PLAN);
  }
  let session: Stripe.BillingPortal.Session;
  try {
    session = await deps.stripe.billingPortal.sessions.create({
      customer: row.stripe_customer_id,
      return_url: `${opts.site}${opts.returnTo}`,
      ...(opts.configuration ? { configuration: opts.configuration } : {}),
    });
  } catch (e) {
    // A customer this key can never charge: its row is cleared, and there's no plan here.
    if (!missingCustomer(e) || !(await customerGone(deps.stripe, row.stripe_customer_id, deps.livemode))) {
      throw e;
    }
    await syncForRoute(deps, row.stripe_customer_id);
    throw new BillingError(404, NO_PLAN);
  }
  return session.url;
}

/** Cancel now every plan on the customer that has not ended and `which` picks. */
async function endPlans(
  stripe: Stripe,
  customerId: string,
  which: (sub: Stripe.Subscription) => boolean
): Promise<number> {
  let ended = 0;
  let after: string | undefined;
  for (;;) {
    const page = await stripe.subscriptions.list({
      customer: customerId,
      status: "all",
      limit: 100,
      ...(after ? { starting_after: after } : {}),
    });
    for (const sub of page.data) {
      if (ENDED_STATUSES.includes(sub.status) || !which(sub)) continue;
      await stripe.subscriptions.cancel(sub.id);
      ended++;
    }
    const last = page.data[page.data.length - 1];
    if (!page.has_more || !last) return ended;
    after = last.id;
  }
}

/**
 * Account deletion: every Checkout still open is closed, then every plan
 * that has not ended is cancelled now, so a deleted account is never
 * charged again. Closing first matters: a Checkout paid in between has
 * made its plan by the time the cancel pass lists them, so it is caught.
 * Returns how many plans it ended. A customer a live key can't see (a
 * test customer after the switch to live) has nothing it could charge,
 * so it ends none; on a test key that fails closed.
 */
export async function endEveryPlan(
  stripe: Stripe,
  customerId: string,
  opts: { livemode?: boolean } = {}
): Promise<number> {
  try {
    await expireOpenCheckouts(stripe, customerId);
    return await endPlans(stripe, customerId, () => true);
  } catch (e) {
    if (missingCustomer(e) && (await customerGone(stripe, customerId, opts.livemode))) return 0;
    throw e;
  }
}

/**
 * Account deletion's last step at Stripe, once nothing on the customer
 * can be charged or paid: the customer itself, with the email and saved
 * card on it. Stripe keeps its own records of the payments it took.
 * Returns false for a customer already gone: deleted by an earlier try
 * whose answer was lost, or, on a live key, the other mode's.
 */
export async function deleteCustomer(
  stripe: Stripe,
  customerId: string,
  opts: { livemode?: boolean } = {}
): Promise<boolean> {
  try {
    await stripe.customers.del(customerId);
    return true;
  } catch (e) {
    if (missingCustomer(e) && (await customerGone(stripe, customerId, opts.livemode))) return false;
    throw e;
  }
}

// ---------------------------------------------------------------------
// HTTP: shared by the /api/billing routes

/** The customer id on a webhook event's object, whatever its type. */
export function customerIdOf(object: unknown): string | null {
  const customer = (object as { customer?: unknown } | null)?.customer;
  if (typeof customer === "string") return customer || null;
  const id = (customer as { id?: unknown } | null)?.id;
  return typeof id === "string" && id ? id : null;
}

/** NEXT_PUBLIC_SITE_URL, else the origin the request came to. */
export function siteFrom(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  return new URL(req.url).origin;
}

/** A same-origin path to come back to, or /you. Never another host. */
export function safeReturnPath(raw: unknown): string {
  const fallback = "/you";
  if (typeof raw !== "string") return fallback;
  const path = raw.trim();
  if (
    path.length === 0 ||
    path.length > 512 ||
    !path.startsWith("/") ||
    path.startsWith("//") ||
    /[\\\u0000-\u001f\u007f]/.test(path)
  ) {
    return fallback;
  }
  try {
    const base = "https://ethos.invalid";
    const url = new URL(path, base);
    if (url.origin !== base) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

function explain(e: unknown): string {
  if (e instanceof BillingError) return `${e.message}${e.detail ? ` (${e.detail})` : ""}`;
  if (e instanceof Error) return `${e.name}: ${e.message}`;
  return String(e);
}

function jsonError(status: number, error: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error, ...extra }, { status });
}

export type Guarded =
  | { ok: true; auth: AuthedUser; deps: BillingDeps }
  | { ok: false; res: NextResponse };

/**
 * The front door of every billing route but the webhook, in order:
 * 401 no session, 503 billing off, 403 an anonymous session where a
 * real account is needed, 429 too many tries (when `rate` names the
 * route's limiter key; real accounts get the user tier).
 */
export async function guardBillingRoute(
  req: Request,
  opts: { rate?: string; offMessage?: string; needsAccount?: boolean }
): Promise<Guarded> {
  const auth = await getUserFromAuthHeader(req.headers.get("authorization")).catch(
    () => null
  );
  if (!auth) {
    return { ok: false, res: jsonError(401, "That session has expired. Sign in and try again.") };
  }

  const stripe = stripeClient();
  const db = supabaseAdmin();
  if (!billingConfigured() || !stripe) {
    return {
      ok: false,
      res: jsonError(503, opts.offMessage ?? "Billing isn't switched on for this server."),
    };
  }
  if (!db) {
    return { ok: false, res: jsonError(503, "Accounts aren't configured on this server.") };
  }

  if (opts.needsAccount && auth.anonymous) {
    return {
      ok: false,
      res: jsonError(403, "Premium needs an account. Make one and everything you've practised stays.", {
        needsAccount: true,
      }),
    };
  }

  const verdict = opts.rate
    ? await consumeRateLimit(`${opts.rate}:u:${auth.id}`, auth.anonymous ? "anon" : "user")
    : null;
  if (verdict && !verdict.allowed) {
    return {
      ok: false,
      res: jsonError(
        429,
        verdict.window === "day"
          ? "That's the limit for today. Try again tomorrow."
          : "Too many tries. Give it an hour.",
        { retryAfterS: verdict.retryAfterS }
      ),
    };
  }

  return {
    ok: true,
    auth,
    deps: { stripe, db, livemode: stripeLivemode(), userAgent: req.headers.get("user-agent") },
  };
}

export type AccountGuarded =
  | { ok: true; auth: AuthedUser; db: SupabaseClient }
  | { ok: false; res: NextResponse };

/**
 * The same front door for a route that needs no Stripe (the App Store's
 * and Sign in with Apple's, plan 3.2 S): guardBillingRoute's order and
 * answers, without its Stripe check. 401 no session, 503 no database,
 * 403 an anonymous session where a real account is needed, 429 too many
 * tries on the user tier (`rate` names the route's limiter key).
 */
export async function guardAccountRoute(
  req: Request,
  opts: { rate: string; needsAccount?: boolean }
): Promise<AccountGuarded> {
  const auth = await getUserFromAuthHeader(req.headers.get("authorization")).catch(
    () => null
  );
  if (!auth) {
    return { ok: false, res: jsonError(401, "That session has expired. Sign in and try again.") };
  }
  const db = supabaseAdmin();
  if (!db) {
    return { ok: false, res: jsonError(503, "Accounts aren't configured on this server.") };
  }
  if (opts.needsAccount && auth.anonymous) {
    return {
      ok: false,
      res: jsonError(403, "Premium needs an account. Make one and everything you've practised stays.", {
        needsAccount: true,
      }),
    };
  }
  const verdict = await consumeRateLimit(`${opts.rate}:u:${auth.id}`, auth.anonymous ? "anon" : "user");
  if (!verdict.allowed) {
    return {
      ok: false,
      res: jsonError(
        429,
        verdict.window === "day"
          ? "That's the limit for today. Try again tomorrow."
          : "Too many tries. Give it an hour.",
        { retryAfterS: verdict.retryAfterS }
      ),
    };
  }
  return { ok: true, auth, db };
}

/** A failed billing call as the person reads it; the detail goes to the log. */
export function billingFailure(e: unknown, fallback: string): NextResponse {
  if (e instanceof BillingError) {
    if (e.status === 502) console.error("billing:", explain(e));
    return jsonError(e.status, e.message);
  }
  console.error("billing:", explain(e));
  return jsonError(502, fallback);
}
