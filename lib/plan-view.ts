/**
 * The price ladder as the app shows it (docs/ladder-spec.md): the plan's
 * state, its calendar, and every sentence a surface says about it.
 *
 * lib/pricing.ts counts months of an unbroken plan; the server's row
 * (lib/client-data.ts `BillingRow`) says where a plan stands. This file
 * turns the two into what a person reads: real dates ("From 24 Nov"),
 * the step the Paw stands on, and the words for the paywall, You's plan
 * card, the manage sheet, Settings, the checkout return and the monthly
 * drop. Pure, so it is tested whole (lib/plan-view.test.ts), and every
 * date is computed from a `today` the caller passes after mount, never
 * on the server (the React #418 guard).
 *
 * The spec's strings are here verbatim, as functions of the data. A
 * surface never writes its own copy of one.
 */
import { APPLE_STATUS, appleMayRenew, appleStatusAt } from "./apple-plan";
import { PERIOD_WORDS, planPeriodOf, type PlanPeriod } from "./premium-plans";
import { paywallV2Here, type PaywallV2Mode } from "./app-money";
import { inEthosShell } from "./native";
import type { AppleRead, AppleRow, BillingRow, ProfileRow } from "./client-data";
import {
  FIRST_PRICE_CENTS,
  FLOOR_MONTH,
  FLOOR_PRICE_CENTS,
  LADDER_CENTS,
  formatAud,
  priceForMonth,
} from "./pricing";

// ---------------------------------------------------------------------
// The calendar

/** Three letters, always: en-AU's Intl writes "Sept", which breaks a
    row of seven three-letter months by one glyph. */
const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG_MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Past this many days away, a date carries its year. */
export const YEAR_AFTER_DAYS = 300;

/**
 * `n` months after `from`, the way Stripe bills a monthly plan: keep the
 * anchor day and clamp it to the month's last day, then return to the
 * anchor day the month after. A plan anchored on 31 Jan renews on
 * 28 Feb, then 31 Mar. `day` is the anchor day (`from`'s own by
 * default); the result is a local calendar date at midnight.
 */
export function addMonths(from: Date, n: number, day = from.getDate()): Date {
  const y = from.getFullYear();
  const m = from.getMonth() + Math.trunc(n);
  const last = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(day, last));
}

/**
 * Where a plan's months fall: month `month` starts on `date`, and every
 * other month is counted from there on Stripe's anchor `day`.
 */
export interface LadderCalendar {
  month: number;
  date: Date;
  day: number;
}

/** A free account's calendar: month 1 starts today. */
export function calendarFromToday(today: Date): LadderCalendar {
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return { month: 1, date, day: date.getDate() };
}

/**
 * A live plan's calendar: month `m + 1` starts at `current_period_end`
 * (m = `ladder_month`), so month n starts `n - m - 1` months from there.
 * Null when the row has no period end to count from.
 *
 * The row carries no billing anchor, so the anchor day is the period
 * end's own. A plan anchored on the 31st whose period ends on 28 Feb
 * projects its later months on the 28th; the next sync, on 31 Mar,
 * puts them back.
 */
export function calendarFromBilling(row: Pick<BillingRow, "ladder_month" | "current_period_end">): LadderCalendar | null {
  const end = parseDate(row.current_period_end);
  if (!end) return null;
  const date = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const paid = Math.max(0, Math.floor(Number(row.ladder_month) || 0));
  return { month: paid + 1, date, day: date.getDate() };
}

/** The day month `n` of the plan starts. */
export function monthStart(cal: LadderCalendar, n: number): Date {
  return addMonths(cal.date, n - cal.month, cal.day);
}

const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Whole calendar days from `today` to `d` (negative in the past). */
export function daysBetween(today: Date, d: Date): number {
  return Math.round((midnight(d) - midnight(today)) / 86_400_000);
}

const withYear = (d: Date, today: Date) => Math.abs(daysBetween(today, d)) > YEAR_AFTER_DAYS;

/** "24 Nov", or "24 Nov 2027" more than 300 days from today. */
export function shortDate(d: Date, today: Date): string {
  const s = `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]}`;
  return withYear(d, today) ? `${s} ${d.getFullYear()}` : s;
}

/** "24 November", for a screen reader, which reads "Nov" as a word. */
export function longDate(d: Date, today: Date): string {
  const s = `${d.getDate()} ${LONG_MONTHS[d.getMonth()]}`;
  return withYear(d, today) ? `${s} ${d.getFullYear()}` : s;
}

const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Wed 23 Dec": a weekday before `shortDate`, three letters always (paywall v2 plan 3.2, `{endShort}`). */
export function dayAndDate(d: Date, today: Date): string {
  return `${SHORT_DAYS[d.getDay()]} ${shortDate(d, today)}`;
}

/** "Oct": the label under a step. */
export const monthName = (d: Date) => SHORT_MONTHS[d.getMonth()];

/**
 * The seven labels under the stair: each step's month ("Oct", "Nov",
 * ...), the floor's with a plus ("Apr+"). With no calendar (a plan whose
 * row has no date) the steps are counted instead: "1" to "7+".
 */
export function stepLabels(cal: LadderCalendar | null): string[] {
  return LADDER_CENTS.map((_, i) => {
    const n = i + 1;
    const base = cal ? monthName(monthStart(cal, n)) : String(n);
    return n === FLOOR_MONTH ? `${base}+` : base;
  });
}

function parseDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

// ---------------------------------------------------------------------
// The plan's state

/**
 * Every state a plan surface draws:
 * - `unknown`: a read failed or is still loading. A skeleton, never the
 *   free door and never A$0.00.
 * - `free`: no plan and no code. `ended`: a plan that ended (cancelled,
 *   or its retries ran out); it draws as free, and a new plan starts at
 *   month 1.
 * - `code`: Premium from an invite code, with no live plan.
 * - `active`: renewing, months 1 to 6. `floor`: renewing at the floor,
 *   month 7 on.
 * - `ending`: cancelled at period end. Premium runs to the end of the
 *   paid month. A past-due plan cancelled while its card is retried is
 *   ending too, and keeps `declined`.
 * - `pastDue`: a renewal was declined and Stripe is retrying it. Premium
 *   stays on and the plan keeps its place; the charge being retried is
 *   the next month's.
 * - `unpaid`: the retries ran out on a plan Stripe keeps open. The plan
 *   keeps its place, but Premium is off. One can be cancelled too
 *   (`cancelling`), and then ends at the period's end.
 * - `incomplete`: the first payment is pending.
 * - `apple`: an App Store plan (plan C1; design.md A8): renewing, set to
 *   end, in Apple's grace period or Apple retrying a declined renewal
 *   (`view.apple` says which). Apple bills it and Apple's own sheet
 *   manages it, so it has no month on the ladder and no price of ours. An
 *   App Store plan that ended draws as `ended`.
 */
export type PlanKind =
  | "unknown"
  | "free"
  | "code"
  | "active"
  | "floor"
  | "ending"
  | "pastDue"
  | "unpaid"
  | "incomplete"
  | "ended"
  | "apple";

/**
 * An App Store plan's state (Apple's statuses 1, 3 and 4,
 * developer.apple.com/documentation/appstoreserverapi/status):
 * - `renews`: active, renewing on `until`;
 * - `ending`: active, auto-renew off, Premium to `until`;
 * - `grace`: a renewal declined, Premium on while Apple retries, to `until`;
 * - `retry`: a renewal declined past the grace period, Premium off;
 * - `on`: the profile says Apple wrote Premium and the row couldn't be
 *   read, so no date is said.
 *
 * `trial` (paywall v2 plan 5.3, migration 0043): the running period is a
 * free trial (`renews` or `ending` only); `until` is then the trial's
 * last moment. Absent for anything else, and on a database before 0043.
 */
export type AppleState = "renews" | "ending" | "grace" | "retry" | "on";

export interface PlanView {
  kind: PlanKind;
  /** Months paid in a row on this plan (the row's `ladder_month`); 0 with no plan. */
  month: number;
  /** The step the Paw stands on, 1 to 7. */
  step: number;
  /** This month's price. A free account's is month 1's. */
  priceCents: number;
  /** What the next renewal charges; null when the plan is ending, has ended, or there is none. */
  nextPriceCents: number | null;
  /** The end of the paid month: the next renewal, or the day Premium stops when ending. */
  periodEnd: Date | null;
  /** Null for `unknown`, and for a plan whose row has no period end. */
  calendar: LadderCalendar | null;
  /** A plan is running: it renews or is being retried (Stripe's live statuses). */
  live: boolean;
  /** A renewal was declined (past due, or unpaid once the retries ran out), whatever else is true. */
  declined: boolean;
  /** Cancelled at the period's end and not yet ended. */
  cancelling: boolean;
  /**
   * An App Store plan's state and its end (kind `apple`); null otherwise.
   * `trial` while a free trial runs; `sandbox` when that end is a
   * customer's, handed in for a Sandbox trial whose own end Apple
   * shortened (lib/trial.ts `rowTrialEnd`, #779).
   */
  apple: { state: AppleState; until: Date | null; trial?: true; sandbox?: true; period?: PlanPeriod } | null;
}

/** Stripe's statuses a plan surface draws as a plan; any other ends it. */
const STATUS_KIND = new Map<string, PlanKind>([
  ["active", "active"],
  ["trialing", "active"],
  ["past_due", "pastDue"],
  ["unpaid", "unpaid"],
  ["incomplete", "incomplete"],
]);

/**
 * The plan state machine, from the two reads every plan surface makes.
 * `undefined` is a read that has not landed or failed; `null` is a read
 * that answered "none". A billing row with a live status decides alone;
 * otherwise the profile says code or free, and an ended row says ended.
 * `today` places a free account's month 1.
 *
 * `apple` is the account's App Store row (lib/client-data.ts
 * `fetchApplePlan`): null for none, undefined when it couldn't be read,
 * "billed" when it couldn't be read and the App Store wrote the account's
 * Premium. A running or retried one decides after a live Stripe plan; an
 * ended one draws as `ended`; "billed" with Premium on is billed by
 * Apple, with no date.
 */
export function planView(
  profile: ProfileRow | null | undefined,
  billing: BillingRow | null | undefined,
  today: Date,
  apple?: AppleRead,
  trialShown?: Date | null
): PlanView {
  if (billing === undefined) return unknownView();
  const status = billing?.status ?? null;
  const drawn = status != null ? STATUS_KIND.get(status) : undefined;

  if (billing && drawn) {
    const month = Math.max(0, Math.floor(Number(billing.ladder_month) || 0));
    const cancelling = Boolean(billing.cancel_at_period_end);
    const declined = drawn === "pastDue" || drawn === "unpaid";
    // Cancelled at period end: Premium runs to the end of the paid month.
    // A plan whose card is being retried can be cancelled too, and is
    // drawn ending with its decline kept. An unpaid plan cancelled stays
    // unpaid (Premium is off, so nothing "runs to" a date), marked
    // `cancelling` so no surface offers the cancel again.
    const ending = cancelling && (drawn === "active" || drawn === "pastDue");
    const kind: PlanKind = ending ? "ending" : drawn === "active" && month >= FLOOR_MONTH ? "floor" : drawn;
    const priceCents = billing.price_cents ?? priceForMonth(Math.max(1, month));
    const next =
      kind === "ending"
        ? null
        : (billing.next_price_cents ?? (kind === "incomplete" ? null : priceForMonth(month + 1)));
    return {
      kind,
      month,
      step: stepOf(month),
      priceCents,
      nextPriceCents: next,
      periodEnd: parseDate(billing.current_period_end),
      calendar: planCalendar(billing, drawn, month),
      live: kind !== "incomplete",
      declined,
      cancelling,
      apple: null,
    };
  }

  // An App Store plan that runs, or that Apple is still retrying, decides
  // next: no live Stripe plan stands beside it (checkout refuses one).
  const fromApple = apple === "billed" ? null : appleView(apple, today, trialShown ?? null);
  if (fromApple) return fromApple;

  if (profile === undefined) return unknownView();
  // The App Store wrote Premium and its row couldn't be read: billed by
  // Apple, with no date, never "from a code".
  if (profile?.premium && apple === "billed") return appleKind("on", null);
  const ended = Boolean(billing && status != null) || (Boolean(apple) && apple !== "billed");
  const kind: PlanKind = profile?.premium ? "code" : ended ? "ended" : "free";
  return {
    kind,
    month: 0,
    step: 1,
    priceCents: FIRST_PRICE_CENTS,
    nextPriceCents: null,
    periodEnd: null,
    calendar: calendarFromToday(today),
    live: false,
    declined: false,
    cancelling: false,
    apple: null,
  };
}

/**
 * The App Store row as a plan, or null when it gives none to draw: no
 * row, a row that couldn't be read (undefined), or one that ended
 * (expired or refunded), which draws as `ended` with the rest.
 *
 * `trialShown` is a Sandbox trial's end as a customer's (lib/trial.ts
 * `rowTrialEnd`, read by lib/use-plan.ts with StoreKit's period): a
 * running trial draws to it instead of Apple's shortened end, so TestFlight
 * and App Review read the dates the sheet said. The status stays Apple's.
 */
function appleView(row: AppleRow | null | undefined, today: Date, trialShown: Date | null): PlanView | null {
  if (!row) return null;
  const status = appleStatusAt(row, today);
  const date = (iso: string | null) => {
    const d = iso ? new Date(iso) : null;
    return d && !Number.isNaN(d.getTime()) ? d : null;
  };
  // The plan's own period, from the product id Apple signed last (lib/premium-plans.ts): yearly, monthly or weekly.
  const period = planPeriodOf(row.product_id);
  const withPeriod = (v: PlanView): PlanView => (period && v.apple ? { ...v, apple: { ...v.apple, period } } : v);
  if (status === APPLE_STATUS.active) {
    const trial = row.in_trial === true;
    const customers = trial && trialShown && !Number.isNaN(trialShown.getTime()) ? trialShown : null;
    return withPeriod(appleKind(row.auto_renew ? "renews" : "ending", customers ?? date(row.expires_at), trial, !!customers));
  }
  if (status === APPLE_STATUS.gracePeriod) return withPeriod(appleKind("grace", date(row.grace_until)));
  if (status === APPLE_STATUS.billingRetry) return withPeriod(appleKind("retry", null));
  return null;
}

/**
 * Settings, Plan's row for a plan that is catching up (`settling`, #810):
 * Premium is on and the plan's record is being updated, which Help says
 * in full ("Your plan is being updated. Ask at ... for help.", #805).
 * Never "from a code": a code's Premium has no end.
 */
export const SETTLING_ROW = "Premium, updating";

/**
 * The plan as Help and Settings, Plan say it: planView's, or `settling`,
 * Premium a paid plan wrote that outlives its plan's row while the plan's
 * news is on its way (#805).
 */
export type SettledPlan = PlanView | { kind: "settling" };

/**
 * Premium planView reads as a code, said as it is (#805, #809), the one
 * rule Help and Settings, Plan share. planView calls Premium with no plan
 * that runs a code, and two kinds of paid Premium read that way for a
 * while:
 * - an App Store row past its end with auto-renew on, inside its
 *   backstop (its end plus lib/apple-plan.ts `PREMIUM_BACKSTOP_MS`, so it
 *   can still be the Premium on the profile): Apple renewed it, or is
 *   retrying the charge, and the notice saying which has not landed
 *   (Apple retries a failed one for up to 72 h). Apple may be billing it
 *   (lib/apple-plan.ts `appleMayRenew`, the rule Privacy and data's
 *   delete confirm reads too, #811), so it is drawn as Billed by Apple
 *   with no date, and cancelled in Apple's subscriptions, which Manage
 *   plan opens (`billedByApple`). Beside a code's Premium too:
 *   writePaidPremium leaves a code's Premium as it is, so Apple can bill
 *   alongside one, as it did while the row ran;
 * - otherwise Premium with an end: every paid source writes one
 *   (lib/billing.ts writePaidPremium), a code never does (app/api/redeem),
 *   so it is a paid plan whose row moved on first (an App Store plan set to
 *   end or refunded, a web plan Stripe ended): `settling`.
 * Any other code is a code. A refunded row never renews.
 */
export function settledPlan(view: PlanView, profile: ProfileRow | null | undefined, apple: AppleRead | undefined, today: Date): SettledPlan {
  if (view.kind !== "code") return view;
  if (apple && apple !== "billed" && appleMayRenew(apple, today)) return billedByApple();
  return profile?.premium_until ? { kind: "settling" } : view;
}

/**
 * An App Store plan Apple bills with no date to say: "Billed by Apple",
 * and Manage plan opens Apple's subscriptions. What planView draws for
 * "billed" with Premium on, and what Help and Settings, Plan draw for a
 * row past its end that Apple may still renew (lib/paywall-v2-copy.ts
 * `settledPlan`, #809).
 */
export function billedByApple(): PlanView {
  return appleKind("on", null);
}

function appleKind(state: AppleState, until: Date | null, trial = false, sandbox = false): PlanView {
  return {
    kind: "apple",
    month: 0,
    step: 1,
    priceCents: FIRST_PRICE_CENTS,
    nextPriceCents: null,
    periodEnd: until,
    calendar: null,
    live: state !== "retry",
    declined: state === "grace" || state === "retry",
    cancelling: state === "ending",
    apple: trial ? { state, until, trial: true, ...(sandbox ? { sandbox: true as const } : {}) } : { state, until },
  };
}

/**
 * Where a plan's months fall, from the row. Stripe opens the next period
 * when it invoices a renewal, paid or not, so:
 * - a first payment still pending is month 1 in progress: its period
 *   end is where month 2 starts;
 * - a past-due plan has rolled into the month being retried: its period
 *   end is where month m + 2 starts, and month m + 1 began a month
 *   earlier (with or without a cancel on it);
 * - an unpaid plan keeps rolling into periods nobody pays for, so no
 *   date is sure: the steps are counted instead.
 */
function planCalendar(billing: BillingRow, drawn: PlanKind, month: number): LadderCalendar | null {
  if (drawn === "incomplete") return calendarFromBilling({ ...billing, ladder_month: Math.max(1, month) });
  if (drawn === "pastDue") return calendarFromBilling({ ...billing, ladder_month: month + 1 });
  if (drawn === "unpaid") return null;
  return calendarFromBilling(billing);
}

function unknownView(): PlanView {
  return {
    kind: "unknown",
    month: 0,
    step: 1,
    priceCents: FIRST_PRICE_CENTS,
    nextPriceCents: null,
    periodEnd: null,
    calendar: null,
    live: false,
    declined: false,
    cancelling: false,
    apple: null,
  };
}

/** Month n of a plan to the step it stands on, 1 to 7 (0 is step 1). */
export function stepOf(month: number): number {
  if (!Number.isFinite(month) || month < 1) return 1;
  return Math.min(Math.floor(month), FLOOR_MONTH);
}

/** The months still to go before the floor: 4 in month 3, 0 from month 7. */
export function monthsToFloor(month: number): number {
  return Math.max(0, FLOOR_MONTH - Math.max(1, Math.floor(month)));
}

/** A plan surface that draws a card (You) or a row (Settings) rather than the Premium door. */
export function hasPlan(view: PlanView): boolean {
  return ["active", "floor", "ending", "pastDue", "unpaid", "incomplete", "apple"].includes(view.kind);
}

// ---------------------------------------------------------------------
// The words. Every date is "24 Nov" on screen and "24 November" spoken;
// a plan whose row has no date falls back to words that need none.

const aud = formatAud;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The day month `n` starts, short, or null when the plan has no calendar. */
function dayOf(view: PlanView, n: number, today: Date): string | null {
  return view.calendar ? shortDate(monthStart(view.calendar, n), today) : null;
}
function spokenDayOf(view: PlanView, n: number, today: Date): string | null {
  return view.calendar ? longDate(monthStart(view.calendar, n), today) : null;
}
/** When the paid month ends: the next renewal, or the last day of Premium. */
function endOf(view: PlanView, today: Date): string | null {
  return view.periodEnd ? shortDate(view.periodEnd, today) : null;
}
function spokenEndOf(view: PlanView, today: Date): string | null {
  return view.periodEnd ? longDate(view.periodEnd, today) : null;
}
const nextCents = (view: PlanView) => view.nextPriceCents ?? priceForMonth(view.month + 1);
/**
 * The charge a declined plan is retrying, which is the NEXT month's: the
 * renewal that failed. "month 4's A$9.99" (a past-due row at month 3).
 */
const due = (view: PlanView) => `month ${Math.max(1, view.month) + 1}'s ${aud(nextCents(view))}`;
const Due = (view: PlanView) => {
  const s = due(view);
  return `${s[0].toUpperCase()}${s.slice(1)}`;
};
/** "on 24 Nov", or "this month" with no date. */
const endsOn = (view: PlanView, today: Date) => {
  const end = endOf(view, today);
  return end ? `on ${end}` : "this month";
};

/** The month a plan is in, as a label: "Month 3". */
export const monthWord = (month: number) => `Month ${Math.max(1, Math.floor(month))}`;

// The paywall ----------------------------------------------------------

export const PAYWALL_COPY = {
  head: "Your price drops every month you stay",
  // In the tap's shelf (D40), so two lines at most at 320: 87 characters
  // leave 14px of the line to spare.
  caption: `Renews monthly until you cancel in the app. If a plan ends, the next starts at ${aud(FIRST_PRICE_CENTS)}.`,
  // The tap names the period it commits to (D40), from the ladder's own
  // first rung, so a scrub never changes what Start says.
  start: `Start at ${aud(FIRST_PRICE_CENTS)} a month`,
  busy: "One moment…",
  notYet: "Not yet",
  // Money buys more scored recordings (#514's first row), never a higher
  // score: Presence is outside the Index's weights and a mod multiplies
  // XP, never stars. "or scores" said the opposite of the row above it.
  closing: "Money never buys stars, streaks, or a higher score.",
  // Every way through (the inbox link, Google, sign-in) ends on a tap back to
  // this sheet; "straight" overpromised a trip through the inbox.
  needsAccount: "A plan needs an account. Make one and you'll come back here.",
  createAccount: "Create an account",
  haveAccount: "I already have one",
  haveCode: "I have a code",
  codeSoon: "Checkout opens soon. Right now Premium is by invite code.",
  sliderLabel: "Your price by month",
  unlock: "Unlock",
  unlockBusy: "One moment…",
  unlockedTitle: "You're in",
  unlockedLine: "Premium is on this account now.",
  codeFirst: "Do one recording first, then the code has somewhere to land.",
  codeFailed: "That didn't go through. Try again.",
  // An account whose plan is held (unpaid, or a first payment pending):
  // Start would only open Stripe's card page, so the tap says that.
  updateCard: "Update card",
  heldOpening: "You already have a plan. Opening its card and receipts…",
} as const;

/**
 * A plan Premium is off for that still holds its place: unpaid (the
 * retries ran out) or a first payment pending. Checkout answers such an
 * account with the portal, never a second plan, so the paywall over it
 * offers the card instead of "Start at A$12.99".
 */
export function heldPlan(view: PlanView): boolean {
  return view.kind === "unpaid" || view.kind === "incomplete";
}

/** What the paywall's readout and slider say for step `n` of a plan starting today. */
export function paywallStep(n: number, today: Date) {
  const step = stepOf(n);
  const cal = calendarFromToday(today);
  const starts = monthStart(cal, step);
  const cents = LADDER_CENTS[step - 1];
  const floor = step === FLOOR_MONTH;
  const monthLine = floor ? `Month ${FLOOR_MONTH} on` : `Month ${step}`;
  return {
    step,
    cents,
    /** "Today", or "From 24 Jan". */
    dateLine: step === 1 ? "Today" : `From ${shortDate(starts, today)}`,
    /** "Month 1", or "Month 7 on". */
    monthLine,
    /** The slider's aria-valuetext: "Month 4, from 24 January, A$9.99". */
    valueText:
      step === 1
        ? `Month 1, today, ${aud(cents)}`
        : `${monthLine}, from ${longDate(starts, today)}, ${aud(cents)}`,
  };
}

/** The whole ladder in one sentence, read once by a screen reader. */
export function ladderSentence(): string {
  const parts = LADDER_CENTS.map((cents, i) =>
    i + 1 === FLOOR_MONTH ? `month ${FLOOR_MONTH} on ${aud(cents)}` : `month ${i + 1} ${aud(cents)}`
  );
  const s = parts.join(", ");
  return `${s[0].toUpperCase()}${s.slice(1)}.`;
}

// The stair as a picture -------------------------------------------------

/**
 * The picture's aria-label: "Month 3 of the price ladder. A$10.99 now,
 * A$9.99 from 24 November, A$6.99 from 24 February."
 */
export function pictureLabel(view: PlanView, today: Date): string {
  const head = `${monthWord(view.month)} of the price ladder.`;
  const now = aud(view.priceCents);
  switch (view.kind) {
    case "floor":
      return `${head} ${now} now, your lowest price.`;
    case "ending": {
      if (view.declined) return `${head} ${Due(view)} is being retried, and the plan is set to end.`;
      const end = spokenEndOf(view, today);
      return end ? `${head} ${now} now. The plan ends on ${end}.` : `${head} ${now} now. The plan ends this month.`;
    }
    case "pastDue":
      return `${head} ${Due(view)} is being retried.`;
    case "unpaid": {
      const off = `${head} Premium is off until ${due(view)} goes through.`;
      if (!view.cancelling) return off;
      const end = spokenEndOf(view, today);
      return `${off} The plan ends ${end ? `on ${end}` : "this month"}.`;
    }
    case "incomplete":
      return `Month 1 of the price ladder. ${aud(FIRST_PRICE_CENTS)} once the first payment goes through.`;
    case "active": {
      const nextDay = spokenDayOf(view, view.month + 1, today);
      const next = `${aud(nextCents(view))} ${nextDay ? `from ${nextDay}` : "next month"}`;
      if (view.month + 1 >= FLOOR_MONTH) return `${head} ${now} now, ${next}.`;
      const floorDay = spokenDayOf(view, FLOOR_MONTH, today);
      return `${head} ${now} now, ${next}, ${aud(FLOOR_PRICE_CENTS)} ${floorDay ? `from ${floorDay}` : `from month ${FLOOR_MONTH}`}.`;
    }
    default:
      return `The price ladder. ${aud(FIRST_PRICE_CENTS)} in month 1, down to ${aud(FLOOR_PRICE_CENTS)} from month ${FLOOR_MONTH}.`;
  }
}

// You's plan card --------------------------------------------------------

export interface CardWords {
  /** The top row's right side: "Month 3". */
  month: string;
  /** The middle row's left: a price under a caption, or a title at `detail`. */
  left: { caption: string; cents: number } | { title: string };
  /** The middle row's right, right-aligned; null at the floor and when ending or declined. */
  right: { caption: string; cents: number } | null;
  /** The caption under the stair. */
  foot: string;
  /** Draw the declined glyph (stone-500, never red) beside the title. */
  declined: boolean;
  /** The stair's future steps as dashed outlines. */
  ghostAfter: boolean;
}

/**
 * Premium by invite code, said the way Timothy asked for it (16 Nov:
 * "premium is on this account shld be 'yay! Youve got premium 🎉'
 * Explore ->"). A celebration, so it keeps its emoji; the door after it
 * (CODE_EXPLORE) opens what Premium gives.
 */
export const CODE_LINE = "Yay! You've got Premium 🎉";
/** The door beside it, to the list of what Premium gives. */
export const CODE_EXPLORE = "Explore";

/** The checkout return's status while sync runs. */
export const SWITCHING_ON = "Switching Premium on…";

/** You's plan card, per state; null for the states that draw no card (free, ended, code, unknown). */
export function cardWords(view: PlanView, today: Date): CardWords | null {
  const month = monthWord(view.month);
  const now = { caption: "This month", cents: view.priceCents };
  switch (view.kind) {
    case "active": {
      const nextDay = dayOf(view, view.month + 1, today);
      const floorDay = dayOf(view, FLOOR_MONTH, today);
      const left = monthsToFloor(view.month);
      return {
        month,
        left: now,
        right: { caption: nextDay ? `From ${nextDay}` : "Next month", cents: nextCents(view) },
        foot: `${plural(left, "month", "months")} to your lowest price, ${aud(FLOOR_PRICE_CENTS)}${floorDay ? ` from ${floorDay}` : ""}.`,
        declined: false,
        ghostAfter: false,
      };
    }
    case "floor":
      return { month, left: now, right: null, foot: FLOOR_LINE, declined: false, ghostAfter: false };
    case "ending":
      // Cancelled while the card is retried: the decline is still the
      // thing to fix, so it keeps the title.
      if (view.declined) {
        return { month, left: { title: DECLINED }, right: null, foot: declinedEndingLine(view, today), declined: true, ghostAfter: true };
      }
      return {
        month,
        left: { title: premiumUntil(view, today) },
        right: null,
        foot: `Keep your plan and month ${view.month + 1} is ${aud(priceForMonth(view.month + 1))}.`,
        declined: false,
        ghostAfter: true,
      };
    case "pastDue":
      return { month, left: { title: DECLINED }, right: null, foot: retriedLine(view), declined: true, ghostAfter: false };
    case "unpaid":
      return {
        month,
        left: { title: DECLINED },
        right: null,
        foot: unpaidLine(view, today),
        declined: true,
        ghostAfter: view.cancelling,
      };
    case "incomplete":
      return {
        month: monthWord(1),
        left: { title: PENDING },
        right: null,
        foot: PENDING_LINE,
        declined: false,
        ghostAfter: false,
      };
    default:
      return null;
  }
}

/** "Your lowest price, every month from here." */
export const FLOOR_LINE = "Your lowest price, every month from here.";
export const DECLINED = "Card declined";
export const PENDING = "Payment pending";
export const PENDING_LINE = "Premium switches on once your first payment goes through.";

/** "Premium until 24 Nov". */
export function premiumUntil(view: PlanView, today: Date): string {
  const end = endOf(view, today);
  return end ? `Premium until ${end}` : "Premium until this month ends";
}

/**
 * A declined renewal being retried: "Premium stays on while month 4's
 * A$9.99 is retried." The amount is the renewal that failed, never this
 * month's price (the spec's "month 3 holds at A$10.99" named a charge
 * nobody was being asked for).
 */
export function retriedLine(view: PlanView): string {
  return `Premium stays on while ${due(view)} is retried.`;
}

/** The retries ran out on a plan Stripe keeps open; cancelled, it also says when it ends. */
export function unpaidLine(view: PlanView, today: Date): string {
  const off = `Premium is off until ${due(view)} goes through`;
  return view.cancelling ? `${off}, and the plan ends ${endsOn(view, today)}.` : `${off}.`;
}

/** A past-due plan cancelled while its card is retried: Premium runs to the end only if the charge lands. */
export function declinedEndingLine(view: PlanView, today: Date): string {
  const end = endOf(view, today);
  return `The plan is set to end. Premium runs to ${end ?? "the end of this month"} if ${due(view)} goes through.`;
}

// The manage sheet ------------------------------------------------------

export const MANAGE_COPY = {
  done: "Done",
  thisMonth: "this month",
  update: "Card and receipts",
  updateCaption: "Opens Stripe, then brings you back.",
  cancel: "Cancel plan",
  confirmTitle: "Cancel your plan?",
  keep: "Keep my plan",
  busy: "One moment…",
  updateCard: "Update card",
  receipts: "Receipts",
  declined: DECLINED,
  pending: PENDING,
  manage: "Manage plan",
} as const;

/** "Month 3. A$9.99 from 24 Nov." under the amount; the floor says so. */
export function manageLine(view: PlanView, today: Date): string {
  const month = monthWord(view.month);
  if (view.kind === "floor") return `${month}. ${FLOOR_LINE}`;
  const nextDay = dayOf(view, view.month + 1, today);
  return `${month}. ${aud(nextCents(view))} ${nextDay ? `from ${nextDay}` : "next month"}.`;
}

/**
 * The confirm's body: "Premium runs to 24 Nov. If the plan ends, the
 * next one starts at A$12.99." A declined plan's is its own: its cancel
 * ends the plan now and voids the renewal Stripe was retrying
 * (lib/billing.ts cancelPlan), and the person is told so before the tap.
 */
export function confirmBody(view: PlanView, today: Date): string {
  const first = aud(FIRST_PRICE_CENTS);
  if (view.kind === "pastDue" || view.kind === "unpaid") {
    return `${DECLINED_CANCEL} The next one starts at ${first}.`;
  }
  return `${runsTo(view, today)} If the plan ends, the next one starts at ${first}.`;
}

/** What cancelling a declined plan does, said before the confirm. */
export const DECLINED_CANCEL = "Your plan ends now, and the declined charge is cancelled.";

/**
 * "Cancelled. Premium runs to 24 Nov.", from the row the cancel answered.
 * Only a declined plan's cancel answers an ended row. A plan set to end
 * elsewhere (Stripe's portal) keeps its own words.
 */
export function cancelledStatus(view: PlanView, today: Date): string {
  if (view.kind === "ended") return "Cancelled. The declined charge won't be taken.";
  if (view.kind === "unpaid") return `Cancelled. The plan ends ${endsOn(view, today)}.`;
  if (view.declined) {
    return `Cancelled. Premium runs to ${endOf(view, today) ?? "the end of this month"} if ${due(view)} goes through.`;
  }
  return `Cancelled. ${runsTo(view, today)}`;
}

function runsTo(view: PlanView, today: Date): string {
  const end = endOf(view, today);
  return end ? `Premium runs to ${end}.` : "Premium runs to the end of this month.";
}

/** The ending sheet's title: "Premium until 24 Nov". */
export const endingTitle = premiumUntil;

/** "Then the plan ends. Keep it and month 4 is A$9.99." A declined one says what the end waits on. */
export function endingBody(view: PlanView, today: Date): string {
  if (view.declined) return declinedEndingLine(view, today);
  return `Then the plan ends. Keep it and month ${view.month + 1} is ${aud(priceForMonth(view.month + 1))}.`;
}

/** After resume: "You're staying. Month 4 is A$9.99 from 24 Nov." A declined plan's retry is still the news. */
export function resumedStatus(view: PlanView, today: Date): string {
  if (view.kind === "pastDue") return `You're staying. ${Due(view)} is still being retried.`;
  if (view.kind === "unpaid") return `You're staying. Premium switches back on once ${due(view)} goes through.`;
  const next = view.month + 1;
  const day = view.periodEnd ? shortDate(view.periodEnd, today) : dayOf(view, next, today);
  return `You're staying. Month ${next} is ${aud(view.nextPriceCents ?? priceForMonth(next))}${day ? ` from ${day}` : ""}.`;
}

/**
 * Deleting the account ends the plan at once (app/api/account: Stripe
 * cancels it now, closes any open Checkout and voids what is unpaid),
 * and the confirm says so before anyone types DELETE. A paid month's
 * days left are not refunded; a declined or pending plan has no paid
 * days, only the charge left open, which is closed. Null with no plan.
 */
export function deletePlanLine(view: PlanView, today: Date): string | null {
  if (!hasPlan(view)) return null;
  if (view.kind === "apple") return appleDeleteLine(view, today);
  if (view.kind === "incomplete") return "Your plan ends now too, and its first payment is never taken.";
  if (view.declined) return `Your plan ends now too, and the declined ${aud(nextCents(view))} is never charged.`;
  const end = endOf(view, today);
  return `Your plan ends now too, with no refund for ${end ? `the days left to ${end}` : "the rest of this month"}.`;
}

/** The delete confirm's line while the plan on a signed-in account is still unknown. */
export const DELETE_ANY_PLAN = "Any plan on it ends now too, with no refund for the rest of its month.";

// Settings ---------------------------------------------------------------

/**
 * The secondary line on Settings' "Manage plan" row; null when there is no
 * row. `native` and `userAgent` say where it is drawn, for an App Store
 * plan's free trial (`trialWordsHere`); without them, no trial is said.
 */
export function settingsLine(view: PlanView, today: Date, native?: boolean, userAgent?: string): string | null {
  const month = monthWord(view.month);
  switch (view.kind) {
    case "apple":
      return appleSettingsLine(view, today, native, userAgent);
    case "active": {
      const day = dayOf(view, view.month + 1, today);
      return `${month}, ${aud(nextCents(view))} ${day ? `from ${day}` : "next month"}`;
    }
    case "floor":
      return `${month}, ${aud(view.priceCents)}`;
    case "ending": {
      if (view.declined) return `${DECLINED}, set to end`;
      const end = endOf(view, today);
      return end ? `Ends ${end}` : "Ends this month";
    }
    case "pastDue":
      return DECLINED;
    case "unpaid": {
      if (!view.cancelling) return DECLINED;
      const end = endOf(view, today);
      return `${DECLINED}, ends ${end ?? "this month"}`;
    }
    case "incomplete":
      return PENDING;
    default:
      return null;
  }
}

// In the app ---------------------------------------------------------------
//
// Inside the iPhone app the web's ladder is not for sale (3.1.1(a), #401),
// so no plan surface there says a price, a month of the ladder, a drop, a
// code or a card (lib/app-money.ts). A plan bought on the web still unlocks
// the app; these are its words there, and the in-app sheet's while this
// build sells nothing. Every one is held free of "A$", "drop", "code",
// "soon" and "card" by lib/plan-view.test.ts, and in a production build by
// scripts/check-app-money.mjs. The App Store plan's own words come with it
// (plan C1).

export const APP_PAYWALL_COPY = {
  // In place of the ladder, Start and the code: the one fact, said once.
  // Builds without the App Store's purchase (5.1 and 7 on TestFlight)
  // only ever reach this; the sheet then closes like an information sheet.
  unavailable: "Premium can't be bought in this version of the app.",
  done: "Done",
} as const;

/**
 * The App Store's sheet (plan C1; design.md A13; App Review 3.1.2): the
 * subscription's name and length, StoreKit's price as the largest figure,
 * the renewal in the shelf over the tap that agrees to it, then Restore,
 * the Terms of Use, Privacy and Not yet. The price is always StoreKit's,
 * in the shopper's storefront, and never one of lib/pricing.ts's.
 */
export const STORE_COPY = {
  /** Over the price: what is sold, and for how long. */
  name: "Ethos Premium, monthly",
  /** After the price. */
  perMonth: "a month",
  subscribe: "Subscribe",
  busy: "One moment…",
  restore: "Restore",
  restoring: "Restoring…",
  /** Apple's standard licence, which the App Store listing names as its terms (plan C13). */
  termsOfUse: "Terms of Use",
  privacy: "Privacy",
  noProduct: "Premium didn't load from the App Store.",
  tryAgain: "Try again",
  pending: "Waiting for approval. Premium switches on once the purchase is approved.",
  /** Bought, and the server couldn't confirm it (offline, a 503): the transaction is kept. */
  kept: "Ethos couldn't confirm the purchase yet. It's kept, and checked again when Ethos next opens.",
  failed: "The purchase didn't go through. Try again.",
  restoreFailed: "Restore didn't finish. Try again.",
  none: "No App Store plan is running on this Apple Account.",
  /** A sandbox purchase on an account the server gives no test Premium (lib/apple-sandbox.ts): only TestFlight and review reach it. */
  testOnly: "Test purchases unlock Premium on test accounts only.",
  signInToIt: "Sign in to it",
  notNow: "Not now",
  /** Already unlocked when the sheet opens: no Subscribe (3.1.2(b)). */
  have: "Premium is on this account.",
} as const;

/** The renewal, said over the tap: "Renews monthly at A$12.99 until you cancel. Billed to your Apple Account." */
export function storeTerms(displayPrice: string): string {
  return `Renews monthly at ${displayPrice} until you cancel. Billed to your Apple Account.`;
}

/** A 409 from the server: the plan belongs to another Ethos account, its address masked. */
export function otherAccountLine(account: string | null): string {
  return account ? `This plan is on another Ethos account, ${account}.` : "This plan is on another Ethos account.";
}

/** Apple's standard licence agreement (the License Agreement field's default; plan C13). */
export const APPLE_EULA_URL = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";

/** The plan card's top right in the app, where the web says the ladder's month: a plan bought on the web, which is monthly, and the card held while the plan loads. */
export const APP_PLAN_PERIOD = "Monthly";

/**
 * The plan card's top right for this plan: an App Store plan's own period
 * from its product id ("Yearly", "Monthly", "Weekly"), or null where the
 * row gave none to read (Billed by Apple with no row); a plan bought on
 * the web is monthly.
 */
export function appPlanPeriod(view: PlanView): string | null {
  if (view.kind !== "apple") return APP_PLAN_PERIOD;
  return view.apple?.period ? PERIOD_WORDS[view.apple.period].name : null;
}
/** Where a plan the app cannot manage in full came from. */
export const APP_WEB_PLAN = "Bought on the web.";
/** A declined renewal in the app: the web's "Card declined" names a card the app never takes. */
export const APP_DECLINED = "Payment declined";

/** What the app says about a plan: the card's and the manage sheet's title, and the line under it. */
export interface AppPlanWords {
  title: string;
  line: string;
  /** Draw the declined glyph beside the title. */
  declined: boolean;
}

/** "Renews 24 Nov", or "Renews monthly" with no date. */
function renews(view: PlanView, today: Date): string {
  const end = endOf(view, today);
  return end ? `Renews ${end}` : "Renews monthly";
}

/** A declined renewal, priced nowhere: the web names the charge, the app names the renewal. */
const RETRIED_APP = "Premium stays on while the renewal is retried.";
const unpaidApp = (view: PlanView, today: Date) => {
  const off = "Premium is off until the renewal goes through";
  return view.cancelling ? `${off}, and the plan ends ${endsOn(view, today)}.` : `${off}.`;
};
const declinedEndingApp = (view: PlanView, today: Date) =>
  `The plan is set to end. Premium runs to ${endOf(view, today) ?? "the end of this month"} if the renewal goes through.`;

/**
 * You's plan card and the manage sheet's head, in the app, per state;
 * null for the states that draw no card (free, ended, code, unknown).
 * The web's card says this month's price, the next with its date, the
 * stair and the months to the floor; the app's says when the plan renews
 * or ends, and where it came from.
 */
export function appPlanWords(view: PlanView, today: Date, native?: boolean, userAgent?: string): AppPlanWords | null {
  switch (view.kind) {
    case "apple":
      return applePlanWords(view, today, native, userAgent);
    case "active":
    case "floor":
      return { title: renews(view, today), line: APP_WEB_PLAN, declined: false };
    case "ending":
      if (view.declined) return { title: APP_DECLINED, line: declinedEndingApp(view, today), declined: true };
      return { title: premiumUntil(view, today), line: "Then the plan ends.", declined: false };
    case "pastDue":
      return { title: APP_DECLINED, line: RETRIED_APP, declined: true };
    case "unpaid":
      return { title: APP_DECLINED, line: unpaidApp(view, today), declined: true };
    case "incomplete":
      return { title: PENDING, line: PENDING_LINE, declined: false };
    default:
      return null;
  }
}

/**
 * Settings' "Manage plan" row in the app: a renewing plan says when it
 * renews; the other states say what the web's row says (none of it is
 * priced), with the payment declined rather than the card.
 */
export function appSettingsLine(view: PlanView, today: Date, native?: boolean, userAgent?: string): string | null {
  if (view.kind === "apple") return appleSettingsLine(view, today, native, userAgent);
  if (view.kind === "active" || view.kind === "floor") return renews(view, today);
  return settingsLine(view, today)?.replace(DECLINED, APP_DECLINED) ?? null;
}

/** The cancel's confirm in the app: what ends and when, without the next plan's price. */
export function appConfirmBody(view: PlanView, today: Date): string {
  if (view.kind === "pastDue" || view.kind === "unpaid") return DECLINED_CANCEL;
  return runsTo(view, today);
}

/** After the cancel, in the app. */
export function appCancelledStatus(view: PlanView, today: Date): string {
  if (view.declined && view.kind !== "unpaid" && view.kind !== "ended") {
    return `Cancelled. Premium runs to ${endOf(view, today) ?? "the end of this month"} if the renewal goes through.`;
  }
  return cancelledStatus(view, today);
}

/** The delete confirm's plan line in the app: the declined renewal unpriced. */
export function appDeletePlanLine(view: PlanView, today: Date): string | null {
  if (view.kind === "apple") return appleDeleteLine(view, today);
  if (hasPlan(view) && view.kind !== "incomplete" && view.declined) {
    return "Your plan ends now too, and the declined renewal is never charged.";
  }
  return deletePlanLine(view, today);
}

/** What a screen reader hears for the app's card: the state and the door. */
export function appCardLabel(view: PlanView, today: Date, native?: boolean, userAgent?: string): string | null {
  const w = appPlanWords(view, today, native, userAgent);
  return w ? `Premium plan. ${w.title}. ${w.line} ${MANAGE_COPY.manage}.` : null;
}

// The App Store's plan -------------------------------------------------------
//
// Premium bought in the iPhone app (plan C1; design.md A8). Apple bills it
// and Apple's own subscriptions sheet manages it, so every plan surface,
// in the app and on the web, says when it renews or ends and that Apple
// bills it, never a price of ours and never a ladder month. Held free of
// "A$", "drop", "code", "soon" and "card" by lib/plan-view.test.ts.

export const APPLE_COPY = {
  billed: "Billed by Apple.",
  /** The manage sheet's one row: Apple's sheet in the app, Apple's page on the web. */
  manage: "Manage subscription",
  manageNote: "Cancel or change it in Apple's subscriptions.",
} as const;

/** Apple's own subscriptions page, for an App Store plan seen in a browser (Apple names it, [DEL]). */
export const APPLE_SUBSCRIPTIONS_URL = "https://apps.apple.com/account/subscriptions";

/** "14 Jan", or null with no date. */
const appleDay = (view: PlanView, today: Date) => (view.apple?.until ? shortDate(view.apple.until, today) : null);

/** The plan's period as a noun ("year"), or null where the row gave none. */
const appleNoun = (view: PlanView) => (view.apple?.period ? PERIOD_WORDS[view.apple.period].noun : null);

/**
 * Where an App Store plan's free trial is said on a plan surface (paywall
 * v2 plan 5.3): on the web, and in a shell that draws v2
 * (lib/app-money.ts `paywallV2Here`). A shell before 1.0.1 keeps v1's
 * "Renews" and "Premium until" whatever the flag says, until `all`
 * (#631): it was approved without them. The shell is read off the user
 * agent as well as the bridge, so a first frame drawn before the bridge
 * answers never says the trial in a shell that may not. `mode` is the
 * build's flag; a test passes its own.
 */
export function trialWordsHere(native: boolean, userAgent: string, mode?: PaywallV2Mode): boolean {
  const inApp = native || inEthosShell(userAgent);
  return inApp ? paywallV2Here(true, userAgent, mode) : true;
}

/**
 * The trial's end as the plan says it ("Wed 23 Dec"), when this plan is
 * a free trial and the surface may say so; null otherwise, and then the
 * v1 words stand. `native` undefined is a caller that never asked: v1.
 */
function trialEnd(view: PlanView, today: Date, native: boolean | undefined, userAgent: string | undefined): string | null {
  if (native === undefined || !view.apple?.trial || !view.apple.until) return null;
  if (!trialWordsHere(native, userAgent ?? "")) return null;
  return dayAndDate(view.apple.until, today);
}

/** The trial plan lines (plan 3.2): renewing, then cancelled. Titles, so no full stop. */
export const TRIAL_PLAN_COPY = {
  renews: (end: string) => `Free trial, then renews ${end}`,
  ends: (end: string) => `Free trial, ends ${end}`,
} as const;

/**
 * You's card and the manage sheet's head for an App Store plan; null for
 * any other plan. During a free trial, where `trialWordsHere` allows, the
 * title says the trial and its end; the line under it stays v1's.
 */
export function applePlanWords(view: PlanView, today: Date, native?: boolean, userAgent?: string): AppPlanWords | null {
  if (view.kind !== "apple" || !view.apple) return null;
  const day = appleDay(view, today);
  const trial = trialEnd(view, today, native, userAgent);
  if (trial && view.apple.state === "renews") return { title: TRIAL_PLAN_COPY.renews(trial), line: APPLE_COPY.billed, declined: false };
  if (trial && view.apple.state === "ending") return { title: TRIAL_PLAN_COPY.ends(trial), line: "Then the plan ends.", declined: false };
  switch (view.apple.state) {
    case "renews":
      return {
        title: day ? `Renews ${day}` : view.apple.period ? `Renews ${PERIOD_WORDS[view.apple.period].adverb}` : "Renews automatically",
        line: APPLE_COPY.billed,
        declined: false,
      };
    case "ending":
      return {
        title: day ? `Premium until ${day}` : appleNoun(view) ? `Premium until the paid ${appleNoun(view)} ends` : "Premium until the paid time ends",
        line: "Then the plan ends.",
        declined: false,
      };
    case "grace":
      return {
        title: APP_DECLINED,
        line: day ? `Premium stays on while Apple retries, until ${day}.` : "Premium stays on while Apple retries.",
        declined: true,
      };
    case "retry":
      return {
        title: APP_DECLINED,
        line: "Premium is off until Apple renews it. Update the payment method in your Apple Account.",
        declined: true,
      };
    default:
      return { title: "Premium", line: APPLE_COPY.billed, declined: false };
  }
}

/** Settings' "Manage plan" row for an App Store plan, in the app and on the web; a free trial's where `trialWordsHere` allows. */
export function appleSettingsLine(view: PlanView, today: Date, native?: boolean, userAgent?: string): string | null {
  if (view.kind !== "apple" || !view.apple) return null;
  const day = appleDay(view, today);
  const trial = trialEnd(view, today, native, userAgent);
  if (trial && view.apple.state === "renews") return TRIAL_PLAN_COPY.renews(trial);
  if (trial && view.apple.state === "ending") return TRIAL_PLAN_COPY.ends(trial);
  switch (view.apple.state) {
    case "renews":
      return day ? `Billed by Apple, renews ${day}` : "Billed by Apple";
    case "ending":
      return day ? `Ends ${day}` : appleNoun(view) ? `Ends with the paid ${appleNoun(view)}` : "Ends with the paid time";
    case "grace":
    case "retry":
      return APP_DECLINED;
    default:
      return "Billed by Apple";
  }
}

/**
 * The delete confirm's line for an App Store plan. Deleting the account
 * never cancels it (plan C10): Apple bills it, so only Apple's sheet can
 * stop it, and the confirm says so before anyone types DELETE ([DEL]:
 * "notify them that billing will continue through Apple").
 */
export function appleDeleteLine(view: PlanView, today: Date): string | null {
  if (view.kind !== "apple" || !view.apple) return null;
  if (view.apple.state === "ending") {
    const day = appleDay(view, today);
    return day ? `Your App Store plan already ends on ${day}.` : "Your App Store plan is already set to end.";
  }
  return "Your App Store plan keeps billing until you cancel it with Apple.";
}

// The checkout return ------------------------------------------------------

export const CHECKOUT_COPY = {
  switching: SWITCHING_ON,
  on: "Premium is on. This is your first step.",
  slow: "Your payment went through. Premium can take a minute to show here.",
} as const;

/** Under the sm stair: "Month 1 A$12.99" left, "From 24 Nov A$11.99" right. */
export function checkoutReturnWords(view: PlanView, today: Date) {
  const month = Math.max(1, view.month);
  const day = dayOf(view, month + 1, today);
  return {
    left: { caption: monthWord(month), cents: view.priceCents },
    right:
      view.kind === "floor" || view.kind === "ending"
        ? null
        : { caption: day ? `From ${day}` : "Next month", cents: nextCents(view) },
  };
}

// The price-drop moment -----------------------------------------------------

/** Where this device keeps the last ladder month it celebrated. */
export const LADDER_SEEN_KEY = "ethos.ladder.seen";

/** The checkout return stores this, so month 1 is never a drop. */
export const CHECKOUT_SEEN_MONTH = 1;

/**
 * Whether the drop sheet shows, and what to store (null: leave the key).
 * It shows once, when a live plan's month is past the last one this
 * device saw and its price really fell (month 2 to 7; past the floor the
 * price holds, so the month is stored silently). First sight stores
 * silently, and so does a month that went down (a new plan).
 */
export function dropDecision(
  view: PlanView,
  seen: number | null
): { show: boolean; store: number | null; from: number | null } {
  if (!view.live || view.month < 1) return { show: false, store: null, from: null };
  const month = view.month;
  if (seen === null || !Number.isFinite(seen)) return { show: false, store: month, from: null };
  if (month < seen) return { show: false, store: month, from: null };
  if (month === seen) return { show: false, store: null, from: null };
  const fell = month >= 2 && priceForMonth(month) < priceForMonth(seen);
  // `from`: the month this device last saw, which the sheet rolls from.
  return { show: fell, store: month, from: fell ? seen : null };
}

/** Reads the stored month; any junk or a blocked storage reads as first sight. */
export function parseSeen(raw: string | null): number | null {
  // Blank is not zero: Number("") is 0, which would celebrate any month.
  if (raw == null || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

/**
 * The drop sheet's words: the bubble, the caption under the readout, and
 * the roll. `from` is the month this device last saw (dropDecision): a
 * device that skipped months rolls from the price it last showed, so
 * month 9 seen from month 5 rolls 8.99 to 6.99 and hops 5 to 7, rather
 * than 6.99 to 6.99 in place. Without one, the month before.
 */
export function dropWords(view: PlanView, today: Date, from?: number | null) {
  const month = Math.max(1, view.month);
  const before = Math.min(month - 1, Math.max(1, Math.floor(from ?? month - 1)));
  const prev = Number.isFinite(before) && before >= 1 ? before : Math.max(1, month - 1);
  const started = view.calendar ? monthStart(view.calendar, month) : null;
  const bubble =
    !started || daysBetween(today, started) >= 0
      ? `Your price dropped. Month ${month} starts today.`
      : `Your price dropped. Month ${month} started on ${shortDate(started, today)}.`;
  let caption: string;
  if (view.kind === "ending") caption = `${runsTo(view, today)}`;
  else if (month >= FLOOR_MONTH) caption = FLOOR_LINE;
  else {
    const day = dayOf(view, month + 1, today);
    caption = `${aud(nextCents(view))} ${day ? `from ${day}` : "next month"}.`;
  }
  return {
    bubble,
    caption,
    fromCents: priceForMonth(prev),
    toCents: view.priceCents,
    /** The stage's hop: from the step last seen (or the one before) to this one. */
    hop: { from: stepOf(prev), to: stepOf(month) },
  };
}
