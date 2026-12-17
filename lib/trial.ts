/**
 * The free trial's dates (docs/paywall-v2/plan.md, 4.1). Pure: every
 * instant is absolute milliseconds, every local date is read in a time
 * zone the caller may pass (the device's when it doesn't), and every "now"
 * is passed in after mount, never read here (the React #418 guard, as
 * lib/plan-view.ts does it).
 *
 *   - `trialOffer`: the product's introductory offer when it is a free
 *     trial this Apple Account can take: price 0 and eligibility 2.
 *     `paymentMode` is never read (plan 5.2, R5).
 *   - `trialEnd`: a trial's end from its start: the period added on the
 *     device's calendar and on UTC's (which is absolute time: 7 days is
 *     168 hours), whichever is earlier, because nobody has said which
 *     Apple uses. Before purchase the start is now.
 *   - `shownEnd`: after purchase, Apple's signed `expiresAt`, except in
 *     Sandbox (TestFlight and App Review too) or when the period plainly
 *     ran short: then `purchasedAt` plus the offer's period, so a reviewer
 *     reads the date a customer would.
 *   - `rowTrialEnd`: the same for a plan surface's App Store row in
 *     Sandbox, from the trial's start (0043) and StoreKit's period.
 *   - `cancelBy`: the latest local date whose next midnight is at or
 *     before the end less 25 hours. Apple asks for 24
 *     (https://support.apple.com/en-us/118428); the 25th covers a 25-hour
 *     day. Never before today.
 *   - `reminderAt`: 9 am local on that date, unless that is under an hour away.
 *   - `cancelByLabel`: "Sat 19 Dec", for `{cancelBy}` and `{endShort}`.
 */
import type { StoreIntroOffer, StoreProduct, TrialFacts } from "./native-store";
import { shortDate } from "./plan-view";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** How long before the trial's end the cancel-by date's last moment falls, at least: Apple's 24 hours and one for a clock change. */
export const CANCEL_MARGIN_MS = 25 * HOUR;

/** The local hour the reminder rings on the cancel-by date. */
export const REMINDER_HOUR = 9;

/** A reminder due sooner than this after now is not booked: the person sees the date only. */
export const REMINDER_MIN_LEAD_MS = HOUR;

/**
 * How far short of its length a period may run before it reads as
 * shortened (Sandbox runs a week in minutes, TestFlight in a day): more
 * than any clock change moves a calendar period (Antarctica/Troll's two
 * hours are the widest).
 */
const SHORTENED_SLACK_MS = 3 * HOUR;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** A period as StoreKit or the verify route gives one. */
export type PeriodLike = { unit: "day" | "week" | "month" | "year"; count: number };

/** A trial's whole length. A week is said as 7 days, and added as 168 hours. */
export type TrialLength = { unit: "day" | "month" | "year"; count: number };

/** A free trial the sheet can offer. */
export interface TrialOffer {
  /** The offer as StoreKit described it. */
  intro: StoreIntroOffer;
  /** Its whole length: one period times the number of periods. */
  length: TrialLength;
}

type Instant = Date | number;

const ms = (t: Instant | null | undefined): number => (t instanceof Date ? t.getTime() : typeof t === "number" ? t : NaN);

/* ---- the offer ------------------------------------------------------------- */

/** A period's whole length, or null when its unit or counts can't be read. */
export function lengthOf(period: PeriodLike | null | undefined, periods = 1): TrialLength | null {
  if (!period || !Number.isInteger(period.count) || period.count < 1) return null;
  if (!Number.isInteger(periods) || periods < 1) return null;
  const count = period.count * periods;
  switch (period.unit) {
    case "day":
      return { unit: "day", count };
    case "week":
      return { unit: "day", count: count * 7 };
    case "month":
      return { unit: "month", count };
    case "year":
      return { unit: "year", count };
    default:
      return null;
  }
}

/** An ISO 8601 period of one unit ("P1W", "P3D", "P1M"), or null. */
export function parseIsoPeriod(s: string | null | undefined): TrialLength | null {
  const m = typeof s === "string" ? /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?$/.exec(s) : null;
  if (!m) return null;
  const units = ["year", "month", "week", "day"] as const;
  const set = units.map((unit, i) => ({ unit, count: Number(m[i + 1] ?? 0) })).filter((p) => p.count > 0);
  return set.length === 1 ? lengthOf(set[0]) : null;
}

/**
 * The free trial on this product, for this Apple Account: only when
 * StoreKit's introductory price is 0 and its eligibility is 2. Unknown
 * (0) and ineligible (1) read as no trial, and so does a paid
 * introductory price or a period that can't be read (plan 3.4, 4.1).
 */
export function trialOffer(p: Pick<StoreProduct, "intro" | "introEligibility"> | null | undefined): TrialOffer | null {
  const intro = p?.intro;
  if (!intro || p?.introEligibility !== 2 || intro.price !== 0) return null;
  const length = lengthOf(intro.period, intro.periods);
  return length ? { intro, length } : null;
}

/* ---- local time -------------------------------------------------------------- */

type Ymd = { y: number; m: number; d: number };

const formatters = new Map<string, Intl.DateTimeFormat | null>();

function formatter(zone: string): Intl.DateTimeFormat | null {
  let f = formatters.get(zone);
  if (f === undefined) {
    try {
      f = new Intl.DateTimeFormat("en-US", {
        timeZone: zone,
        hourCycle: "h23",
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
        second: "numeric",
      });
    } catch {
      f = null;
    }
    formatters.set(zone, f);
  }
  return f;
}

/** The device's time zone, or undefined where Intl can't say (then the Date's own local time is used). */
export function deviceTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/** What the clock in `zone` reads at `t`, written as UTC milliseconds. */
function wallAt(t: number, zone: string | undefined): number {
  if (zone === "UTC") return t;
  const f = zone ? formatter(zone) : null;
  if (!f) {
    const d = new Date(t);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
  }
  const n: Record<string, number> = {};
  for (const part of f.formatToParts(t)) if (part.type !== "literal") n[part.type] = Number(part.value);
  return Date.UTC(n.year, n.month - 1, n.day, n.hour, n.minute, n.second, ((t % 1000) + 1000) % 1000);
}

/** Every instant at which the clock reads `w`, earliest first: none in a gap, two in a fold. */
function instantsAt(w: number, zone: string | undefined): number[] {
  const out: number[] = [];
  for (const near of [w - DAY, w + DAY]) {
    const t = w - (wallAt(near, zone) - near);
    if (wallAt(t, zone) === w && !out.includes(t)) out.push(t);
  }
  return out.sort((a, b) => a - b);
}

/** The first instant the clock reads `w` or later: its first reading in a fold, the change itself in a gap. */
function firstAt(w: number, zone: string | undefined): number {
  const at = instantsAt(w, zone);
  if (at.length > 0) return at[0];
  // A gap: the clock jumped over w. Before the change it reads under w, after it over.
  let lo = w - (wallAt(w + DAY, zone) - (w + DAY));
  let hi = w - (wallAt(w - DAY, zone) - (w - DAY));
  if (!(lo < hi)) return hi;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (wallAt(mid, zone) >= w) hi = mid;
    else lo = mid;
  }
  return hi;
}

/** The last instant the clock passes `w` going forward: where a day that reaches `w` at its end truly ends. */
function lastPassing(w: number, zone: string | undefined): number {
  const up = instantsAt(w, zone).filter((t) => wallAt(t - 1, zone) < w);
  return up.length > 0 ? up[up.length - 1] : firstAt(w, zone);
}

function dateAt(t: number, zone: string | undefined): Ymd {
  const w = new Date(wallAt(t, zone));
  return { y: w.getUTCFullYear(), m: w.getUTCMonth() + 1, d: w.getUTCDate() };
}

const addDays = (x: Ymd, n: number): Ymd => {
  const w = new Date(Date.UTC(x.y, x.m - 1, x.d + n));
  return { y: w.getUTCFullYear(), m: w.getUTCMonth() + 1, d: w.getUTCDate() };
};

const midnight = (x: Ymd) => Date.UTC(x.y, x.m - 1, x.d);
const before = (a: Ymd, b: Ymd) => midnight(a) < midnight(b);

/** `length` added to `from` on `zone`'s calendar: the same clock time, days later, or months later with the day kept or clamped to the month's last. */
function addOn(from: number, length: TrialLength, zone: string | undefined): number {
  const w = new Date(wallAt(from, zone));
  let y = w.getUTCFullYear();
  let mo = w.getUTCMonth();
  let d = w.getUTCDate();
  if (length.unit === "day") d += length.count;
  else {
    const months = mo + (length.unit === "year" ? 12 * length.count : length.count);
    y += Math.floor(months / 12);
    mo = months % 12;
    d = Math.min(d, new Date(Date.UTC(y, mo + 1, 0)).getUTCDate());
  }
  const target = Date.UTC(y, mo, d, w.getUTCHours(), w.getUTCMinutes(), w.getUTCSeconds(), w.getUTCMilliseconds());
  return firstAt(target, zone);
}

/* ---- the dates ----------------------------------------------------------------- */

/**
 * When a trial that starts at `from` ends: `length` added on the device's
 * calendar and on UTC's, whichever is earlier. On UTC's, days and weeks
 * are absolute time (7 days is 168 hours); on the device's, a week that
 * crosses a spring-forward is 167. Months and years are calendar terms on
 * both. Taking the earlier means whichever way Apple counts, the date
 * we show is never later than its.
 */
export function trialEnd(of: TrialOffer | PeriodLike, from: Instant, timeZone?: string): Date | null {
  const length = "length" in of ? of.length : lengthOf(of);
  const start = ms(from);
  if (!length || !Number.isFinite(start)) return null;
  const zone = timeZone ?? deviceTimeZone();
  return new Date(Math.min(addOn(start, length, zone), addOn(start, length, "UTC")));
}

/** The shortest a period can be on any calendar. */
function shortest(length: TrialLength): number {
  const days = length.unit === "day" ? length.count : length.unit === "month" ? 28 * length.count : 365 * length.count;
  return days * DAY;
}

/**
 * The trial's end as the sheet and Settings, Plan show it, from what the
 * server read of the purchase (plan 5.3), or null when it was no trial or
 * its end can't be known. `introPeriod` is the trial StoreKit showed
 * (`trialOffer(p)?.length`), used when the server sent no period.
 *
 * Apple's `expiresAt`, except when the environment is Sandbox or the
 * period ran plainly short of its length: Sandbox runs a week in 3
 * minutes and TestFlight in a day, and a reviewer would read a cancel-by
 * date already gone. Then `purchasedAt` plus the period, the customer's date.
 */
export function shownEnd(trial: TrialFacts | null | undefined, introPeriod?: PeriodLike | null, timeZone?: string): Date | null {
  if (!trial || trial.offer !== "free_trial") return null;
  const expires = trial.expiresAt ? Date.parse(trial.expiresAt) : NaN;
  const bought = trial.purchasedAt ? Date.parse(trial.purchasedAt) : NaN;
  const length = parseIsoPeriod(trial.offerPeriod) ?? lengthOf(introPeriod);
  const customers = length && Number.isFinite(bought) ? trialEnd(length, bought, timeZone) : null;
  const short =
    trial.environment === "Sandbox" ||
    (!!length && Number.isFinite(expires) && Number.isFinite(bought) && expires - bought < shortest(length) - SHORTENED_SLACK_MS);
  if (short) return customers;
  return Number.isFinite(expires) ? new Date(expires) : customers;
}

/** What a plan surface holds of an App Store row's free trial (0042's environment and end, 0043's two trial columns). */
type TrialRowLike = {
  environment?: string | null;
  expires_at?: string | null;
  in_trial?: boolean | null;
  trial_started_at?: string | null;
};

/**
 * A running free trial in Sandbox (TestFlight and App Review), with its
 * start: the one row whose end a plan surface can't take from Apple,
 * which runs a week there in 3 minutes, and the only row for which it
 * asks StoreKit for the offer's period (#779). A customer's phone never
 * asks. Anything else (no row, "billed", a paid or Production row) is false.
 */
export function sandboxTrialRow(row: TrialRowLike | string | null | undefined): row is TrialRowLike & { trial_started_at: string } {
  return !!row && typeof row === "object" && row.in_trial === true && row.environment === "Sandbox" && !!row.trial_started_at;
}

/**
 * A Sandbox trial row's end as a customer's: its start plus the offer's
 * period, through `shownEnd`, so Settings, Plan, You's card and the manage
 * sheet say the date the sheet's "You're in" said. Null for any other row,
 * or with no period (the offer gone, or StoreKit unread): then Apple's own
 * end stands, as it always has.
 */
export function rowTrialEnd(
  row: TrialRowLike | string | null | undefined,
  introPeriod: PeriodLike | null | undefined,
  timeZone?: string
): Date | null {
  if (!sandboxTrialRow(row) || !introPeriod) return null;
  return shownEnd(
    { offer: "free_trial", expiresAt: row.expires_at ?? null, purchasedAt: row.trial_started_at, offerPeriod: null, environment: "Sandbox" },
    introPeriod,
    timeZone
  );
}

/**
 * The date to cancel by and pay nothing (a safe day, not the last one:
 * Apple's limit is 24 hours before the end), as the start of that local
 * day: the latest date D whose next local midnight is at or before
 * `end` less 25 hours, so anyone who acts on any part of D acts more than
 * 24 hours before the end. Null when D would be before today (`now`'s
 * date): then there is no cancel-by line and no reminder (plan 4.1).
 */
export function cancelBy(end: Instant, now: Instant, timeZone?: string): Date | null {
  const e = ms(end);
  const n = ms(now);
  if (!Number.isFinite(e) || !Number.isFinite(n)) return null;
  const zone = timeZone ?? deviceTimeZone();
  const limit = e - CANCEL_MARGIN_MS;
  let day = addDays(dateAt(limit, zone), -1);
  // Its next midnight is passed before the limit unless a clock change
  // sent the date back across one; then the day before.
  for (let i = 0; i < 3 && lastPassing(midnight(addDays(day, 1)), zone) > limit; i++) day = addDays(day, -1);
  if (before(day, dateAt(n, zone))) return null;
  return new Date(firstAt(midnight(day), zone));
}

/**
 * When the reminder rings: 9 am local on the cancel-by date (the first
 * 9 am, should a clock change repeat it). Null when that is under an hour
 * from `now`: nothing is booked and the person sees the date only.
 */
export function reminderAt(cancelByDate: Instant, now: Instant, timeZone?: string): Date | null {
  const c = ms(cancelByDate);
  const n = ms(now);
  if (!Number.isFinite(c) || !Number.isFinite(n)) return null;
  const zone = timeZone ?? deviceTimeZone();
  const day = dateAt(c, zone);
  const at = firstAt(Date.UTC(day.y, day.m - 1, day.d, REMINDER_HOUR), zone);
  return at - n < REMINDER_MIN_LEAD_MS ? null : new Date(at);
}

/** A day as lib/plan-view.ts's `shortDate` reads one: this runtime's local noon on it. */
const asLocal = (x: Ymd) => new Date(x.y, x.m - 1, x.d, 12);

/**
 * "Sat 19 Dec": the weekday, then `shortDate` (which adds the year more
 * than 300 days from today), for `{cancelBy}` and `{endShort}` (plan 3.2).
 * The date is read in the same zone as the instant was made in.
 */
export function cancelByLabel(date: Instant, now: Instant, timeZone?: string): string {
  const t = ms(date);
  const n = ms(now);
  if (!Number.isFinite(t) || !Number.isFinite(n)) return "";
  const zone = timeZone ?? deviceTimeZone();
  const day = dateAt(t, zone);
  const weekday = WEEKDAYS[new Date(midnight(day)).getUTCDay()];
  return `${weekday} ${shortDate(asLocal(day), asLocal(dateAt(n, zone)))}`;
}

/**
 * The trial day a date falls on, counted on the local calendar from
 * `now`'s date as day 0 (the timeline's "Day 12", "Day 14"). For a free
 * 14 days bought at any hour but the first after midnight, the cancel-by
 * date is day 12 and the end day 14; bought in that hour, the cancel-by
 * date is day 11, and the timeline says so. Never below 0.
 */
export function trialDay(date: Instant, now: Instant, timeZone?: string): number {
  const t = ms(date);
  const n = ms(now);
  if (!Number.isFinite(t) || !Number.isFinite(n)) return 0;
  const zone = timeZone ?? deviceTimeZone();
  return Math.max(0, Math.round((midnight(dateAt(t, zone)) - midnight(dateAt(n, zone))) / DAY));
}

/**
 * A trial's length as the sheet says it: whole weeks as weeks ("2 weeks",
 * "2-week"), everything else as StoreKit gave it ("3 days", "1 month").
 * `noun` for the terms ("2 weeks free"), `adjective` for the tap ("Start
 * 2-week free trial").
 */
export function trialSpan(length: TrialLength): { noun: string; adjective: string } {
  const weeks = length.unit === "day" && length.count % 7 === 0 ? length.count / 7 : null;
  const [count, unit] = weeks ? [weeks, "week"] : [length.count, length.unit];
  return { noun: `${count} ${unit}${count === 1 ? "" : "s"}`, adjective: `${count}-${unit}` };
}
