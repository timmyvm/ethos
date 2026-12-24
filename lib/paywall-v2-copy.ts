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
 * It is the ledger's voice (COPY-RULES.md) but for one line of Demos's, when a trial
 * begins. Each state says one "no" at most: "No payment due now" over a trial's key,
 * and the closing line wherever that is not. No outcome is promised, and a date is a
 * date, never a countdown.
 */
import {
  CODE_CANCEL_ANSWER,
  DECLINED_ENDING_CANCEL_ANSWER,
  ENDING_CANCEL_ANSWER,
  NATIVE_CANCEL_ANSWER,
  NATIVE_CANCEL_ANSWER_TRIAL,
  SETTLING_CANCEL_ANSWER,
  TRIAL_CANCEL_SENTENCE,
  WEB_CANCEL_ANSWER,
  trialCancelSentence,
} from "@/content/settings-help";
import { FREE_DAYS } from "./allowance-copy";
import { fetchApplePlan, fetchBilling, fetchProfile, fetchRepSpine, heldSpine, type ProfileRow, type RepSpine } from "./client-data";
import { PROFILE_KEY, forgetFlight } from "./held";
import { READ_TIMEOUT_MS, withTimeout } from "./load";
import { DAILY_GRANT } from "./metering";
import { own } from "./own-rows";
import { FREE_A_DAY, type SpineFacts } from "./paywall-gives";
import { DECLINED_CANCEL, PENDING_LINE, planView, settledPlan, type PlanView, type SettledPlan } from "./plan-view";
import { currentSession, supabaseBrowser } from "./supabase-browser";
import type { StoreProduct, TrialFacts } from "./native-store";
import { PERIOD_WORDS, planPeriodOf, periodOfIso, type PlanPeriod } from "./premium-plans";
import { cancelBy, shownEnd, trialSpan, type PeriodLike, type TrialLength } from "./trial";

/** The cancel path, always whole (content/settings-help.ts). */
export const CANCEL_PATH = "Settings, Plan, Manage plan, then Manage subscription";

/** Said where the phone has said no to Ethos's notifications. */
const NOTIFICATIONS_OFF = "Notifications are off for Ethos on this phone.";

export const SHEET_V2_COPY = {
  /**
   * The headline where the opener brings none: what Premium does, in five
   * words, true for an account with no recordings and one with hundreds
   * (it was their count, "22 recordings since 22 Nov", a stat that sold
   * nothing and said nothing to a new account). Every recording gets its
   * Ethos score; free scores 3 a day (lib/allowance-copy.ts). No trial
   * word: the billed price outranks every trial word on the sheet (3.1.2).
   */
  headline: "Every recording scored, every day",
  /** Under the sheet's own headline, what free keeps beside it, so a new account can tell what it lacks. */
  allowance: FREE_A_DAY,
  /** Over the trial's tap: a trial charges nothing at the purchase, so nothing is due now (Apple bills at its end). */
  noPaymentNow: "No payment due now",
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
  /** Demos, once, under a trial's "You're in": speech, so it keeps its stop. */
  listening: "I’ll be listening.",
  notificationsOff: NOTIFICATIONS_OFF,
  deniedLine: `${NOTIFICATIONS_OFF} To cancel: ${CANCEL_PATH}.`,
  absentLine: `To cancel: ${CANCEL_PATH}.`,
  remove: "Remove",
  /** The trial's timeline (Timothy, 17 Dec): its head, for a screen reader and the eye. */
  timelineLabel: "How your free trial works",
  today: "Today",
  /** Day 0: everything Premium has, from the purchase. One line a step beside its day (18 Dec). */
  opens: "Full access",
  /** The cancel-by day where the phone rings the reminder Ethos books after the purchase (lib/native-reminders.ts, id 4390). */
  remindStep: "We remind you",
  /**
   * The same where iOS hasn't been asked yet: it is asked on "You're in",
   * and only a yes books it, so the reminder is one Ethos can send, not
   * one it will. "What if I forget to cancel?" says the rest.
   */
  remindAskStep: "We can remind you",
  /** Where iOS said no: nothing will ring, so the day is the date to keep. Never "the last day": Apple's limit is 24 hours before the end. */
  deniedStep: "Notifications are off. Cancel by then and it stays free",
  /** Where the phone can't ring one (a build without the plugin). */
  cancelStep: "Cancel by then and it stays free",
  /** The picker's head and its radio group's name: the subscription's title (3.1.2). */
  plans: "Ethos Premium",
  /** On the trial's "You're in" while the reminder is being booked (and iOS asked, where it never was). */
  setting: "Setting your reminder…",
} as const;

/* ---- the money states (the premium-states plan, P4; S5) ------------------- */

/**
 * What the sheet says when money goes wrong. Each says what happened and
 * what is safe in one sentence, never anything the phone cannot know
 * (whether money moved, a charge, a refund): Apple's purchase sheet
 * answered, the server did or didn't, StoreKit did or didn't. No joke, no
 * figure, at most one negation a line.
 *
 * The kept state is its own (the B04 finding): Apple took the purchase
 * and the server has not confirmed it, so the sheet stops selling (a
 * second purchase is never invited), says so, and offers the one thing
 * that can work now, Check again.
 */
export const MONEY_COPY = {
  /** The kept state's title: the one fact the phone holds. */
  keptHead: "Your purchase went through with Apple",
  /** Under it: what is still out, and what Ethos does about it by itself (lib/native-store.ts startStore). */
  kept: "Ethos is still confirming it. Premium turns on here once it’s confirmed, and Ethos checks again each time it opens.",
  /** The kept state's one tap: the held transaction sent to the server again (restorePlan). */
  checkAgain: "Check again",
  /** The kept state's way out: nothing is lost by leaving, so it is a plain Close. */
  close: "Close",
  /** Ask to Buy, or a bank's check: Apple's to approve. */
  pendingHead: "Waiting for approval on your Apple Account",
  pending: "Premium turns on here once it’s approved.",
  /** The support door's words everywhere (Help's own label). */
  emailUs: "Email us",
  /** Ask to Buy's tap: the sheet closes; a second purchase is never invited. */
  done: "Done",
  /**
   * Apple completed the purchase and Ethos's server refused it (400,
   * 422; lib/native-store.ts `refused`): the kept panel's recipe, headed
   * with what the phone knows, and the one thing that can help now, a
   * person. No Subscribe, so a second purchase is never invited.
   */
  refusedHead: "Apple took the purchase and Ethos couldn’t confirm it",
  refused: "Email us with the time you bought it.",
} as const;

/** The refused state's Email us (content/settings-help.ts problemMailto). */
export const MONEY_REFUSED_HELP = "Premium purchase refused";

/** What a line in the sheet's one status slot (S5) says, and whether it offers a person to email (problemMailto's `where`). */
export interface MoneyLine {
  text: string;
  /** A failure is an alert; anything else a status. */
  alert: boolean;
  /** problemMailto's `where` for the line's Email us, or null where nothing on Ethos's side can help. */
  help: string | null;
}

/** The kept state's Email us (content/settings-help.ts problemMailto). */
export const MONEY_KEPT_HELP = "Premium purchase not confirmed";

export const MONEY_LINES = {
  /**
   * StoreKit's network error, or a phone that says it is offline: the
   * App Store never took it. Not a payment problem, so never the payment
   * method; the phone's own, so no one to email.
   */
  offline: {
    text: "You’re offline, so the App Store didn’t take the purchase. Try again once you’re back.",
    alert: true,
    help: null,
  },
  /** StoreKit refused the purchase (not a cancel, which says nothing, nor the network). Advice, never a cause the phone can't know. */
  failed: {
    text: "The App Store didn’t complete the purchase. Check the payment method in your Apple Account, then try again.",
    alert: true,
    help: "Premium purchase failed",
  },
  /** Ask to Buy, or a bank's check: Apple's to approve. The tap becomes Done. */
  pending: {
    text: `${MONEY_COPY.pendingHead}. ${MONEY_COPY.pending}`,
    alert: false,
    help: null,
  },
  /** Restore found no running plan: the one way it can be another Apple Account's, said before the person asks. */
  none: {
    text: "No App Store plan is running on this Apple Account. If another Apple Account paid, sign in to it in the Settings app, then tap Restore again.",
    alert: false,
    help: "Premium restore found nothing",
  },
  restoreFailed: {
    text: "Restore didn’t finish. Try again, or email us.",
    alert: true,
    help: "Premium restore failed",
  },
  /** StoreKit gave no product: Try again reads it again. */
  noProduct: {
    text: "Premium didn’t load from the App Store. Try again, or email us.",
    alert: true,
    help: "Premium didn’t load",
  },
  /** A sandbox purchase on an account the server gives no test Premium (lib/apple-sandbox.ts). */
  testOnly: {
    text: "Test purchases unlock Premium on test accounts only.",
    alert: false,
    help: null,
  },
} as const satisfies Record<string, MoneyLine>;

/**
 * The line for a purchase StoreKit did not complete, by its cause: the
 * network (StoreKit's network error, or `navigator.onLine` false), which
 * is the phone's, or anything else, the payment-method advice.
 */
export function buyFailedLine(message: string | null | undefined, online: boolean): MoneyLine {
  const net = /network|internet|offline|connection|connect\b|not connected/i.test(message ?? "");
  return !online || net ? MONEY_LINES.offline : MONEY_LINES.failed;
}

/**
 * A line that says "or email us." carries its door in those words: the
 * phrase is the link, never a second "Email us" after it. Null for a
 * line without it (its Email us follows the line).
 */
export function emailUsParts(text: string): { before: string; link: string; after: string } | null {
  const at = text.lastIndexOf("email us");
  if (at < 0 || !text.endsWith("email us.")) return null;
  return { before: text.slice(0, at), link: "email us", after: "." };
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
 * "How do I cancel?" as the sheet asks it: the Help answer, in its trial
 * words when the sheet offered a trial. That is only while a purchase is
 * still out (Ask to Buy, or kept unconfirmed), which may turn out to be a
 * free trial, so "the month you paid for" may be false (#775).
 */
export function cancelAnswer(trialOffered: boolean): string {
  return trialOffered ? NATIVE_CANCEL_ANSWER_TRIAL : NATIVE_CANCEL_ANSWER;
}

/**
 * What the sheet is saying (components/premium/AppSheet.tsx). `pending`, `kept`
 * and `refused` are a purchase that is out: waiting on somebody's approval, taken
 * by Apple and not yet confirmed by our server, taken by Apple and turned down by
 * it. None of them can sell a second one.
 */
export type SheetKind = "sell" | "account" | "other" | "have" | "pending" | "kept" | "refused" | "inPaid" | "inTrial";

/**
 * The trial's dates as the sheet says them (the days, "Is it worth it?" and "What if
 * I forget to cancel?"): only while it can still start one, on the sheet that sells
 * or the account it asks for on the way. A purchase that is out may have been a
 * trial or not, and started when Apple says (#775); one already made, or somebody
 * else's, cannot start one at all (#784).
 */
export function sheetDates(p: { kind: SheetKind; cancelBy: string | null; endShort: string | null }): { cancelBy: string; endShort: string } | null {
  if (!p.cancelBy || !p.endShort) return null;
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
type CancelWay = "apple" | "web" | "declined";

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
type PremiumSource = "apple" | "web";

export function premiumSourceOf(view: PlanView): PremiumSource | null {
  if (view.kind === "apple") return "apple";
  return view.kind === "active" || view.kind === "floor" || view.kind === "ending" || view.kind === "pastDue" || view.kind === "unpaid"
    ? "web"
    : null;
}

/** Where Premium already on came from, for the sheet's two answers about it. */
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
 * Where Premium came from, for the sheet that says it is on: the billing row and the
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
const DECLINED_CANCEL_ANSWER = `${WEB_CANCEL_ANSWER.slice(0, WEB_CANCEL_ANSWER.indexOf(".") + 1)} ${DECLINED_CANCEL}`;

/**
 * "How do I cancel?" by what the sheet is saying: in the trial's words where a
 * trial is offered (`cancelAnswer`). With Premium already on, by where it came from
 * (`way`, #792), in Help's own words for that source: an App Store plan
 * in Help's answer (true of a trial and of a
 * paid month, #784), a plan bought on the web in Help's web answer, one
 * whose renewal was declined in the same path with what its cancel does
 * (`DECLINED_CANCEL`, the confirm's words), and null, the question left
 * out, where there is nothing to cancel or nothing known.
 */
export function sheetCancelAnswer(kind: SheetKind, trialShelf: boolean, way?: CancelWay | null): string | null {
  if (kind !== "have") return cancelAnswer(trialShelf);
  if (way === "apple") return NATIVE_CANCEL_ANSWER_TRIAL;
  if (way === "web") return WEB_CANCEL_ANSWER;
  if (way === "declined") return DECLINED_CANCEL_ANSWER;
  return null;
}

/**
 * Help's "How do I cancel Premium?" (#800, content/settings-help.ts
 * `faqFor`): the sheet's answer for the same account, in the app and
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
  // An App Store plan whose period its row names says its own: "A paid year runs to its end."
  if (way === "apple" && view.kind === "apple" && view.apple?.period) {
    return NATIVE_CANCEL_ANSWER_TRIAL.replace(TRIAL_CANCEL_SENTENCE, trialCancelSentence(PERIOD_WORDS[view.apple.period].noun));
  }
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
 * "Can I get a refund?" by what the sheet is saying: Apple's answer wherever it
 * sells or has just sold, since that purchase is Apple's. With Premium
 * already on, by who took the payment (`source`): Apple's for an App
 * Store plan, the web Terms' rule for a plan bought on the web, and null,
 * the question left out, for a code or a source unknown.
 */
export function sheetRefundAnswer(kind: SheetKind, source?: PremiumSource | null): string | null {
  if (kind !== "have" || source === "apple") return SHEET_V2_COPY.refundAnswer;
  return source === "web" ? SHEET_V2_COPY.refundWebAnswer : null;
}

/* ---- the trial in words -------------------------------------------------- */

/** `{trial}`: the intro period in words, whole weeks as weeks: "2 weeks", "3 days", "1 month". */
export function trialWords(length: TrialLength): string {
  return trialSpan(length).noun;
}

/** The tap while a trial is offered (Timothy, 17 Dec): "Start 2-week free trial", the length StoreKit's. */
export function trialTap(length: TrialLength): string {
  return `Start ${trialSpan(length).adjective} free trial`;
}

/**
 * The terms under the tap (App Review 3.1.2): with a trial, its length and
 * what it renews into; the selected plan's price and period, StoreKit's;
 * that it renews by itself; and where it is cancelled. Who bills it is
 * Apple's own purchase sheet's to say, and Terms'.
 */
export function planTerms(p: { trial: string | null; price: string; period: PlanPeriod }): string {
  const per = PERIOD_WORDS[p.period].per;
  const head = p.trial ? `${p.trial} free, then ${p.price} ${per}` : `${p.price} ${per}`;
  return `${head}. Renews automatically until you cancel in Settings, Plan.`;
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

/**
 * "What if I forget to cancel?", by what the phone can do. The reminder is
 * booked by itself once the purchase is verified (Timothy, 17 Dec), so it
 * is said as a fact where iOS allows it, and as a question iOS asks where
 * it never has. `hour` is the shared hour formatter's 9:00 ("9 am").
 */
export function forgetAnswer(cancelBy: string, reach: ReminderReach, hour: string): string {
  if (reach === "denied") {
    return `Notifications are off for Ethos on this phone, so keep the date: cancel by ${cancelBy} in ${CANCEL_PATH}.`;
  }
  if (reach === "absent") return `Keep the date: cancel by ${cancelBy} in ${CANCEL_PATH}.`;
  if (reach === "prompt") {
    return `Once you start, Ethos asks to send you notifications, then reminds you at ${hour} on ${cancelBy}. To cancel: ${CANCEL_PATH}.`;
  }
  return `Ethos reminds you at ${hour} on ${cancelBy}. To cancel: ${CANCEL_PATH}.`;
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
  return `Free keeps ${DAILY_GRANT} scored recordings a day. Its Log shows day 1 and the last ${FREE_DAYS} days. The list above is what Premium adds.`;
}

/** One step of the trial's timeline. */
export interface TimelineStep {
  key: "start" | "cancel" | "charge";
  when: string;
  what: string;
}

/**
 * The trial's timeline (Timothy, 17 Dec: "Today get full access; Day 12 we
 * remind you; Day 14 we charge you"), one short line a step beside its
 * day so the three steps stand in three lines (18 Dec); the last says
 * "You pay", since Apple, not Ethos, takes the payment. Every figure is true: the days are
 * counted from today on this phone's calendar to the cancel-by date and
 * the end (lib/trial.ts `trialDay`: 12 and 14 for a free 14 days, 11 when
 * bought in the hour after midnight), the dates are lib/trial.ts's, the
 * price is the selected plan's from StoreKit, and the reminder is named
 * only where the phone can ring one.
 */
export function timelineSteps(p: {
  cancelDay: number;
  cancelBy: string;
  endDay: number;
  endShort: string;
  price: string;
  reach: ReminderReach;
}): TimelineStep[] {
  const middle =
    p.reach === "granted"
      ? SHEET_V2_COPY.remindStep
      : p.reach === "prompt"
        ? SHEET_V2_COPY.remindAskStep
        : p.reach === "denied"
          ? SHEET_V2_COPY.deniedStep
          : SHEET_V2_COPY.cancelStep;
  return [
    { key: "start", when: SHEET_V2_COPY.today, what: SHEET_V2_COPY.opens },
    { key: "cancel", when: `Day ${p.cancelDay}, ${p.cancelBy}`, what: middle },
    { key: "charge", when: `Day ${p.endDay}, ${p.endShort}`, what: `You pay ${p.price}` },
  ];
}

/* ---- which "You're in" ---------------------------------------------------- */

/** "You're in", plain, or the trial's with its dates (null where they can't be known). */
export type YoureIn =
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
export function youreInFor(out: { trial?: TrialFacts }, introPeriod: PeriodLike | null, now: Date, timeZone?: string): YoureIn {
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
