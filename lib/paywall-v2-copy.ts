/**
 * The app's Premium sheet v2 in words (docs/paywall-v2/plan.md, 3.2 and
 * 4.2): every string components/premium/AppSheetV2.tsx and the trial's
 * rows on Settings, Plan say, every token in them, and the two reads the
 * numbers come from.
 *
 * Every number is a token, never typed: the person's own count and first
 * date from the spine, `busy` from their own capped takes, the allowance
 * from `DAILY_GRANT` and the Log's window from `FREE_DAYS`
 * (lib/allowance-copy.ts), the price from StoreKit's `displayPrice`, the
 * trial's length from StoreKit's offer and its dates from lib/trial.ts.
 *
 * Two registers (COPY-RULES.md): the ledger everywhere, and Demos once,
 * at the trial's "You're in". The sell state's one negation is the
 * mantra (`PAYWALL_COPY.closing`, kept where v1 keeps it); nothing here
 * adds another. No outcome promise, no urgency: the cancel-by date is a
 * fact, never a countdown.
 */
import {
  CODE_CANCEL_ANSWER,
  DECLINED_ENDING_CANCEL_ANSWER,
  ENDING_CANCEL_ANSWER,
  NATIVE_CANCEL_ANSWER,
  NATIVE_CANCEL_ANSWER_TRIAL,
  SETTLING_CANCEL_ANSWER,
  WEB_CANCEL_ANSWER,
} from "@/content/settings-help";
import { FREE_DAYS } from "./allowance-copy";
import { fetchApplePlan, fetchBilling, fetchProfile, fetchRepSpine, heldSpine, type ProfileRow, type RepSpine } from "./client-data";
import { PROFILE_KEY, forgetFlight } from "./held";
import { READ_TIMEOUT_MS, withTimeout } from "./load";
import { DAILY_GRANT } from "./metering";
import { own } from "./own-rows";
import { DECLINED_CANCEL, PENDING_LINE, planView, settledPlan, shortDate, type PlanView, type SettledPlan } from "./plan-view";
import { currentSession, supabaseBrowser } from "./supabase-browser";
import type { TrialFacts } from "./native-store";
import { cancelBy, shownEnd, type PeriodLike, type TrialLength } from "./trial";

/** The cancel path, always whole (content/settings-help.ts). */
export const CANCEL_PATH = "Settings, Plan, Manage plan, then Manage subscription";

/** Said where the phone has said no to Ethos's notifications. */
const NOTIFICATIONS_OFF = "Notifications are off for Ethos on this phone.";

export const SHEET_V2_COPY = {
  /** v1's own default (Paywall.tsx), for N of 0 or a failed read with no opener's headline. Never a 0. */
  defaultHeadline: "Premium opens everything",
  questions: "Questions",
  worth: "Is it worth it?",
  refund: "Can I get a refund?",
  forget: "What if I forget to cancel?",
  cancel: "How do I cancel?",
  refundAnswer: "Apple takes every payment in the app, so refunds go through Apple: reportaproblem.apple.com, then Request a refund.",
  /**
   * The same question for a plan bought on the web, paid to Ethos through
   * Stripe: the web Terms' refund rule (components/TermsBilling.tsx,
   * Refunds) said without its negation, since the mantra is the sheet's
   * one, and Terms' own address for questions.
   */
  refundWebAnswer: "Ethos refunds part of a month only where the Australian Consumer Law says it must. Ask at hello@speakethos.com.",
  /** The trial's tap: the wording of Apple's own HIG example. Never the length, never "$0.00" (plan R2). */
  tryFree: "Try it free",
  /** Demos, once, at the trial's "You're in": speech, so it keeps its stop. */
  demos: "You're in. I'll be listening.",
  notificationsOff: NOTIFICATIONS_OFF,
  deniedLine: `${NOTIFICATIONS_OFF} To cancel: ${CANCEL_PATH}.`,
  absentLine: `To cancel: ${CANCEL_PATH}.`,
  remove: "Remove",
  /** The charge timeline's head, for a screen reader (the steps say the rest). */
  timelineLabel: "How the free trial runs",
  today: "Today",
  opens: "Premium opens",
  /** The cancel-by step where the phone can ring a reminder. */
  reminderStep: "Reminder, if you set one",
  /**
   * The same step where it can't (notifications off, or no plugin). Never
   * "the last day": Apple's own limit is 24 hours before the end, a day or
   * more after the date shown, so only "by this date" is true.
   */
  cancelStep: "Cancel by this date",
  /** The day the trial ends: no price here, the shelf's figure and the terms say it. */
  chargeStep: "Monthly billing starts",
} as const;

/** "How do I cancel?" where no trial is offered: the Help answer, as it stands. */
export const CANCEL_ANSWER = NATIVE_CANCEL_ANSWER;

/**
 * "How do I cancel?" as the sheet asks it: the Help answer, in its trial
 * words when the shelf offered a trial. That is only while a purchase is
 * still out (Ask to Buy, or kept unconfirmed), which may turn out to be a
 * free trial, so "the month you paid for" may be false (#775).
 */
export function cancelAnswer(trialOffered: boolean): string {
  return trialOffered ? NATIVE_CANCEL_ANSWER_TRIAL : NATIVE_CANCEL_ANSWER;
}

/** What the sheet's shelf is showing (components/premium/AppSheetV2.tsx). */
export type ShelfKind = "sell" | "other" | "account" | "have" | "inPaid" | "inTrial";

/**
 * The trial's dates as the sheet says them (the timeline, the line under
 * the tap, "Is it worth it?" and "What if I forget to cancel?"): only
 * while the sheet can still sell the trial, on the sell shelf or the
 * account ask on the way to it, and never while a purchase is out (#775).
 * With Premium already on ("have"), the plan on another account, or a
 * purchase made, nothing on the sheet can start a trial, so it says no
 * date about one (#784), whatever StoreKit still offers.
 */
export function sheetDates(p: {
  kind: ShelfKind;
  outstanding: boolean;
  cancelBy: string | null;
  endShort: string | null;
}): { cancelBy: string; endShort: string } | null {
  if (p.outstanding || !p.cancelBy || !p.endShort) return null;
  return p.kind === "sell" || p.kind === "account" ? { cancelBy: p.cancelBy, endShort: p.endShort } : null;
}

/**
 * How Premium already on this account is cancelled, from where it came
 * (#792), read as Settings, Plan reads it (lib/plan-view.ts `planView`):
 * - `apple`: an App Store plan, cancelled in Apple's subscriptions;
 * - `web`: a plan bought on the web that renews, which Manage plan's
 *   Cancel plan sets to end with the paid month, in the app too
 *   (components/premium/ManageSheet.tsx);
 * - `declined`: a plan bought on the web whose renewal was declined
 *   (past due, or unpaid once the retries ran out), which the same
 *   Cancel plan ends at once, cancelling the declined charge (lib/plan-view.ts
 *   `appConfirmBody`, `DECLINED_CANCEL`; lib/billing.ts cancelPlan);
 * - null: nothing to cancel or nothing known: a code (no plan, no end),
 *   a plan already set to end, one still pending, or a read that failed.
 */
export type CancelWay = "apple" | "web" | "declined";

export function cancelWayOf(view: PlanView): CancelWay | null {
  if (view.cancelling) return null;
  if (view.kind === "apple") return "apple";
  if (view.kind === "pastDue" || view.kind === "unpaid") return "declined";
  return view.kind === "active" || view.kind === "floor" ? "web" : null;
}

/**
 * Who took Premium's payments, and so who refunds them (#796): Apple for
 * an App Store plan, Ethos (through Stripe) for a plan bought on the web
 * in any state that has been paid, set to end and declined included.
 * Null for a code, which paid nothing, a first payment still pending,
 * and a source that couldn't be read.
 */
export type PremiumSource = "apple" | "web";

export function premiumSourceOf(view: PlanView): PremiumSource | null {
  if (view.kind === "apple") return "apple";
  return view.kind === "active" || view.kind === "floor" || view.kind === "ending" || view.kind === "pastDue" || view.kind === "unpaid"
    ? "web"
    : null;
}

/** Where Premium already on came from, for the have shelf's two answers. */
export interface PremiumWay {
  source: PremiumSource | null;
  cancel: CancelWay | null;
}

/**
 * The plan's three reads as Settings, Plan makes them, once: the profile
 * (as read, or undefined where it failed), the billing row and the App
 * Store row, each with the page's read ceiling. A read that fails is
 * undefined, which planView reads as unknown.
 */
async function planReads(profile: Promise<ProfileRow | null | undefined>) {
  const [p, billing, apple] = await Promise.all([
    profile,
    withTimeout(fetchBilling(), READ_TIMEOUT_MS).catch(() => undefined),
    withTimeout(fetchApplePlan(), READ_TIMEOUT_MS).catch(() => undefined),
  ]);
  return { p, billing, apple };
}

/** The plan as Settings, Plan reads it, once. */
async function planOnce(profile: Promise<ProfileRow | null | undefined>): Promise<PlanView> {
  const { p, billing, apple } = await planReads(profile);
  return planView(p, billing, new Date(), apple);
}

/**
 * Where Premium came from, for the "have" shelf: the billing row and the
 * App Store row with the page's read ceiling, beside the profile that
 * says Premium is on. A read that fails is a source unknown (nulls).
 */
export async function readPremiumWay(profile: ProfileRow): Promise<PremiumWay> {
  const view = await planOnce(Promise.resolve(profile));
  return { source: premiumSourceOf(view), cancel: cancelWayOf(view) };
}

/**
 * The plan as Help reads it: as Settings, Plan does (lib/plan-view.ts
 * `settledPlan`), or `settling`, Premium a paid plan wrote that outlives
 * its plan's row while the plan's news is on its way (#805), which
 * planView alone would call a code.
 */
export type HelpPlan = SettledPlan;

/**
 * Help's read of where Premium came from (#800): the profile, the billing
 * row and the App Store row, at once. Premium with no live plan reads as
 * a code only once the App Store's read has answered (#802): Help tells a
 * code its Premium is free, so an App Store row that couldn't be read
 * (undefined, lib/client-data.ts `fetchApplePlan`) leaves it unknown,
 * and Help offers the read again rather than call a subscription free.
 * And only as Settings, Plan says it (lib/plan-view.ts `settledPlan`):
 * an App Store row past its end that Apple may still renew is Apple's
 * (#809), and Premium with an end and no plan that runs is a paid plan
 * whose row has moved on first: `settling` (#805).
 *
 * `again` is Try again's read (#807): the profile's request still out is
 * no longer shared (lib/held.ts `forgetFlight`), so a request that stalled
 * when the connection did is asked afresh, and the row lands as soon as
 * the connection is back. Only that request is let go (#808): the held
 * profile, the record kept between opens and every other read in flight
 * stay, so a Try again that fails offline takes nothing from the other
 * screens. Help's first read shares whatever read is already out.
 */
export async function readHelpPlan(again = false): Promise<HelpPlan> {
  if (again) forgetFlight(PROFILE_KEY);
  const { p, billing, apple } = await planReads(withTimeout(fetchProfile(), READ_TIMEOUT_MS).catch(() => undefined));
  const now = new Date();
  const view = planView(p, billing, now, apple);
  if (view.kind !== "code") return view;
  /* An unread billing row is planView's unknown. */
  if (apple === undefined) return planView(p, undefined, now, apple);
  return settledPlan(view, p, apple, now);
}

/** How a declined web plan is cancelled: the web path, then what its confirm says the cancel does. */
export const DECLINED_CANCEL_ANSWER = `${WEB_CANCEL_ANSWER.slice(0, WEB_CANCEL_ANSWER.indexOf(".") + 1)} ${DECLINED_CANCEL}`;

/**
 * "How do I cancel?" by the shelf: in the trial's words under a trial
 * shelf (`cancelAnswer`). With Premium already on, by where it came from
 * (`way`, #792), in Help's own words for that source: an App Store plan
 * in Help's answer for a shell that draws v2 (true of a trial and of a
 * paid month, #784), a plan bought on the web in Help's web answer, one
 * whose renewal was declined in the same path with what its cancel does
 * (`DECLINED_CANCEL`, the confirm's words), and null, the question left
 * out, where there is nothing to cancel or nothing known.
 */
export function sheetCancelAnswer(kind: ShelfKind, trialShelf: boolean, way?: CancelWay | null): string | null {
  if (kind !== "have") return cancelAnswer(trialShelf);
  if (way === "apple") return NATIVE_CANCEL_ANSWER_TRIAL;
  if (way === "web") return WEB_CANCEL_ANSWER;
  if (way === "declined") return DECLINED_CANCEL_ANSWER;
  return null;
}

/**
 * Help's "How do I cancel Premium?" (#800, content/settings-help.ts
 * `faqFor`): the have shelf's answer for the same account, in the app and
 * on the web, since Manage plan offers the same way in both
 * (components/premium/ManageSheet.tsx: Apple's subscriptions for an App
 * Store plan, Cancel plan for a plan bought on the web). With no plan, the
 * way a plan bought here would be cancelled: Apple's in the app, in the
 * words true of a trial and a paid month (#798), Cancel plan on the web.
 * Where the sheet leaves the question out, Help says what is true (#802),
 * so its row always lands at the height of the row it held: a code is
 * free and stays on, a plan already set to end says so and where its date
 * is (Settings, Plan's row, or Manage plan for a declined one, whose row
 * has none, #806), a first payment pending says when Premium switches on
 * (`PENDING_LINE`, You's card's words), and a paid plan whose row has
 * moved on first says the plan is being updated and where to ask (#805).
 * Null only for a read that failed, where Help offers the read again.
 */
export function helpCancelAnswer(view: HelpPlan, native: boolean): string | null {
  if (view.kind === "settling") return SETTLING_CANCEL_ANSWER;
  const way = cancelWayOf(view);
  if (way) return sheetCancelAnswer("have", true, way);
  if (view.kind === "free" || view.kind === "ended") return native ? NATIVE_CANCEL_ANSWER_TRIAL : WEB_CANCEL_ANSWER;
  if (view.kind === "code") return CODE_CANCEL_ANSWER;
  /* Before `cancelling`: a pending plan's Settings, Plan says no end date, only that its first payment is pending. */
  if (view.kind === "incomplete") return PENDING_LINE;
  /* A declined plan set to end: its row says "set to end" with no date; Manage plan has it. */
  if (view.cancelling && view.declined && view.kind === "ending") return DECLINED_ENDING_CANCEL_ANSWER;
  if (view.cancelling) return ENDING_CANCEL_ANSWER;
  return null;
}

/**
 * "Can I get a refund?" by the shelf: Apple's answer wherever the sheet
 * sells or has just sold, since that purchase is Apple's. With Premium
 * already on, by who took the payment (`source`): Apple's for an App
 * Store plan, the web Terms' rule for a plan bought on the web, and null,
 * the question left out, for a code or a source unknown.
 */
export function sheetRefundAnswer(kind: ShelfKind, source?: PremiumSource | null): string | null {
  if (kind !== "have" || source === "apple") return SHEET_V2_COPY.refundAnswer;
  return source === "web" ? SHEET_V2_COPY.refundWebAnswer : null;
}

/* ---- the trial in words -------------------------------------------------- */

/** `{trial}`: the intro period in words, "7 days", "1 month", "2 years". */
export function trialWords(length: TrialLength): string {
  const unit = length.unit === "day" ? "day" : length.unit === "month" ? "month" : "year";
  return `${length.count} ${unit}${length.count === 1 ? "" : "s"}`;
}

/** The trial's terms, over the tap: its length, then the renewal at StoreKit's price and who bills it. */
export function trialTerms(trial: string, price: string): string {
  return `${trial} free, then renews monthly at ${price} until you cancel. Billed to your Apple Account.`;
}

/** Under the tap, and on the trial's "You're in" and Settings, Plan. */
export function cancelByLine(cancelBy: string): string {
  return `Cancel by ${cancelBy} and it stays free.`;
}

/** The reminder's tap. */
export function remindLabel(cancelBy: string): string {
  return `Remind me on ${cancelBy}`;
}

/** Once booked. `hour` is the shared hour formatter's 9:00 ("9 am" in Melbourne). */
export function reminderSetLine(cancelBy: string, hour: string): string {
  return `Reminder set for ${cancelBy}, ${hour}.`;
}

/**
 * What the phone can do about a reminder: ring one (iOS said yes),
 * ask (never asked), nothing (said no), or nothing at all (a build
 * without the plugin, or one that can't read it).
 */
export type ReminderReach = "granted" | "prompt" | "denied" | "absent";

/** "What if I forget to cancel?", by what the phone can do. */
export function forgetAnswer(cancelBy: string, reach: ReminderReach): string {
  if (reach === "denied") {
    return `Notifications are off for Ethos on this phone, so keep the date: cancel by ${cancelBy} in ${CANCEL_PATH}.`;
  }
  if (reach === "absent") return `Keep the date: cancel by ${cancelBy} in ${CANCEL_PATH}.`;
  return `After you start, one tap books a reminder for ${cancelBy}, on the next screen or in Settings, Plan. To cancel: ${CANCEL_PATH}.`;
}

/**
 * "Is it worth it?": their own busy days when there are any (a figure
 * of theirs, from their own capped takes); otherwise, with a trial, its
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
  return `Free keeps ${DAILY_GRANT} scored recordings a day and the last ${FREE_DAYS} days of your Log. The list above is what Premium adds.`;
}

/** One step of the trial's charge timeline. */
export interface TimelineStep {
  key: "start" | "cancel" | "charge";
  when: string;
  what: string;
}

/**
 * The charge timeline (Claude's addition to the plan, #774): today, the
 * cancel-by date, the day billing starts. Only true dates (lib/trial.ts),
 * no price (the shelf's figure and the terms say it), and the reminder
 * named only where the phone can ring one.
 */
export function timelineSteps(p: { cancelBy: string; endShort: string; reach: ReminderReach }): TimelineStep[] {
  const canRing = p.reach === "granted" || p.reach === "prompt";
  return [
    { key: "start", when: SHEET_V2_COPY.today, what: SHEET_V2_COPY.opens },
    { key: "cancel", when: p.cancelBy, what: canRing ? SHEET_V2_COPY.reminderStep : SHEET_V2_COPY.cancelStep },
    { key: "charge", when: p.endShort, what: SHEET_V2_COPY.chargeStep },
  ];
}

/* ---- which "You're in" ---------------------------------------------------- */

/** v1's "You're in", or the trial's with its dates (null where they can't be known). */
export type YoureIn =
  | { kind: "plain" }
  | { kind: "trial"; end: Date | null; cancelBy: Date | null; environment: TrialFacts["environment"] };

/**
 * Which "You're in" a purchase or a restore that turned Premium on gets
 * (plan 3.4). The trial's only when the server's verified answer says
 * `offer: "free_trial"`: never from what the shelf showed before the
 * purchase, so a paid answer under a trial shelf says no trial line.
 * Its end is `shownEnd` (Sandbox and a shortened period read as the
 * customer's date), with `introPeriod` the offer StoreKit showed, and
 * its cancel-by date null once it would be before today.
 */
export function youreInFor(out: { trial?: TrialFacts }, introPeriod: PeriodLike | null, now: Date, timeZone?: string): YoureIn {
  const trial = out.trial;
  if (trial?.offer !== "free_trial") return { kind: "plain" };
  const end = shownEnd(trial, introPeriod, timeZone);
  return { kind: "trial", end, cancelBy: end ? cancelBy(end, now, timeZone) : null, environment: trial.environment };
}

/* ---- the person's own numbers (plan 4.2) ---------------------------------- */

/** What the headline and the Log line read off the spine: how many recordings, and the first one's date. */
export interface SpineFacts {
  n: number;
  first: Date | null;
}

/** The spine's count and its earliest row. */
export function spineFacts(rows: readonly Pick<RepSpine, "created_at">[]): SpineFacts {
  let first = Infinity;
  for (const r of rows) {
    const t = Date.parse(r.created_at);
    if (Number.isFinite(t) && t < first) first = t;
  }
  return { n: rows.length, first: Number.isFinite(first) ? new Date(first) : null };
}

/**
 * The headline. An opener's own headline wins (the Log's, You's, a
 * game's taste); then the person's count since their first recording;
 * then the default. Never a 0, and never a full stop: it is a title.
 */
export function headlineFor(p: { opener?: string | null; spine: SpineFacts | null; today: Date }): string {
  if (p.opener) return p.opener;
  const s = p.spine;
  if (!s || s.n < 1 || !s.first) return SHEET_V2_COPY.defaultHeadline;
  const first = shortDate(s.first, p.today);
  return s.n === 1 ? `Your first recording, ${first}` : `${s.n} recordings since ${first}`;
}

/** Older than the free Log's window, the Log's own cut (app/history: `FREE_DAYS` times 24 hours back from now). */
const outsideFreeLog = (first: Date, now: Date) => first.getTime() < now.getTime() - FREE_DAYS * 86_400_000;

/** The Log line: what the free Log shows, and what Premium shows, in their own figures where they have them. */
export function logLine(spine: SpineFacts | null, now: Date): string {
  const head = `Your Log on free shows the last ${FREE_DAYS} days.`;
  if (spine && spine.n > 0 && spine.first && outsideFreeLog(spine.first, now)) {
    return `${head} Premium shows all ${spine.n}, back to ${shortDate(spine.first, now)}.`;
  }
  return `${head} Premium shows every day, from your first recording on.`;
}

/** The spine as this visit already holds it, or null when no screen has read it yet. */
export function heldSpineFacts(): SpineFacts | null {
  const rows = heldSpine();
  return rows ? spineFacts(rows) : null;
}

/** The spine's facts, read; null when the read failed (then the opener's headline or the default). */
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
