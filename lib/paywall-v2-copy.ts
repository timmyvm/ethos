/**
 * The iPhone app's Premium sheet in words (components/premium/AppSheet.tsx): every
 * sentence it says that is not in lib/plan-view.ts, every number in them, and the
 * two reads those numbers come from. What Premium gives is lib/paywall-gives.ts.
 *
 * No number here is typed. Their own count and first date come from their
 * recordings, `busy` from their own capped ones, the allowance from `DAILY_GRANT` and
 * the Log's window from `FREE_DAYS` (lib/allowance-copy.ts), a price from StoreKit's
 * `displayPrice`, a trial's length from StoreKit's offer and its dates from
 * lib/trial.ts.
 *
 * Where there is a trial the title is the offer, all of it in one size: how long it is
 * free and what it costs after that. No outcome is promised, and a date is a date,
 * never a countdown.
 */
import { FREE_DAYS } from "./allowance-copy";
import { fetchRepSpine, heldSpine, type RepSpine } from "./client-data";
import { READ_TIMEOUT_MS, withTimeout } from "./load";
import { DAILY_GRANT } from "./metering";
import { own } from "./own-rows";
import { FREE_A_DAY, type SpineFacts } from "./paywall-gives";
import { CANCEL_PATH, MANAGE_COPY } from "./plan-view";
import { currentSession, supabaseBrowser } from "./supabase-browser";
import type { PlanOutcome, StoreProduct, TrialFacts } from "./native-store";
import { PERIOD_WORDS, planPeriodOf, periodOfIso, type PlanPeriod } from "./premium-plans";
import { cancelBy, shownEnd, trialSpan, type PeriodLike, type TrialLength } from "./trial";

/**
 * Help's "How do I cancel Premium?": one answer that is true of a plan bought on the web,
 * of Apple's and of a free trial, in a browser and in the app, so it needs no plan to be
 * read. It names no way to pay, which the app may not (App Review 3.1.1).
 */
export const CANCEL_HELP = `Settings, Plan, then ${MANAGE_COPY.cancel}, or ${MANAGE_COPY.apple}. It stays on until what you’ve paid for runs out. After a declined payment, it ends at once.`;

export const SHEET_V2_COPY = {
  /**
   * The title where the opener brings none and there is no trial: what Premium does, in
   * five words, true for an account with no recordings and one with hundreds. Every
   * recording gets its Ethos number; free scores 3 a day (lib/allowance-copy.ts).
   */
  headline: "Every recording scored, every day",
  /** Under it, what free keeps beside it, so a new account can tell what it lacks. */
  allowance: FREE_A_DAY,
  /** The first words of what the key agrees to: a trial charges nothing at the purchase (Apple bills at its end). */
  noPaymentNow: "No payment due now",
  /** The picker's head and its radio group's name: the subscription's title (3.1.2). */
  plans: "Ethos Premium",
  gives: "What it opens",
  questions: "Questions",
  worth: "Is it worth it?",
  refund: "Can I get a refund?",
  forget: "What if I forget to cancel?",
  cancel: "How do I cancel?",
  refundAnswer: "Apple takes every payment in the app, so refunds go through Apple: reportaproblem.apple.com, then Request a refund.",
  restore: "Restore purchases",
  notificationsOff: "Notifications are off for Ethos on this phone.",
  /** A trial's three days (Timothy, 17 Dec): their name, for a screen reader. */
  timelineLabel: "How your free trial works",
  today: "Today",
  opens: "Everything opens",
  /** The day to cancel by, where the phone rings the reminder booked after the purchase (lib/native-reminders.ts, id 4390). */
  remindStep: "I remind you",
  /** The same where iOS has not been asked yet: it is asked on "You’re in", and only a yes books it. */
  remindAskStep: "I can remind you",
  /** Where nothing will ring. Never "the last day": Apple's limit is 24 hours before the end. */
  cancelStep: "Cancel by then",
  startsStep: "It starts",
  /** the rest of those two, where the phone has the room */
  cancelMore: ", pay nothing",
  startsMore: ", unless you stop it",
  /** Settings, Plan: the reminder's row, and what it says once it is set. */
  remind: "Remind me that morning",
  reminded: "Reminder set",
  remove: "Remove",
} as const;

/* ---- the money states ----------------------------------------------------- */

/**
 * What the sheet says when money goes wrong. Each says what happened and what is safe,
 * never anything the phone cannot know (whether money moved, a charge, a refund):
 * Apple's purchase sheet answered, our server did or didn't, StoreKit did or didn't.
 *
 * The kept state is its own: Apple took the purchase and our server has not confirmed
 * it, so the sheet stops selling (a second purchase is never invited), says the money is
 * safe, and offers the one thing that can work now.
 */
export const MONEY_COPY = {
  safeHead: "Your money is safe",
  kept: "Apple has it and I can’t see it yet.",
  /** and once it has been looked for again: the press is seen to have done something */
  stillKept: "Not yet. I look again each time Ethos opens, and Premium turns on by itself.",
  lookAgain: "Look again",
  /** Apple completed the purchase and our server turned it down (400, 422; lib/native-store.ts `refused`). A person is the way on, and never a second purchase. */
  refused: "Apple has it, and something on my side won’t match it to you. Write to us and we’ll put it right.",
  writeToUs: "Write to us",
  /** StoreKit gave no product, so there is nothing to sell and that is the page: Try again reads it again, and from the second time there is somebody to write to. */
  lostHead: "Premium didn’t load",
  lost: "The App Store didn’t answer.",
  lostAgain: "Still nothing from the App Store. Look again later, or write to us.",
  lostLetter: "Premium, which didn’t load",
  /** Ask to Buy, or a bank's check: Apple's to approve. */
  pendingHead: "Waiting for a yes",
  pending: "It turns on by itself when they say so.",
  done: "Done",
  /** The plan is another Ethos account's, its address masked by the server. */
  otherHead: (account: string | null) => (account ? `This plan is on ${account}` : "This plan is on another account"),
  other: "Sign in there to use it. What’s on this account stays on this account.",
  otherKey: "Sign in there",
} as const;

/** What the letter to us says it came from (content/settings-help.ts problemMailto), with when it was bought in it, so nobody has to go and find out. */
export const moneyLetter = (what: "not confirmed" | "refused" | "slow", at: Date): string =>
  `a Premium purchase that is ${what}, ${at.toLocaleString("en-AU", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" })}`;

/** What the one line over the key says, and whether it offers a person to write to. */
export interface MoneyLine {
  text: string;
  /** A failure is an alert; anything else a status. */
  alert: boolean;
  /** The letter's `where`, or null where nothing on our side can help. */
  help: string | null;
}

export const MONEY_LINES = {
  /**
   * StoreKit's network error, or a phone that says it is offline: the App Store never
   * took it. Not a payment problem, so never the payment method; the phone's own, so
   * there is nobody to write to.
   */
  offline: { text: "You’re offline. Try again once you’re back.", alert: true, help: null },
  /** StoreKit refused the purchase (not a cancel, which says nothing, nor the network). */
  failed: { text: "The App Store didn’t take it.", alert: true, help: null },
  /** The second time: advice, never a cause the phone can't know, and somebody to write to. */
  failedAgain: { text: "Still no luck.", alert: true, help: "a Premium purchase that failed" },
  /** A sandbox purchase on an account the server gives no test Premium (lib/apple-sandbox.ts). */
  testOnly: { text: "Test purchases only work on test accounts.", alert: false, help: null },
} as const satisfies Record<string, MoneyLine>;

/**
 * The line for a purchase StoreKit did not complete, by its cause: the
 * network (StoreKit's network error, or `navigator.onLine` false), which
 * is the phone's, or anything else, and then by whether it is the first time.
 */
export function buyFailedLine(message: string | null | undefined, online: boolean, again = false): MoneyLine {
  const net = /network|internet|offline|connection|connect\b|not connected/i.test(message ?? "");
  if (!online || net) return MONEY_LINES.offline;
  return again ? MONEY_LINES.failedAgain : MONEY_LINES.failed;
}

/** What Restore came to, as the second line of its own row, on the sheet and in Settings, Plan. Null says nothing: they called Apple's own question off. */
export function restoreSays(out: PlanOutcome): string | null {
  switch (out.status) {
    case "on":
      return "Found it. Premium is on.";
    case "none":
      return "Nothing to restore on this Apple Account. If another one paid, sign in to it in the Settings app, then try again.";
    case "testOnly":
      return MONEY_LINES.testOnly.text;
    case "other":
      return `${MONEY_COPY.otherHead(out.account)}. Sign in there to use it.`;
    case "needsAccount":
      return "Premium needs an account. Make one first, then try again.";
    case "pending":
      return `${MONEY_COPY.pendingHead}. ${MONEY_COPY.pending}`;
    case "kept":
      return `${MONEY_COPY.kept} It’s looked for again each time Ethos opens.`;
    case "refused":
      return MONEY_COPY.refused;
    case "cancelled":
    case "unavailable":
      return null;
    default:
      return "That didn’t go through. Try again.";
  }
}

/* ---- the three plans (lib/premium-plans.ts) ------------------------------- */

/** A product's period: its id's, which never drifts; StoreKit's ISO period where the id is unknown; a month otherwise. */
export function periodOfProduct(p: Pick<StoreProduct, "id" | "period">): PlanPeriod {
  return planPeriodOf(p.id) ?? periodOfIso(p.period) ?? "month";
}

/**
 * `amount` written the way StoreKit wrote `template` ("A$79.99" and 6.6658
 * give "A$6.67"; "79,99 €" gives "6,67 €"): its symbol, its place, its
 * decimal mark and its grouping, rounded to its decimals. Null when the
 * template has no figure to follow. Never a price of ours: the template
 * is StoreKit's `displayPrice` and the amount is StoreKit's `price` divided.
 */
export function priceLike(template: string, amount: number): string | null {
  if (!Number.isFinite(amount) || amount < 0) return null;
  const m = /\d(?:[\d.,'\u00a0\u202f ]*\d)?/.exec(template);
  if (!m) return null;
  const figure = m[0];
  const tail = /([.,])(\d{1,2})$/.exec(figure);
  const decimals = tail ? tail[2].length : 0;
  const mark = tail ? tail[1] : ".";
  const whole = tail ? figure.slice(0, figure.length - decimals - 1) : figure;
  const group = (/[.,'\u00a0\u202f ]/.exec(whole) ?? [null])[0];
  const [int, frac] = amount.toFixed(decimals).split(".");
  const grouped = group ? int.replace(/\B(?=(\d{3})+(?!\d))/g, group) : int;
  return `${template.slice(0, m.index)}${grouped}${frac ? `${mark}${frac}` : ""}${template.slice(m.index + figure.length)}`;
}

/**
 * Yearly's saving against twelve months of Monthly, from StoreKit's two
 * prices in one currency, rounded down so it is never more than true;
 * null unless both are known and it saves at least 1%.
 */
export function yearlySaving(
  yearly: Pick<StoreProduct, "price" | "currencyCode"> | null | undefined,
  monthly: Pick<StoreProduct, "price" | "currencyCode"> | null | undefined
): number | null {
  if (!yearly || !monthly || !(yearly.price > 0) || !(monthly.price > 0)) return null;
  if (!yearly.currencyCode || yearly.currencyCode !== monthly.currencyCode) return null;
  const pct = Math.floor((1 - yearly.price / (12 * monthly.price)) * 100 + 1e-9);
  return pct >= 1 && pct < 100 ? pct : null;
}

/** "Save 48%". */
export const saveLine = (pct: number) => `Save ${pct}%`;

/** Yearly's price a month ("A$6.67 a month"), in StoreKit's own format; null where it can't be said. */
export function perMonthLine(yearly: Pick<StoreProduct, "price" | "displayPrice"> | null | undefined): string | null {
  if (!yearly || !(yearly.price > 0)) return null;
  const each = priceLike(yearly.displayPrice, yearly.price / 12);
  return each ? `${each} ${PERIOD_WORDS.month.per}` : null;
}

/**
 * What the sheet is saying (components/premium/AppSheet.tsx). `pending`, `kept`
 * and `refused` are a purchase that is out: waiting on somebody's approval, taken
 * by Apple and not yet confirmed by our server, taken by Apple and turned down by
 * it. None of them can sell a second one.
 */
export type SheetKind = "sell" | "account" | "other" | "have" | "pending" | "kept" | "refused" | "inPaid" | "inTrial";

/**
 * The trial's dates as the sheet says them (the three days, "Is it worth it?" and "What
 * if I forget to cancel?"): only while it can still start one, on the sheet that sells
 * or the account it asks for on the way. A purchase that is out may have been a
 * trial or not, and started when Apple says (#775); one already made, or somebody
 * else's, cannot start one at all (#784).
 */
export function sheetDates(p: { kind: SheetKind; cancelBy: string | null; endShort: string | null }): { cancelBy: string; endShort: string } | null {
  if (!p.cancelBy || !p.endShort) return null;
  return p.kind === "sell" || p.kind === "account" ? { cancelBy: p.cancelBy, endShort: p.endShort } : null;
}

/** "How do I cancel?" on the sheet that sells: Apple's plan, and what is left of what they paid for. */
export const CANCEL_ANSWER = `${CANCEL_PATH}. Premium runs to the end of the week, month or year you paid for.`;

/* ---- the trial in words -------------------------------------------------- */

/** `{trial}`: the intro period in words, whole weeks as weeks: "2 weeks", "3 days", "1 month". */
export function trialWords(length: TrialLength): string {
  return trialSpan(length).noun;
}

/** The title where there is a trial, on two lines: "2 weeks free," and "then A$79.99 a year". `price` is said on its own, because it turns to another plan's. */
export function trialTitle(p: { trial: string; price: string; period: PlanPeriod }): { free: string; then: string; price: string; after: string } {
  return { free: `${p.trial} free,`, then: "then", price: p.price, after: `\u00a0${PERIOD_WORDS[p.period].per.replace(" ", "\u00a0")}` };
}

/** The key while a trial is offered: "Start 2 weeks free", the length StoreKit's. */
export function trialTap(length: TrialLength): string {
  return `Start ${trialWords(length)} free`;
}

/**
 * What the key agrees to (App Review 3.1.2): with a trial, its length and
 * what it renews into; the selected plan's price and period, StoreKit's;
 * that it renews by itself; and where it is cancelled. Who bills it is
 * Apple's own purchase sheet's to say, and Terms'.
 */
export function planTerms(p: { trial: string | null; price: string; period: PlanPeriod }): string {
  const per = PERIOD_WORDS[p.period].per;
  const head = p.trial ? `${p.trial} free, then ${p.price} ${per}` : `${p.price} ${per}`;
  return `${head}. Renews automatically until you cancel in Settings, Plan.`;
}

/** Settings, Plan and the sheet on You, in a trial: the line that matters. */
export function cancelByLine(cancelBy: string): string {
  return `Cancel by ${cancelBy} and it stays free`;
}

/** "6th", "22nd", "1st". */
export function nth(n: number): string {
  const tens = n % 100;
  const end = tens > 10 && tens < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${end}`;
}

const LONG_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const dayMonth = (d: Date) => `${d.getDate()} ${LONG_MONTHS[d.getMonth()]}`;

/**
 * The one line a trial adds to "You’re in": when it stops being free, and who will say
 * so. "Free until 8 January. I’ll remind you on the 6th." Where nothing will ring, the
 * day to keep is the one to cancel by, never the last one, which is too late (Apple's
 * limit is 24 hours before the end). `rings` null: iOS is being asked.
 */
export function trialLine(p: { end: Date | null; by: Date | null; rings: boolean | null }): string | null {
  if (!p.end) return null;
  const free = `Free until ${dayMonth(p.end)}.`;
  if (!p.by || p.rings === null) return free;
  const on = p.by.getMonth() === p.end.getMonth() ? `the ${nth(p.by.getDate())}` : dayMonth(p.by);
  return p.rings ? `${free} I’ll remind you on ${on}.` : `${free} Cancel by ${on} and you pay nothing.`;
}

/**
 * What the phone can do about a reminder: ring one (iOS said yes),
 * ask (never asked), nothing (said no), or nothing at all (a build
 * without the plugin, or one that can't read it).
 */
export type ReminderReach = "granted" | "prompt" | "denied" | "absent";

/**
 * "What if I forget to cancel?", by what the phone can do. The reminder is
 * booked by itself once the purchase is verified (Timothy, 17 Dec), so it
 * is said as a fact where iOS allows it, and as a question iOS asks where
 * it never has. `hour` is the shared hour formatter's 9:00 ("9 am").
 */
export function forgetAnswer(cancelBy: string, reach: ReminderReach, hour: string): string {
  if (reach === "denied") return `${SHEET_V2_COPY.notificationsOff} So keep the date: cancel by ${cancelBy} in ${CANCEL_PATH}.`;
  if (reach === "absent") return `Keep the date: cancel by ${cancelBy} in ${CANCEL_PATH}.`;
  if (reach === "prompt") return `Once you start, I ask to send you notifications, then remind you at ${hour} on ${cancelBy}. To cancel: ${CANCEL_PATH}.`;
  return `I remind you at ${hour} on ${cancelBy}. To cancel: ${CANCEL_PATH}.`;
}

/**
 * "Is it worth it?": their own busy days when there are any (a figure
 * of theirs, from their own capped recordings); otherwise, with a trial, its
 * cancel-by date; otherwise what free keeps. `busy` null is a read that
 * failed: the busy-0 answer, which states no figure of theirs. The trial
 * answer names no length: the cancel-by date comes about two days before
 * the end (lib/trial.ts), so "use it for 7 days, then decide by" it
 * would say two things at once. `cancelBy` null (a purchase still out)
 * is the no-trial answer.
 */
export function worthAnswer(p: { busy: number | null; trial: string | null; cancelBy: string | null }): string {
  if (p.busy !== null && p.busy > 0) {
    return `On ${p.busy} of your last ${BUSY_WINDOW_DAYS} days you went past the free ${DAILY_GRANT} scored recordings.`;
  }
  if (p.trial && p.cancelBy) {
    return `Use it the way you practise now, then decide by ${p.cancelBy}. Your recordings stay on your account either way.`;
  }
  return `Free keeps ${DAILY_GRANT} scored recordings a day, and your Log shows day 1 and the last ${FREE_DAYS} days. The list here is what Premium adds.`;
}

/** One of the three days of a trial. */
export interface TimelineStep {
  key: "start" | "cancel" | "charge";
  when: string;
  what: string;
  /** the end of the sentence, which a short phone only says out loud */
  more?: string;
}

/**
 * A trial in three days side by side: today, the day it can still be cancelled by for
 * nothing, and the day it starts. The dates are lib/trial.ts's, and the reminder is
 * named only where the phone can ring one.
 */
export function timelineSteps(p: { cancelBy: string; endShort: string; reach: ReminderReach }): TimelineStep[] {
  const rings = p.reach === "granted" ? SHEET_V2_COPY.remindStep : p.reach === "prompt" ? SHEET_V2_COPY.remindAskStep : null;
  return [
    { key: "start", when: SHEET_V2_COPY.today, what: SHEET_V2_COPY.opens },
    { key: "cancel", when: p.cancelBy, ...(rings ? { what: rings } : { what: SHEET_V2_COPY.cancelStep, more: SHEET_V2_COPY.cancelMore }) },
    { key: "charge", when: p.endShort, what: SHEET_V2_COPY.startsStep, more: SHEET_V2_COPY.startsMore },
  ];
}

/* ---- which "You're in" ---------------------------------------------------- */

/** "You're in", plain, or the trial's with its dates (null where they can't be known). */
export type InFor =
  | { kind: "plain" }
  | { kind: "trial"; end: Date | null; cancelBy: Date | null; environment: TrialFacts["environment"] };

/**
 * Which "You're in" a purchase or a restore that turned Premium on gets
 * (plan 3.4). The trial's only when the server's verified answer says
 * `offer: "free_trial"`: never from what the sheet offered before the
 * purchase, so a paid answer where a trial was offered says no trial line.
 * Its end is `shownEnd` (Sandbox and a shortened period read as the
 * customer's date), with `introPeriod` the offer StoreKit showed, and
 * its cancel-by date null once it would be before today.
 */
export function youreInFor(out: { trial?: TrialFacts }, introPeriod: PeriodLike | null, now: Date, timeZone?: string): InFor {
  const trial = out.trial;
  if (trial?.offer !== "free_trial") return { kind: "plain" };
  const end = shownEnd(trial, introPeriod, timeZone);
  return { kind: "trial", end, cancelBy: end ? cancelBy(end, now, timeZone) : null, environment: trial.environment };
}

/* ---- the person's own numbers (plan 4.2) ---------------------------------- */

/** The spine's count and its earliest row. */
export function spineFacts(rows: readonly Pick<RepSpine, "created_at">[]): SpineFacts {
  let first = Infinity;
  for (const r of rows) {
    const t = Date.parse(r.created_at);
    if (Number.isFinite(t) && t < first) first = t;
  }
  return { n: rows.length, first: Number.isFinite(first) ? new Date(first) : null };
}

/** The spine as this visit already holds it, or null when no screen has read it yet. */
export function heldSpineFacts(): SpineFacts | null {
  const rows = heldSpine();
  return rows ? spineFacts(rows) : null;
}

/** The spine's facts, read; null when the read failed, and then no figure of theirs is said. */
export async function readSpineFacts(): Promise<SpineFacts | null> {
  try {
    return spineFacts(heldSpine() ?? (await fetchRepSpine()));
  } catch {
    return null;
  }
}

/* ---- busy days ------------------------------------------------------------ */

/** "Your last 14 days": today and the 13 before it, on this phone's calendar. */
export const BUSY_WINDOW_DAYS = 14;

const localDay = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** The first moment of the window: midnight, 13 local days before today. */
export function busySince(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - (BUSY_WINDOW_DAYS - 1));
}

/**
 * How many distinct local days in the window hold a capped take: one
 * stored past the day's scored recordings (`dimensions.capped`, #524).
 * Never a count of rows: a take with no substance never spends a scored
 * recording, a failed coach hands it back, and Premium days are never
 * metered, so "more than 3 rows" is not "past 3 scored" (plan 4.2).
 */
export function busyDays(rows: readonly { created_at: string; capped?: unknown }[], now: Date): number {
  const since = busySince(now).getTime();
  const end = now.getTime();
  const days = new Set<string>();
  for (const r of rows) {
    if (r.capped !== true) continue;
    const t = Date.parse(r.created_at);
    if (!Number.isFinite(t) || t < since || t > end) continue;
    days.add(localDay(new Date(t)));
  }
  return days.size;
}

/** Rows a 14-day window could hold, with room: more than any day's takes would reach. */
const BUSY_READ_LIMIT = 1000;

/**
 * The narrow read behind `busy`: the person's own takes from the window,
 * the date and the meter's mark only, under the same row security as
 * the spine. Null when it fails or there is no session: unknown, never 0.
 */
export async function readBusy(now: Date): Promise<number | null> {
  const db = supabaseBrowser();
  if (!db) return null;
  try {
    const me = (await currentSession())?.userId ?? null;
    if (!me) return null;
    const { data, error } = await own(db.from("reps").select("created_at, capped:dimensions->capped"), me)
      .gte("created_at", busySince(now).toISOString())
      .order("created_at", { ascending: false })
      .limit(BUSY_READ_LIMIT);
    if (error) return null;
    return busyDays((data as { created_at: string; capped?: unknown }[] | null) ?? [], now);
  } catch {
    return null;
  }
}
