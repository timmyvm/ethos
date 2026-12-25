/**
 * A plan as the app shows it: its state, its calendar, and every sentence a
 * screen says about it.
 *
 * lib/pricing.ts counts the months of an unbroken plan; the server's row
 * (lib/client-data.ts `BillingRow`) says where a plan stands. This file turns the
 * two into what somebody reads: real dates ("From 24 Nov"), the month they are on,
 * and the words for the Premium sheet, You's row, your plan, Settings, the return
 * from paying and the month the price drops. Pure, so it is tested whole
 * (lib/plan-view.test.ts), and every date is computed from a `today` the caller
 * passes after mount, never on the server.
 *
 * A screen never writes its own copy of a sentence here.
 */
import { APPLE_STATUS, appleMayRenew, appleStatusAt } from "./apple-plan";
import { PERIOD_WORDS, planPeriodOf, type PlanPeriod } from "./premium-plans";
import type { AppleRead, AppleRow, BillingRow, ProfileRow } from "./client-data";
import {
  FIRST_PRICE_CENTS,
  FLOOR_MONTH,
  FLOOR_PRICE_CENTS,
  LADDER_CENTS,
  formatAud,
  priceForMonth,
} from "./pricing";
import { FREE_DAYS } from "./allowance-copy";
import { DAILY_GRANT } from "./metering";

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
const YEAR_AFTER_DAYS = 300;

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
interface LadderCalendar {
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

/** Neither a date nor a month of the plan parts at the end of a line: "Thu 23 Apr", "24 January" and "month 4" stay whole, in any sentence. */
export const wholeDates = (line: string) =>
  line
    .replace(/(\d{1,2}) (Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)( \d{4})?\b/g, (_, d: string, m: string, y?: string) => `${d}\u00a0${m}${y ? `\u00a0${y.trim()}` : ""}`)
    .replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun|month) (?=\d)/gi, "$1\u00a0");

/** "Oct", as it stands under a month of the price line. */
const monthName = (d: Date) => SHORT_MONTHS[d.getMonth()];

/**
 * What stands under each month of the price line: the month's name ("Oct", "Nov",
 * ...), and the last one's says that it goes on ("Apr on"). With no calendar (a plan
 * whose row has no date) the months are counted instead: "1" to "7 on".
 */
export function stepLabels(cal: LadderCalendar | null): string[] {
  return LADDER_CENTS.map((_, i) => {
    const n = i + 1;
    const base = cal ? monthName(monthStart(cal, n)) : String(n);
    return n === FLOOR_MONTH ? `${base} on` : base;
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
type AppleState = "renews" | "ending" | "grace" | "retry" | "on";

export interface PlanView {
  kind: PlanKind;
  /** Months paid in a row on this plan (the row's `ladder_month`); 0 with no plan. */
  month: number;
  /** The month of the price line it is on, 1 to 7. */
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
 * The plan as Settings, Plan says it: planView's, or `settling`,
 * Premium a paid plan wrote that outlives its plan's row while the plan's
 * news is on its way (#805).
 */
export type SettledPlan = PlanView | { kind: "settling" };

/**
 * Premium planView reads as a code, said as it is (#805, #809). planView
 * calls Premium with no plan that runs a code, and two kinds of paid
 * Premium read that way for a while:
 * - an App Store row past its end with auto-renew on, inside its
 *   backstop (its end plus lib/apple-plan.ts `PREMIUM_BACKSTOP_MS`, so it
 *   can still be the Premium on the profile): Apple renewed it, or is
 *   retrying the charge, and the notice saying which has not landed
 *   (Apple retries a failed one for up to 72 h). Apple may be billing it
 *   (lib/apple-plan.ts `appleMayRenew`, the rule Privacy and data's
 *   delete confirm reads too, #811), so it is drawn as Apple's with no
 *   date, and cancelled in Apple's own subscriptions, which its row opens
 *   (`billedByApple`). Beside a code's Premium too:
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
 * An App Store plan Apple bills with no date to say: "Apple bills it",
 * and its row opens Apple's subscriptions. What planView draws for
 * "billed" with Premium on, and what `settledPlan` answers for a row past
 * its end that Apple may still renew (#809).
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

/** Whether there is a plan to show and to do something about, on You and in Settings. */
export function hasPlan(view: PlanView): boolean {
  return ["active", "floor", "ending", "pastDue", "unpaid", "incomplete", "apple"].includes(view.kind);
}

/** Somebody on the free plan, once that is known: no plan, no code, and no paid Premium whose plan is still catching up (`settledPlan`). */
export const onFree = (view: PlanView, settled: SettledPlan): boolean => view.kind !== "unknown" && !hasPlan(view) && settled.kind !== "settling" && view.kind !== "code";
/** Where that is said: over Settings, on a sheet of its own (components/premium/FreeSheet.tsx), which this address opens. */
export const FREE_PLAN_HREF = "/settings?plan";

/** An account whose plan is held: its card failed for good, or its first payment is still with the bank. It is told that and offered its card, never a second plan. */
export const heldPlan = (view: PlanView): boolean => view.kind === "unpaid" || view.kind === "incomplete";

// ---------------------------------------------------------------------
// The words. A row says "24 Jan" and a sentence says "24 January"; a plan
// whose row has no date falls back to words that need none.

const aud = formatAud;

/** When the paid time ends: the next renewal, or the last day of Premium. */
const endOf = (view: PlanView, today: Date): string | null => (view.periodEnd ? shortDate(view.periodEnd, today) : null);
const spokenEndOf = (view: PlanView, today: Date): string | null => (view.periodEnd ? longDate(view.periodEnd, today) : null);
/** The day month `n` starts, or null when the plan has no calendar. */
const dayOf = (view: PlanView, n: number, today: Date): string | null => (view.calendar ? shortDate(monthStart(view.calendar, n), today) : null);
const spokenDayOf = (view: PlanView, n: number, today: Date): string | null => (view.calendar ? longDate(monthStart(view.calendar, n), today) : null);
const nextCents = (view: PlanView) => view.nextPriceCents ?? priceForMonth(view.month + 1);
/**
 * The charge a declined plan is retrying, which is the NEXT month's: the
 * renewal that failed. "month 4's A$9.99" (a past-due row at month 3).
 */
const due = (view: PlanView) => `month ${Math.max(1, view.month) + 1}’s ${aud(nextCents(view))}`;
const Due = (view: PlanView) => {
  const s = due(view);
  return `${s[0].toUpperCase()}${s.slice(1)}`;
};
/** "It’s on until 24 January." */
const onUntil = (end: string | null) => `It’s on until ${end ?? "the end of this month"}.`;
/** The month a plan is in, as a label: "Month 3". */
const monthWord = (month: number) => `Month ${Math.max(1, Math.floor(month))}`;

// The Premium sheet on the web ----------------------------------------

export const PAYWALL_COPY = {
  /** What Premium is, in three words: the line under what somebody pressed, where that is what the sheet is called. */
  title: "Premium opens everything",
  /** The web sheet's title: what it costs, and that it goes down. It is month 1's price whichever month is being looked at, because that is what Start starts. */
  offer: { price: `${aud(FIRST_PRICE_CENTS)}\u00a0a\u00a0month,`, then: "and less each\u00a0month" },
  head: "Your price drops every month you stay",
  // Over the key that agrees to it (D40), so two lines at most at 320.
  caption: `Renews monthly until you cancel in the app. If a plan ends, the next starts at ${aud(FIRST_PRICE_CENTS)}.`,
  start: "Start Premium",
  // Money buys more scored recordings (#514's first row), never a higher
  // score: Presence is outside the Index's weights and a mod multiplies
  // XP, never stars. "or scores" said the opposite of the row above it.
  closing: "Money never buys a star, a day in a row or a higher score.",
  sliderLabel: "Your price by month",
  /* Every way through (the inbox link, Google, sign-in) ends on a tap back to this sheet; "straight" overpromised a trip through the inbox. */
  accountHead: "Premium needs an account",
  accountLine: "Make one and you’ll come back here.",
  createAccount: "Create an account",
  haveAccount: "I already have one",
  heldOpening: "You already have a plan. Opening your card.",
} as const;

/** "You’re in", whoever sold it and whatever it took. */
export const IN_COPY = { title: "You’re in", line: "Everything’s open.", done: "Done" } as const;

/** Premium by invite code: the row that opens it, and the sheet. */
export const CODE_COPY = {
  row: "I have a code",
  head: "Invite code",
  /* true: the code is compared as it was typed (app/api/redeem) */
  help: "Exactly as you got it, capitals and all.",
  wants: "Type your code",
  unlock: "Unlock",
  first: "Talk once first. Then the code has somewhere to go.",
  failed: "That didn’t go through. Try again.",
} as const;

/** What the line under the staircase's name and the slider say for step `n` of a plan starting today. */
export function paywallStep(n: number, today: Date) {
  const step = stepOf(n);
  const cents = LADDER_CENTS[step - 1];
  const monthLine = step === FLOOR_MONTH ? `Month ${FLOOR_MONTH} on` : `Month ${step}`;
  const starts = monthStart(calendarFromToday(today), step);
  return {
    step,
    cents,
    /** "Month 1, today", or "Month 4, from 24 Jan". */
    line: step === 1 ? "Month 1, today" : `${monthLine}, from ${shortDate(starts, today)}`,
    /** The slider's aria-valuetext: "Month 4, from 24 January, A$9.99". */
    valueText: step === 1 ? `Month 1, today, ${aud(cents)}` : `${monthLine}, from ${longDate(starts, today)}, ${aud(cents)}`,
  };
}

/** Every month's price in one sentence, read once by a screen reader. */
export function ladderSentence(): string {
  const parts = LADDER_CENTS.map((cents, i) =>
    i + 1 === FLOOR_MONTH ? `month ${FLOOR_MONTH} on ${aud(cents)}` : `month ${i + 1} ${aud(cents)}`
  );
  const s = parts.join(", ");
  return `${s[0].toUpperCase()}${s.slice(1)}.`;
}

// The price line as a picture ---------------------------------------------

/** The whole picture in a sentence: "Month 3. A$10.99 now, A$9.99 from 24 November, A$6.99 from 24 February." */
export function pictureLabel(view: PlanView, today: Date): string {
  const head = `${monthWord(view.month)}.`;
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
      return `Month 1. ${aud(FIRST_PRICE_CENTS)} once the first payment goes through.`;
    case "active": {
      const nextDay = spokenDayOf(view, view.month + 1, today);
      const next = `${aud(nextCents(view))} ${nextDay ? `from ${nextDay}` : "next month"}`;
      if (view.month + 1 >= FLOOR_MONTH) return `${head} ${now} now, ${next}.`;
      const floorDay = spokenDayOf(view, FLOOR_MONTH, today);
      return `${head} ${now} now, ${next}, ${aud(FLOOR_PRICE_CENTS)} ${floorDay ? `from ${floorDay}` : `from month ${FLOOR_MONTH}`}.`;
    }
    default:
      return `${aud(FIRST_PRICE_CENTS)} in month 1, down to ${aud(FLOOR_PRICE_CENTS)} from month ${FLOOR_MONTH}.`;
  }
}

// Your plan -------------------------------------------------------------

/**
 * What a plan is doing, which decides what can be done about it:
 * - `runs`: it renews, and can be cancelled;
 * - `trial`: free for now, and then it renews (the App Store's only);
 * - `ending`: cancelled, and on until its time is up. It can be kept;
 * - `declined`: a renewal was declined. The card is the thing to do;
 * - `pending`: the first payment is still with the bank. There is nothing to do;
 * - `ended`: over.
 */
export type Stands = "runs" | "trial" | "ending" | "declined" | "pending" | "ended";

export interface PlanSays {
  stands: Stands;
  title: string;
  /** One sentence or two under it. */
  line: string;
}

const DECLINED = "Card declined";
/** A declined renewal in the app: the web's "Card declined" names a card the app never takes. */
export const APP_DECLINED = "Payment declined";

const CARD_DECLINED = "Your card was declined";
const PAYMENT_DECLINED = "Your payment was declined";
const CANCELLED = "Cancelled";
const NAME = "Premium";

/**
 * Where a plan stands, for the page in Settings and for the sheet on You: its name and
 * what comes next, or, where something is the matter, that and nothing else first. A
 * price of ours is said on the web alone, and once: the price they pay now is on the
 * staircase's own step (components/premium/Steps.tsx), so the words only say the next.
 *
 * In the iPhone app a plan bought on the web says when it renews and where it was
 * bought, never a price, a card or a way to pay (lib/app-money.ts; App Review 3.1.1,
 * 3.1.3).
 */
export function planSays(view: PlanView, today: Date, native: boolean): PlanSays {
  if (view.kind === "apple") return appleSays(view, today);
  const end = spokenEndOf(view, today);
  switch (view.kind) {
    case "active":
    case "floor":
      return { stands: "runs", title: NAME, line: native ? `It renews ${end ? `on ${end}` : "every month"}. You bought it on the web.` : runsLine(view, today) };
    case "ending":
      if (!view.declined) return { stands: "ending", title: CANCELLED, line: onUntil(end) };
      return { stands: "ending", title: CANCELLED, line: native ? `It’s on until ${end ?? "the end of this month"} if the payment that was declined goes through.` : `It’s on until ${end ?? "the end of this month"} if the ${aud(nextCents(view))} that was declined goes through.` };
    case "pastDue":
      return { stands: "declined", title: native ? PAYMENT_DECLINED : CARD_DECLINED, line: native ? "Premium is still on while it’s tried again." : "Premium is still on for now. Put another one in and it stays that way." };
    case "unpaid":
      if (view.cancelling) return { stands: "ending", title: CANCELLED, line: `Premium is off, and the plan ends ${end ? `on ${end}` : "this month"}.` };
      return { stands: "declined", title: native ? PAYMENT_DECLINED : CARD_DECLINED, line: native ? "Premium is off until it goes through. Everything you’ve made is still here." : "Put another one in and Premium comes straight back. Everything you’ve made is still here." };
    case "incomplete":
      return { stands: "pending", title: "Your bank is still checking", line: "Premium turns on by itself when they’re done." };
    default:
      return { stands: "ended", title: "Your plan has ended", line: "Everything you’ve made is still here." };
  }
}

/** "A$9.99 from 24 January.", or that there is no lower to go. */
function runsLine(view: PlanView, today: Date): string {
  if (view.kind === "floor") return FLOOR_LINE;
  const day = spokenDayOf(view, view.month + 1, today);
  return `${aud(nextCents(view))} ${day ? `from ${day}` : "next month"}.`;
}
const FLOOR_LINE = "Your lowest price, for as long as you stay.";
/** Over the staircase, for as long as there is a lower step on it: a picture of a price going down does not say why. */
export const DROPS_LINE = "Your price drops a little every month you stay.";

/** An App Store plan: when it renews or ends, and that Apple bills it. Never a price of ours, and never a month of the price line. */
function appleSays(view: PlanView, today: Date): PlanSays {
  const until = view.apple?.until ? longDate(view.apple.until, today) : null;
  const period = view.apple?.period ? PERIOD_WORDS[view.apple.period] : null;
  switch (view.apple?.state) {
    case "renews":
      if (view.apple.trial) return { stands: "trial", title: NAME, line: until ? `Then it renews on ${until}, and Apple bills it.` : "Then it renews, and Apple bills it." };
      return { stands: "runs", title: NAME, line: `${period ? `${period.name}. ` : ""}${until ? `It renews on ${until}, and Apple bills it.` : "Apple bills it."}` };
    case "ending":
      return { stands: "ending", title: CANCELLED, line: until ? onUntil(until) : `It’s on until the ${period?.noun ?? "time"} you paid for is up.` };
    case "grace":
      return { stands: "declined", title: PAYMENT_DECLINED, line: until ? `Premium is still on while Apple tries again, until ${until}.` : "Premium is still on while Apple tries again." };
    case "retry":
      return { stands: "declined", title: PAYMENT_DECLINED, line: "Premium is off for now. Change how you pay in your Apple Account and it comes back by itself." };
    default:
      return { stands: "runs", title: NAME, line: "Apple bills it." };
  }
}

/** The plan's row on You and in Settings: what it says under its name, and whether that is something the matter. Null where there is no plan. */
export function planRow(view: PlanView, today: Date, native: boolean): { line: string; wrong: boolean } | null {
  const fine = (line: string) => ({ line, wrong: false });
  const end = endOf(view, today);
  if (view.kind === "apple") {
    const until = view.apple?.until ? shortDate(view.apple.until, today) : null;
    switch (view.apple?.state) {
      case "renews":
        if (view.apple.trial && until) return fine(`${NAME}, free until ${until}`);
        return fine(until ? `${NAME}, renews ${until}, billed by Apple` : `${NAME}, billed by Apple`);
      case "ending":
        return fine(until ? `${NAME} until ${until}` : `${NAME}, set to end`);
      case "grace":
      case "retry":
        return { line: APP_DECLINED, wrong: true };
      default:
        return fine(`${NAME}, billed by Apple`);
    }
  }
  const declined = native ? APP_DECLINED : DECLINED;
  switch (view.kind) {
    case "active": {
      if (native) return fine(end ? `${NAME}, renews ${end}` : NAME);
      const day = dayOf(view, view.month + 1, today);
      return fine(`${NAME}, ${aud(nextCents(view))} ${day ? `from ${day}` : "next month"}`);
    }
    case "floor":
      return fine(native ? (end ? `${NAME}, renews ${end}` : NAME) : `${NAME}, ${aud(view.priceCents)} a month`);
    case "ending":
      return view.declined ? { line: `${declined}, set to end`, wrong: true } : fine(end ? `${NAME} until ${end}` : `${NAME} until this month ends`);
    case "pastDue":
      return { line: declined, wrong: true };
    case "unpaid":
      return { line: view.cancelling ? `${declined}, ends ${end ?? "this month"}` : declined, wrong: true };
    case "incomplete":
      return fine("Your bank is still checking");
    default:
      return null;
  }
}

/** The plan needs them, or is about to change: its row stands first in its group (components/premium/PlanLink.tsx, components/you/PlanPlace.tsx). */
export const planPresses = (view: PlanView): boolean => view.kind === "incomplete" || (view.declined && !(view.kind === "ending"));

export const MANAGE_COPY = {
  row: "Your plan",
  receipts: "Card and receipts",
  receiptsNote: "Opens Stripe, then brings you back.",
  updateCard: "Update card",
  wait: "One moment",
  busy: "One moment…",
  cancel: "Cancel Premium",
  keep: "Keep Premium after all",
  apple: "Manage it with Apple",
  appleNote: "Change it or cancel it there.",
  /** and once it is cancelled */
  appleBack: "Turn it back on there.",
} as const;

/** Where Apple's plan is cancelled, in the words that stand there. */
export const CANCEL_PATH = `Settings, Plan, then ${MANAGE_COPY.apple}`;

/** What `Keep Premium after all` brings back, under it: "A$9.99 from 24 January, as before". */
export function keepLine(view: PlanView, today: Date): string | null {
  const day = view.periodEnd ? spokenEndOf(view, today) : spokenDayOf(view, view.month + 1, today);
  return view.declined ? null : `${aud(priceForMonth(view.month + 1))} ${day ? `from ${day}` : "next month"}, as before`;
}

/**
 * "Cancel Premium?": what goes and when, what stays, and whether it can be taken back.
 * What people are afraid of losing is what they made, so that is said, and so is the
 * price a new plan starts at, before the press. A plan whose renewal was declined ends
 * there and then, with the charge that is still being tried (lib/billing.ts cancelPlan),
 * and that cannot be taken back.
 */
export function cancelAsk(view: PlanView, today: Date, native: boolean): { goes: string; stays: string; again: boolean } {
  const anew = native ? "" : ` A new plan starts at ${aud(FIRST_PRICE_CENTS)}.`;
  const stays = "Every recording and star, and your days\u00a0in\u00a0a\u00a0row.";
  if (view.declined) return { goes: `Premium, now.${anew}`, stays: `${stays} What was declined is never taken.`, again: false };
  const end = spokenEndOf(view, today);
  return { goes: `Scores past ${DAILY_GRANT}\u00a0a\u00a0day, and your Log past ${FREE_DAYS}\u00a0days, ${end ? `on ${end}` : "when this month ends"}.${anew}`, stays, again: true };
}
export const CANCEL_COPY = { title: "Cancel Premium?", action: "Cancel it", keep: "Keep Premium" } as const;

/**
 * Premium by invite code, said the way Timothy asked for it (16 Nov:
 * "premium is on this account shld be 'yay! Youve got premium 🎉'
 * Explore ->"). A celebration, so it keeps its emoji; the door after it
 * (CODE_EXPLORE) is "You’re in", which goes and does something with it.
 */
export const CODE_LINE = "Yay! You’ve got Premium 🎉";
export const CODE_EXPLORE = "Explore";

/** Settings, Plan, where there is no plan that runs (on the free one it is a sheet, components/premium/FreeSheet.tsx). */
export const PLAN_PAGE = {
  free: "You’re on the free plan",
  name: NAME,
  code: "It came with an invite code. It’s yours to keep, and nothing renews.",
  games: "Go to Games",
  settling: "Your plan is being updated. It’s right again in a minute.",
  again: "Look again",
} as const;

// Deleting the account ----------------------------------------------------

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

/** The delete confirm's plan line in the app: the declined renewal unpriced. */
export function appDeletePlanLine(view: PlanView, today: Date): string | null {
  if (view.kind === "apple") return appleDeleteLine(view, today);
  if (hasPlan(view) && view.kind !== "incomplete" && view.declined) {
    return "Your plan ends now too, and the declined renewal is never charged.";
  }
  return deletePlanLine(view, today);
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


// The App Store -------------------------------------------------------------

/** "14 Jan", or null with no date. */
function appleDay(view: PlanView, today: Date): string | null {
  return view.apple?.until ? shortDate(view.apple.until, today) : null;
}

export const APP_PAYWALL_COPY = {
  /** A build of the app that carries no store: what Terms says, and what a call to Checkout from inside it answers. */
  unavailable: "Premium can’t be bought in this version of the app.",
} as const;

/** The App Store's sheet (App Review 3.1.2). What a purchase comes to has its own words (lib/paywall-v2-copy.ts). */
export const STORE_COPY = {
  subscribe: "Subscribe",
  /** Apple's standard licence, which the App Store listing names as its terms (plan C13). */
  termsOfUse: "Terms of Use",
  privacy: "Privacy",
  tryAgain: "Try again",
  notNow: "Not now",
} as const;

/** A 409 from the server: the plan belongs to another Ethos account, its address masked. The route's own sentence; the sheet and Settings say it from the address. */
export const OTHER_ACCOUNT = "This plan is on another Ethos account";

/** Apple's standard licence agreement (the License Agreement field's default; plan C13). */
export const APPLE_EULA_URL = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/";
/** Apple's own subscriptions page, for an App Store plan seen in a browser (Apple names it, [DEL]). */
export const APPLE_SUBSCRIPTIONS_URL = "https://apps.apple.com/account/subscriptions";

// A payment on its way -----------------------------------------------------

/** On You, from the moment they are back from paying until Premium is on (components/you/PlanPlace.tsx). */
export const NEWS_COPY = {
  title: "Your payment’s in",
  soon: "Premium turns on by itself, usually within a minute.",
  slow: "It’s taking longer than it should. Your money is safe.",
  write: "Write to us",
} as const;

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
 * The drop sheet's words: since when, what comes after it, and the price it goes from
 * and to. `from` is the month this device last saw (dropDecision): one that skipped
 * months goes from the price it last showed, so month 9 seen from month 5 turns 8.99
 * into 6.99, rather than 6.99 into itself. Without one, the month before.
 */
export function dropWords(view: PlanView, today: Date, from?: number | null) {
  const month = Math.max(1, view.month);
  const before = Math.min(month - 1, Math.max(1, Math.floor(from ?? month - 1)));
  const prev = Number.isFinite(before) && before >= 1 ? before : Math.max(1, month - 1);
  const started = view.calendar ? monthStart(view.calendar, month) : null;
  return {
    /** "From today.", or "Since 20 December." */
    when: !started || daysBetween(today, started) >= 0 ? "From today." : `Since ${longDate(started, today)}.`,
    next: view.kind === "ending" ? onUntil(spokenEndOf(view, today)) : month >= FLOOR_MONTH ? "It stays there for as long as you do." : "It drops again if you stay.",
    fromCents: priceForMonth(prev),
    toCents: view.priceCents,
  };
}
