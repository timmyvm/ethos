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
 * at the trial's "You're in". Each state says one negation: "No payment
 * due now" over the trial's tap, and the mantra (`PAYWALL_COPY.closing`)
 * wherever that line is not shown; nothing here adds another. No outcome
 * promise, no urgency: the cancel-by date is a fact, never a countdown.
 *
 * The first screen (18 Dec, Timothy's 4/10 against Charles Liu's four
 * tests: the price and the tap without a scroll, what you unlock, when
 * you are charged, not too much text): a five-word headline that says
 * what Premium does over the free plan's allowance, three short lines
 * of what it adds, the games by name, one short line a step on the
 * timeline, and the reassurance over the tap.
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
import { DECLINED_CANCEL, PENDING_LINE, planView, settledPlan, shortDate, type PlanView, type SettledPlan } from "./plan-view";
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
  /**
   * Under the sheet's own headline, what free keeps beside it (the review
   * of 18 Dec: the headline had lost v1's "(free: 3 a day)", so a new
   * account couldn't tell what it lacked). `DAILY_GRANT`, never typed
   * (lib/allowance-copy.ts); the headline names the unit.
   */
  allowance: `Free plan: ${DAILY_GRANT} a day`,
  /** What Premium adds, three lines (`benefitLines`): the Log where no figure of theirs says it better. */
  wholeLog: "Your whole Log, from day one",
  /**
   * The games by name, v1's row and the listing's words (#762): Speed rush
   * and Interview are the Premium games (lib/games.ts `premium`; free plays
   * one round of the day's one, `gameOfTheDay`), and Hostile Q&A is free
   * for 3 rounds a day (lib/hostile.ts `HOSTILE_FREE_ROUNDS`), so Premium
   * is more of it, never unlimited (`hostilePremium` caps a day at 30).
   */
  games: "Speed rush, Interview, more Hostile Q&A",
  /** The boss as Premium plays it (app/boss/page.tsx): any topic from the whole library, run any time; free runs the week's once. */
  boss: "Any Weekly boss topic, any time",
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
  /** Demos, once, at the trial's "You're in": speech, so it keeps its stop. */
  demos: "You're in. I'll be listening.",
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
 * What the sheet says when money goes wrong, in its own words: v1's
 * `STORE_COPY` (lib/plan-view.ts) is read by v1 and the rollback golden
 * holds it byte for byte, so v2's lines live here. Each says what
 * happened and what is safe in one sentence, never anything the phone
 * cannot know (whether money moved, a charge, a refund): Apple's purchase
 * sheet answered, the server did or didn't, StoreKit did or didn't. The
 * ledger's register: no joke, no figure, at most one negation a line.
 *
 * The kept state is its own (the B04 finding): Apple took the purchase
 * and the server has not confirmed it, so the shelf stops selling (a
 * second purchase is never invited), says so, and offers the one thing
 * that can work now, Check again.
 */
export const MONEY_COPY = {
  /** The kept state's head, at detail size in cream: the one fact the phone holds. */
  keptHead: "Your purchase went through with Apple",
  /** Under it: what is still out, and what Ethos does about it by itself (lib/native-store.ts startStore). */
  kept: "Ethos is still confirming it. Premium turns on here once it's confirmed, and Ethos checks again each time it opens.",
  /** The kept state's one tap: the held transaction sent to the server again (restorePlan). */
  checkAgain: "Check again",
  checking: "Checking…",
  /** The kept state's way out: nothing is lost by leaving, so it is a plain Close. */
  close: "Close",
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
  refusedHead: "Apple took the purchase and Ethos couldn't confirm it",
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
    text: "You're offline, so the App Store didn't take the purchase. Try again once you're back.",
    alert: true,
    help: null,
  },
  /** StoreKit refused the purchase (not a cancel, which says nothing, nor the network). Advice, never a cause the phone can't know. */
  failed: {
    text: "The App Store didn't complete the purchase. Check the payment method in your Apple Account, then try again.",
    alert: true,
    help: "Premium purchase failed",
  },
  /** Ask to Buy, or a bank's check: Apple's to approve. The tap becomes Done. */
  pending: {
    text: "Waiting for approval on your Apple Account. Premium turns on here once it's approved.",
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
    text: "Restore didn't finish. Try again, or email us.",
    alert: true,
    help: "Premium restore failed",
  },
  /** StoreKit gave no product: Try again reads it again. */
  noProduct: {
    text: "Premium didn't load from the App Store. Try again, or email us.",
    alert: true,
    help: "Premium didn't load",
  },
  /** A sandbox purchase on an account the server gives no test Premium (lib/apple-sandbox.ts). v1's words, which say it whole. */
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

/** A product's period: its id's, which never drifts; StoreKit's ISO period where the id is unknown; a month otherwise (v1's one plan). */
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

/**
 * What the sheet's shelf is showing (components/premium/AppSheetV2.tsx).
 * `kept`: Apple took the purchase and the server has not confirmed it
 * (the B04 finding), its own state, as `other` is, never the sell shelf.
 */
export type ShelfKind = "sell" | "other" | "account" | "have" | "inPaid" | "inTrial" | "kept" | "refused";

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
  return `Free keeps ${DAILY_GRANT} scored recordings a day and the last ${FREE_DAYS} days of your Log. The list above is what Premium adds.`;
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
 * The headline: an opener's own (the Log's, You's, a game's taste), else
 * the sheet's, the same for every account. Never a figure of theirs: the
 * count it said until 18 Dec went into the Log's benefit line, where it
 * says what Premium adds.
 */
export function headlineFor(p: { opener?: string | null }): string {
  return p.opener || SHEET_V2_COPY.headline;
}

/** Older than the free Log's window, the Log's own cut (app/history: `FREE_DAYS` times 24 hours back from now). */
const outsideFreeLog = (first: Date, now: Date) => first.getTime() < now.getTime() - FREE_DAYS * 86_400_000;

/** One of the three lines of what Premium adds, keyed for its glyph. */
export interface SheetBenefit {
  key: "log" | "games" | "boss";
  text: string;
}

/**
 * What Premium adds, in three short lines (18 Dec: it was v1's four rows
 * under a head, below the fold at 390x844, in words a new account can't
 * read). The Log's line says how many recordings the whole Log holds
 * where the free Log, the last `FREE_DAYS` days, already hides some of
 * them; otherwise, and for a read that failed, no figure of theirs.
 */
export function benefitLines(spine: SpineFacts | null, now: Date): SheetBenefit[] {
  const hides = !!spine && spine.n > 1 && !!spine.first && outsideFreeLog(spine.first, now);
  return [
    { key: "log", text: hides ? `Your whole Log, all ${spine.n} recordings` : SHEET_V2_COPY.wholeLog },
    { key: "games", text: SHEET_V2_COPY.games },
    { key: "boss", text: SHEET_V2_COPY.boss },
  ];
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
