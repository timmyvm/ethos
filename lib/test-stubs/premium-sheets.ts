import { createElement, type ComponentProps, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppPages, type AppFacts } from "@/components/premium/AppPages";
import { PlanSheet } from "@/components/premium/ManageSheet";
import type { PlanActs } from "@/components/premium/plan-acts";
import { WebPages, type WebFacts } from "@/components/premium/WebPages";
import type { AppleRow, BillingRow, ProfileRow } from "../client-data";
import type { StoreProduct } from "../native-store";
import { webGives } from "../paywall-gives";
import { MONEY_LINES, buyFailedLine, restoreSays } from "../paywall-v2-copy";
import { planView, type PlanView } from "../plan-view";
import { PREMIUM_MONTHLY, PREMIUM_WEEKLY, PREMIUM_YEARLY } from "../premium-plans";

/**
 * Every state a sheet about money can be in, drawn without a browser: the halves that
 * only say things (WebPages, AppPages, PlanSheet) handed the facts of each. What they
 * say is held by lib/premium-words.test.ts, and how they say it by
 * lib/premium-sheet.test.ts.
 */
const VOID = new Set(["input", "br", "img"]);
const plain = (s: string) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\u00a0|&nbsp;/g, " ");
/** A word in bold, a link inside a sentence and a price at the end of a row are part of what is round them; everything else is a line of its own. */
const inline = (tag: string, attrs: string) => ["b", "s", "span", "small", "i"].includes(tag) ? !/role="(slider|img)"/.test(attrs) : tag === "a" && /class="[^"]*\b(underline|text-link)\b/.test(attrs);
export function read(el: ReactElement, seen = false): string[] {
  const out: string[] = [];
  const open: { hidden: boolean; line: boolean }[] = [];
  let run = "";
  const end = () => {
    const words = run.replace(/\s+/g, " ").replace(/ \| ?$/, "").trim();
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
const HERE = "/you?paywall=1";

/* ---- the web ---- */
const CODE: WebFacts["code"] = { code: "", setCode: none, busy: false, wrong: null, redeem: none, field: { current: null }, leave: none };
export const web = (f: Partial<WebFacts> = {}) =>
  createElement(WebPages, { today: TODAY, gives: webGives(true), month: 1, phase: "ready", opening: false, error: null, held: null, taken: false, code: CODE, here: HERE, onClose: none, onLeave: none, onDone: none, onGo: none, onMonth: none, onCode: none, start: none, openCard: none, ...f });

/* ---- the App Store ---- */
const FREE_WEEKS = { price: 0, priceString: "A$0.00", paymentMode: 0, periods: 1, period: { unit: "week", count: 2 } } as unknown as NonNullable<StoreProduct["intro"]>;
const product = (id: string, price: number, trial: boolean): StoreProduct => ({ id, title: "Ethos Premium", displayPrice: `A$${price.toFixed(2)}`, price, currencyCode: "AUD", period: null, intro: trial ? FREE_WEEKS : null, introEligibility: trial ? 2 : 0 });
export const plans = (trial: boolean) => [product(PREMIUM_YEARLY, 79.99, trial), product(PREMIUM_MONTHLY, 12.99, trial), product(PREMIUM_WEEKLY, 4.99, trial)];
export const app = (f: Partial<AppFacts> = {}) =>
  createElement(AppPages, { now: TODAY, store: "ready", plans: plans(true), picked: PREMIUM_YEARLY, line: null, lostAgain: false, restored: null, out: null, otherAccount: null, needsAccount: false, unlocked: null, reach: "granted", spine: null, busyDays: 0, copyOn: true, here: HERE, onClose: none, onLeave: none, onDone: none, onGo: none, onPick: none, subscribe: none, restore: none, checkAgain: none, ...f });

/* ---- your plan ---- */
export const row = (r: Partial<BillingRow> = {}): BillingRow => ({ status: "active", ladder_month: 3, price_cents: 1099, next_price_cents: 999, current_period_end: new Date(2027, 0, 23).toISOString(), cancel_at_period_end: false, ...r }) as BillingRow;
const paid = { premium: true } as ProfileRow;
export const apple = (r: Partial<AppleRow> = {}) =>
  planView(paid, null, TODAY, { original_transaction_id: "2", product_id: PREMIUM_YEARLY, environment: "Production", status: 1, expires_at: new Date(2027, 0, 14).toISOString(), grace_until: null, auto_renew: true, billing_retry: false, revoked_at: null, updated_at: TODAY.toISOString(), ...r } as AppleRow);
export const ACTS: PlanActs = { busy: null, looks: { busy: false, no: 0, look: none }, wrong: null, cancel: async () => null, resume: none, portal: none, manageApple: none, leave: none };
type PlanFacts = Partial<Omit<ComponentProps<typeof PlanSheet>, "acts">> & { acts?: Partial<PlanActs> };
export const plan = (r: Partial<BillingRow> | PlanView, { acts, ...f }: PlanFacts = {}) =>
  createElement(PlanSheet, { view: "kind" in r ? r : planView(null, row(r), TODAY), today: TODAY, native: false, onClose: none, acts: { ...ACTS, ...acts }, ...f });

export const html = (el: ReactElement) => renderToStaticMarkup(el);

const PLAY = { label: "Play Interview", href: "/games/interview" };
/** Every state of the web's sheet, by name. */
export const WEB: Record<string, ReactElement> = {
  rest: web(),
  asked: web({ headline: "Your first recording is still here" }),
  tasted: web({ headline: "Interview, any day", taste: "With Premium, or play it free tomorrow." }),
  pressedSkills: web({ gives: webGives(false, "skills") }),
  busy: web({ phase: "busy" }),
  error: web({ phase: "error", error: "It didn’t open. Nothing was charged." }),
  opening: web({ phase: "busy", opening: true }),
  unpaid: web({ held: planView(null, row({ status: "unpaid" }), TODAY) }),
  unpaidFailed: web({ held: planView(null, row({ status: "unpaid" }), TODAY), phase: "error", error: "Stripe didn’t open. Try again in a minute." }),
  pending: web({ held: planView(null, row({ status: "incomplete", ladder_month: 0 }), TODAY) }),
  code: web({ phase: "code" }),
  codeTyped: web({ phase: "code", code: { ...CODE, code: "friday" } }),
  codeWrong: web({ phase: "code", code: { ...CODE, code: "friday", wrong: "That code doesn’t match. Check it and try again." } }),
  codeBusy: web({ phase: "code", code: { ...CODE, code: "friday", busy: true } }),
  account: web({ phase: "needsAccount" }),
  in: web({ taken: true }),
  inGoes: web({ taken: true, go: PLAY }),
};

const TRIAL = { kind: "trial" as const, end: new Date(2027, 0, 6, 9, 30), cancelBy: new Date(2027, 0, 4), environment: "Production" as const };
const OUT = { at: TODAY, looks: 0 };
/** Every state of the iPhone app's. */
export const APP: Record<string, ReactElement> = {
  trial: app(),
  monthly: app({ picked: PREMIUM_MONTHLY }),
  trialSilent: app({ reach: "denied" }),
  noTrial: app({ plans: plans(false) }),
  trialOff: app({ copyOn: false }),
  tasted: app({ plans: plans(false), headline: "Interview, any day", taste: "With Premium, or play it free tomorrow." }),
  loading: app({ store: "loading", plans: [] }),
  lost: app({ store: "noProduct", plans: [] }),
  lostAgain: app({ store: "noProduct", plans: [], lostAgain: true }),
  busy: app({ store: "busy" }),
  restoring: app({ store: "restoring" }),
  restoredNone: app({ restored: restoreSays({ status: "none" }) }),
  failed: app({ line: MONEY_LINES.failed }),
  failedAgain: app({ line: MONEY_LINES.failedAgain }),
  offline: app({ line: buyFailedLine("", false) }),
  testOnly: app({ line: MONEY_LINES.testOnly }),
  pending: app({ out: { kind: "pending", ...OUT } }),
  kept: app({ out: { kind: "kept", ...OUT } }),
  checking: app({ store: "checking", out: { kind: "kept", ...OUT } }),
  looked: app({ out: { kind: "kept", ...OUT, looks: 1 } }),
  refused: app({ out: { kind: "refused", ...OUT } }),
  other: app({ store: "other", otherAccount: "t•••@gmail.com" }),
  account: app({ needsAccount: true }),
  have: app({ store: "have" }),
  in: app({ unlocked: { kind: "plain" } }),
  inGoes: app({ unlocked: { kind: "plain" }, go: PLAY }),
  inTrial: app({ unlocked: { ...TRIAL, booking: "booked" } }),
  inTrialAsking: app({ reach: "prompt", unlocked: { ...TRIAL, booking: "busy" } }),
  inTrialDenied: app({ reach: "denied", unlocked: { ...TRIAL, booking: "denied" } }),
  inTrialAbsent: app({ reach: "absent", unlocked: TRIAL }),
  inTrialNoDate: app({ unlocked: { ...TRIAL, end: null, cancelBy: null } }),
};

const APPLE_DECLINED = { billing_retry: true, expires_at: new Date(2026, 11, 20).toISOString() };
/** Every state of your plan, on the sheet You opens. */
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
  asking: plan({}, { asks: true }),
  askingDeclined: plan({ status: "past_due" }, { asks: true }),
  keeping: plan({ cancel_at_period_end: true, next_price_cents: null }, { acts: { busy: "resume" } }),
  toStripe: plan({}, { acts: { busy: "row" } }),
  failed: plan({}, { acts: { wrong: "Stripe didn’t open. Try again in a minute." } }),
  app: plan({}, { native: true }),
  appAsking: plan({}, { native: true, asks: true }),
  appEnding: plan({ cancel_at_period_end: true, next_price_cents: null }, { native: true }),
  appDeclined: plan({ status: "past_due" }, { native: true }),
  apple: plan(apple()),
  appleTrial: plan(apple({ in_trial: true } as Partial<AppleRow>), { native: true }),
  appleEnding: plan(apple({ auto_renew: false }), { native: true }),
  appleGrace: plan(apple({ status: 4, grace_until: new Date(2027, 0, 8).toISOString(), ...APPLE_DECLINED }), { native: true }),
  appleRetry: plan(apple({ status: 3, ...APPLE_DECLINED }), { native: true }),
};
