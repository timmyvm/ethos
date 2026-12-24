import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ClosedSheet } from "@/components/Paywall";
import { AppPages, type AppFacts } from "@/components/premium/AppPages";
import { PlanPages, type PlanFacts } from "@/components/premium/PlanPages";
import { WebPages, type WebFacts } from "@/components/premium/WebPages";
import type { AppleRow, BillingRow, ProfileRow } from "../client-data";
import type { StoreProduct } from "../native-store";
import { webGives } from "../paywall-gives";
import { MONEY_COPY, MONEY_LINES, buyFailedLine } from "../paywall-v2-copy";
import { planView } from "../plan-view";
import { PREMIUM_MONTHLY, PREMIUM_WEEKLY, PREMIUM_YEARLY } from "../premium-plans";

/**
 * Every state a sheet about money can be in, drawn without a browser: the halves that
 * only say things (WebPages, AppPages, PlanPages) handed the facts of each. What they
 * say is held by lib/premium-words.test.ts, and how they say it by
 * lib/premium-sheet.test.ts.
 */
const VOID = new Set(["input", "br", "img"]);
const plain = (s: string) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/ |&nbsp;/g, " ");
/** A word in bold, a link inside a sentence and a price at the end of a row are part of what is round them; everything else is a line of its own. */
const inline = (tag: string, attrs: string) => ["b", "span", "small", "i"].includes(tag) ? !/role="(slider|img)"/.test(attrs) : tag === "a" && /class="[^"]*\bunderline\b/.test(attrs);
export function read(el: ReactElement, seen = false): string[] {
  const out: string[] = [];
  const open: { hidden: boolean; line: boolean }[] = [];
  let run = "";
  const end = () => {
    const words = run.replace(/\s+/g, " ").trim();
    if (words) out.push(words);
    run = "";
  };
  const heard = () => seen || !open.some((o) => o.hidden);
  for (const [, shut, tag, attrs, words] of renderToStaticMarkup(el).matchAll(/<(\/?)([a-zA-Z0-9]+)((?:"[^"]*"|[^">])*)>|([^<]+)/g)) {
    if (words !== undefined) {
      if (heard()) run += plain(words);
      continue;
    }
    if (shut) {
      if (open.pop()?.line) end();
      continue;
    }
    const line = !inline(tag, attrs);
    if (line) end();
    if (heard() && (tag === "small" || /class="aside"/.test(attrs))) run += " | ";
    const named = /role="(slider|img)"/.exec(attrs);
    if (named && heard()) out.push(`(${named[1]}) ${plain(/aria-label="([^"]*)"/.exec(attrs)?.[1] ?? "")}${plain(/aria-valuetext="([^"]*)"/.exec(attrs)?.[1] ?? "").replace(/^(?=.)/, ": ")}`);
    if (!VOID.has(tag) && !attrs.endsWith("/")) open.push({ hidden: /aria-hidden="true"/.test(attrs), line });
  }
  end();
  return out;
}

const none = () => {};
export const TODAY = new Date(2026, 11, 23, 9, 30);

/* ---- the web ---- */
export const web = (f: Partial<WebFacts> = {}) =>
  createElement(WebPages, { today: TODAY, checkout: true, gives: webGives(true), month: 1, phase: "ready", opening: false, error: null, held: null, code: "", redeeming: false, codeError: null, unlocked: false, here: "/you?paywall=1", onClose: none, onLeave: none, onDone: none, onMonth: none, onCode: none, openCode: none, start: none, openCard: none, redeem: none, field: { current: null }, ...f });

/* ---- the App Store ---- */
const FREE_WEEKS = { price: 0, priceString: "A$0.00", paymentMode: 0, periods: 1, period: { unit: "week", count: 2 } } as unknown as NonNullable<StoreProduct["intro"]>;
const product = (id: string, price: number, trial: boolean): StoreProduct => ({ id, title: "Ethos Premium", displayPrice: `A$${price.toFixed(2)}`, price, currencyCode: "AUD", period: null, intro: trial ? FREE_WEEKS : null, introEligibility: trial ? 2 : 0 });
export const plans = (trial: boolean) => [product(PREMIUM_YEARLY, 79.99, trial), product(PREMIUM_MONTHLY, 12.99, trial), product(PREMIUM_WEEKLY, 4.99, trial)];
export const app = (f: Partial<AppFacts> = {}) =>
  createElement(AppPages, { now: TODAY, store: "ready", plans: plans(true), picked: PREMIUM_YEARLY, storeLine: null, asked: 0, otherAccount: null, needsAccount: false, unlocked: null, reach: "granted", spine: null, busyDays: 0, way: undefined, copyOn: true, here: "/you?paywall=1", onClose: none, onLeave: none, onDone: none, onPick: none, subscribe: none, restore: none, checkAgain: none, ...f });

/* ---- your plan ---- */
export const row = (r: Partial<BillingRow> = {}): BillingRow => ({ status: "active", ladder_month: 3, price_cents: 1099, next_price_cents: 999, current_period_end: new Date(2027, 0, 23).toISOString(), cancel_at_period_end: false, ...r }) as BillingRow;
const paid = { premium: true } as ProfileRow;
export const apple = (r: Partial<AppleRow> = {}) =>
  planView(paid, null, TODAY, { original_transaction_id: "2", product_id: PREMIUM_YEARLY, environment: "Production", status: 1, expires_at: new Date(2027, 0, 14).toISOString(), grace_until: null, auto_renew: true, billing_retry: false, revoked_at: null, updated_at: TODAY.toISOString(), ...r } as AppleRow);
export const plan = (r: Partial<BillingRow>, f: Partial<PlanFacts> = {}) =>
  createElement(PlanPages, { view: planView(null, row(r), TODAY), today: TODAY, native: false, asking: false, busy: null, error: null, came: null, onClose: none, onLeave: none, ask: none, cancel: none, resume: none, portal: none, manageApple: none, ...f });

export const html = (el: ReactElement) => renderToStaticMarkup(el);

/** Every state of the web's sheet, by name. */
export const WEB: Record<string, ReactElement> = {
  rest: web(),
  shut: web({ checkout: false }),
  asked: web({ headline: "Your first recording is still here" }),
  tasted: web({ headline: "Speed rush, level 1. 3 of 5 on your first try.", taste: "Play it any day with Premium." }),
  busy: web({ phase: "busy" }),
  error: web({ phase: "error", error: "Checkout didn't open. Try again." }),
  opening: web({ phase: "busy", opening: true }),
  unpaid: web({ held: planView(null, row({ status: "unpaid" }), TODAY) }),
  pending: web({ held: planView(null, row({ status: "incomplete", ladder_month: 0 }), TODAY) }),
  code: web({ phase: "code" }),
  codeWrong: web({ phase: "code", checkout: false, code: "friday", codeError: "That code doesn’t match. Check it and try again." }),
  codeBusy: web({ phase: "code", code: "friday", redeeming: true }),
  account: web({ phase: "needsAccount" }),
  in: web({ unlocked: true }),
};

const TRIAL = { kind: "trial" as const, end: new Date(2027, 0, 6, 9, 30), cancelBy: new Date(2027, 0, 5), environment: "Production" as const };
/** Every state of the iPhone app's. */
export const APP: Record<string, ReactElement> = {
  /* a build that sells nothing */
  closed: createElement(ClosedSheet, { reason: "Premium", onClose: none }),
  trial: app(),
  monthly: app({ picked: PREMIUM_MONTHLY }),
  noTrial: app({ plans: plans(false) }),
  trialOff: app({ copyOn: false }),
  loading: app({ store: "loading", plans: [] }),
  noProduct: app({ store: "noProduct", plans: [] }),
  busy: app({ store: "busy" }),
  restoring: app({ store: "restoring" }),
  failed: app({ storeLine: MONEY_LINES.failed }),
  offline: app({ storeLine: buyFailedLine("", false) }),
  none: app({ storeLine: MONEY_LINES.none }),
  restoreFailed: app({ storeLine: MONEY_LINES.restoreFailed }),
  testOnly: app({ storeLine: MONEY_LINES.testOnly }),
  pending: app({ storeLine: { ...MONEY_LINES.pending, kind: "pending" } }),
  kept: app({ storeLine: { text: MONEY_COPY.kept, alert: false, help: "x", kind: "kept" } }),
  checking: app({ store: "checking", storeLine: { text: MONEY_COPY.kept, alert: false, help: "x", kind: "kept" } }),
  refused: app({ storeLine: { text: MONEY_COPY.refused, alert: true, help: "x", kind: "refused" } }),
  other: app({ store: "other", otherAccount: "t•••@gmail.com" }),
  account: app({ needsAccount: true }),
  have: app({ store: "have", way: { source: "apple", cancel: "apple" } }),
  haveHeld: app({ store: "have" }),
  haveCode: app({ store: "have", way: { source: null, cancel: null } }),
  in: app({ unlocked: { kind: "plain" } }),
  inTrial: app({ unlocked: { ...TRIAL, booking: "booked" } }),
  inTrialAsking: app({ reach: "prompt", unlocked: { ...TRIAL, booking: "busy" } }),
  inTrialDenied: app({ reach: "denied", unlocked: { ...TRIAL, booking: "denied" } }),
  inTrialAbsent: app({ reach: "absent", unlocked: TRIAL }),
  inTrialNoDate: app({ unlocked: { ...TRIAL, end: null, cancelBy: null } }),
};

/** Every state of your plan. */
export const PLAN: Record<string, ReactElement> = {
  running: plan({}),
  lowest: plan({ ladder_month: 9, price_cents: 699, next_price_cents: 699 }),
  ending: plan({ cancel_at_period_end: true, next_price_cents: null }),
  declined: plan({ status: "past_due" }),
  declinedEnding: plan({ status: "past_due", cancel_at_period_end: true, next_price_cents: null }),
  unpaid: plan({ status: "unpaid" }),
  unpaidEnding: plan({ status: "unpaid", cancel_at_period_end: true, next_price_cents: null }),
  pending: plan({ status: "incomplete", ladder_month: 0 }),
  over: plan({ status: "canceled" }),
  asking: plan({}, { asking: true }),
  cancelling: plan({}, { asking: true, busy: "cancel" }),
  askingFailed: plan({ status: "past_due" }, { asking: true, error: "Stripe didn't answer. Try again." }),
  cancelled: plan({}, { came: "Cancelled. Premium runs to 23 Jan." }),
  kept: plan({}, { came: "You’re staying. Month 4 is A$9.99 from 23 Jan." }),
  keeping: plan({ cancel_at_period_end: true, next_price_cents: null }, { busy: "resume" }),
  toStripe: plan({}, { busy: "row" }),
  app: plan({}, { native: true }),
  appAsking: plan({}, { native: true, asking: true }),
  appEnding: plan({ cancel_at_period_end: true, next_price_cents: null }, { native: true }),
  apple: plan({}, { view: apple() }),
  appleTrial: plan({}, { view: apple({ in_trial: true } as Partial<AppleRow>), native: true }),
  appleEnding: plan({}, { view: apple({ auto_renew: false }), native: true }),
  appleGrace: plan({}, { view: apple({ status: 4, billing_retry: true, grace_until: new Date(2027, 0, 8).toISOString(), expires_at: new Date(2026, 11, 20).toISOString() }), native: true }),
  appleRetry: plan({}, { view: apple({ status: 3, billing_retry: true, expires_at: new Date(2026, 11, 20).toISOString() }), native: true }),
};
