import { describe, expect, it } from "vitest";
import { FREE_DAYS } from "./allowance-copy";
import { APPLE_STATUS, PREMIUM_BACKSTOP_MS, appleStatusAt } from "./apple-plan";
import type { AppleRow, BillingRow, ProfileRow } from "./client-data";
import { DAILY_GRANT } from "./metering";
import { FIRST_PRICE_CENTS, formatAud } from "./pricing";
import { gymWord } from "./register";
import {
  APPLE_EULA_URL,
  APPLE_SUBSCRIPTIONS_URL,
  APP_DECLINED,
  APP_PAYWALL_COPY,
  CANCEL_COPY,
  CANCEL_PATH,
  CODE_COPY,
  CODE_EXPLORE,
  CODE_LINE,
  DELETE_ANY_PLAN,
  IN_COPY,
  MANAGE_COPY,
  NEWS_COPY,
  OTHER_ACCOUNT,
  PAYWALL_COPY,
  PLAN_PAGE,
  STORE_COPY,
  addMonths,
  appDeletePlanLine,
  appleDeleteLine,
  billedByApple,
  calendarFromBilling,
  calendarFromToday,
  cancelAsk,
  daysBetween,
  deletePlanLine,
  dropDecision,
  dropWords,
  hasPlan,
  heldPlan,
  keepLine,
  ladderSentence,
  longDate,
  monthStart,
  parseSeen,
  paywallStep,
  pictureLabel,
  planPresses,
  planRow,
  planSays,
  planView,
  settledPlan,
  shortDate,
  stepLabels,
  stepOf,
  wholeDates,
  type PlanView,
} from "./plan-view";

/**
 * The plan view: the calendar, the state machine and every sentence, on
 * a fixed clock. Today is Sunday 25 October 2026 in local time; the
 * rows say what lib/billing.ts writes (price and next price from the
 * ladder, the period end as an ISO timestamp).
 */
const TODAY = new Date(2026, 9, 25, 9, 30);
const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);
const iso = (y: number, m: number, day: number, h = 14) => new Date(y, m - 1, day, h, 12).toISOString();

const FREE_PROFILE: ProfileRow = { display_name: "Timothy", premium: false, premium_until: null, equipped_pose: null };
const PAID_PROFILE: ProfileRow = { ...FREE_PROFILE, premium: true, premium_until: iso(2026, 11, 27) };

function row(over: Partial<BillingRow> = {}): BillingRow {
  return {
    status: "active",
    ladder_month: 3,
    price_cents: 1099,
    next_price_cents: 999,
    current_period_end: iso(2026, 11, 24),
    cancel_at_period_end: false,
    ...over,
  };
}

const ROWS = {
  active3: row(),
  floor: row({ ladder_month: 9, price_cents: 699, next_price_cents: 699 }),
  ending: row({ cancel_at_period_end: true, next_price_cents: null }),
  pastDue: row({ status: "past_due" }),
  unpaid: row({ status: "unpaid" }),
  incomplete: row({ status: "incomplete", ladder_month: 0, price_cents: null, next_price_cents: null }),
  ended: row({ status: "canceled", next_price_cents: null }),
} satisfies Record<string, BillingRow>;

const view = (billing: BillingRow | null | undefined, profile: ProfileRow | null | undefined = PAID_PROFILE) =>
  planView(profile, billing, TODAY);

describe("the calendar", () => {
  it("adds months the way Stripe bills: the anchor day, clamped, then back", () => {
    const jan31 = d(2027, 1, 31);
    expect(addMonths(jan31, 1)).toEqual(d(2027, 2, 28));
    expect(addMonths(jan31, 2)).toEqual(d(2027, 3, 31));
    expect(addMonths(jan31, 3)).toEqual(d(2027, 4, 30));
    // A leap year keeps the 29th.
    expect(addMonths(d(2028, 1, 31), 1)).toEqual(d(2028, 2, 29));
    // Across the year, and backwards.
    expect(addMonths(d(2026, 10, 24), 6)).toEqual(d(2027, 4, 24));
    expect(addMonths(d(2026, 3, 31), -1)).toEqual(d(2026, 2, 28));
  });

  it("starts a free account's month 1 today: 31 Jan, 28 Feb, 31 Mar", () => {
    const cal = calendarFromToday(new Date(2027, 0, 31, 22, 5));
    expect(monthStart(cal, 1)).toEqual(d(2027, 1, 31));
    expect(monthStart(cal, 2)).toEqual(d(2027, 2, 28));
    expect(monthStart(cal, 3)).toEqual(d(2027, 3, 31));
    expect(monthStart(cal, 7)).toEqual(d(2027, 7, 31));
  });

  it("puts a live plan's month m + 1 at the period end, and counts the rest from there", () => {
    const cal = calendarFromBilling(ROWS.active3)!;
    expect(cal.month).toBe(4);
    expect(monthStart(cal, 4)).toEqual(d(2026, 11, 24));
    expect(monthStart(cal, 3)).toEqual(d(2026, 10, 24));
    expect(monthStart(cal, 1)).toEqual(d(2026, 8, 24));
    expect(monthStart(cal, 7)).toEqual(d(2027, 2, 24));
  });

  it("has no calendar for a row with no period end, or a broken one", () => {
    expect(calendarFromBilling(row({ current_period_end: null }))).toBeNull();
    expect(calendarFromBilling(row({ current_period_end: "not a date" }))).toBeNull();
  });

  it("labels each step with its month, the last with \"on\", or counts them with no date", () => {
    expect(stepLabels(calendarFromToday(TODAY))).toEqual(["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr on"]);
    expect(stepLabels(calendarFromBilling(ROWS.active3))).toEqual(["Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb on"]);
    expect(stepLabels(null)).toEqual(["1", "2", "3", "4", "5", "6", "7 on"]);
    // Never "Sept".
    expect(stepLabels(calendarFromToday(d(2026, 9, 1)))[0]).toBe("Sep");
  });

  it("writes 24 Nov, and adds the year past 300 days either way", () => {
    expect(shortDate(d(2026, 11, 24), TODAY)).toBe("24 Nov");
    expect(longDate(d(2026, 11, 24), TODAY)).toBe("24 November");
    expect(daysBetween(TODAY, d(2027, 8, 21))).toBe(300);
    expect(shortDate(d(2027, 8, 21), TODAY)).toBe("21 Aug");
    expect(shortDate(d(2027, 8, 22), TODAY)).toBe("22 Aug 2027");
    expect(longDate(d(2027, 8, 22), TODAY)).toBe("22 August 2027");
    expect(shortDate(d(2025, 12, 1), TODAY)).toBe("1 Dec 2025");
  });

  it("neither a date nor a month of the plan parts at the end of a line, and nothing else is held together", () => {
    expect(wholeDates("4 months to your lowest price, A$6.99 from 23 Apr.")).toBe("4 months to your lowest price, A$6.99 from 23\u00a0Apr.");
    expect(wholeDates("Ends 1 Dec 2027")).toBe("Ends 1\u00a0Dec\u00a02027");
    expect(wholeDates("It’s on until 24 January. Then 1 May 2027.")).toBe("It’s on until 24\u00a0January. Then 1\u00a0May\u00a02027.");
    expect(wholeDates("Free trial, then renews Thu 14 Jan")).toBe("Free trial, then renews Thu\u00a014\u00a0Jan");
    expect(wholeDates("Month 3. A$9.99 next month.")).toBe("Month\u00a03. A$9.99 next month.");
    expect(wholeDates("Premium stays on while month 4’s A$9.99 is retried.")).toBe("Premium stays on while month\u00a04’s A$9.99 is retried.");
  });

  it("counts calendar days, not 24-hour blocks, across a daylight-saving change", () => {
    // Melbourne's clocks go forward on 4 Oct 2026; days still count whole.
    expect(daysBetween(new Date(2026, 9, 3, 23, 0), new Date(2026, 9, 5, 0, 30))).toBe(2);
  });
});

describe("the plan state machine", () => {
  it("reads every state from the profile and the billing row", () => {
    expect(view(undefined).kind).toBe("unknown");
    expect(planView(undefined, null, TODAY).kind).toBe("unknown");
    expect(view(null, FREE_PROFILE).kind).toBe("free");
    expect(view(null, null).kind).toBe("free");
    expect(view(null, PAID_PROFILE).kind).toBe("code");
    expect(view(ROWS.active3).kind).toBe("active");
    expect(view(ROWS.floor).kind).toBe("floor");
    expect(view(ROWS.ending).kind).toBe("ending");
    expect(view(ROWS.pastDue).kind).toBe("pastDue");
    expect(view(ROWS.unpaid, FREE_PROFILE).kind).toBe("unpaid");
    expect(view(ROWS.incomplete, FREE_PROFILE).kind).toBe("incomplete");
    expect(view(ROWS.ended, FREE_PROFILE).kind).toBe("ended");
    expect(view(row({ status: "trialing", ladder_month: 0 })).kind).toBe("active");
  });

  it("lets a live row decide even while the profile read is out", () => {
    expect(planView(undefined, ROWS.active3, TODAY).kind).toBe("active");
    expect(planView(undefined, ROWS.ended, TODAY).kind).toBe("unknown");
  });

  it("says code for an invite code beside an ended plan, and free for a row that never started", () => {
    expect(view(ROWS.ended, PAID_PROFILE).kind).toBe("code");
    expect(view(row({ status: null, ladder_month: 0 }), FREE_PROFILE).kind).toBe("free");
    expect(view(row({ status: "incomplete_expired" }), FREE_PROFILE).kind).toBe("ended");
    expect(view(row({ status: "paused" }), FREE_PROFILE).kind).toBe("ended");
    // A status that happens to name an Object method is not a plan.
    expect(view(row({ status: "constructor" }), FREE_PROFILE).kind).toBe("ended");
  });

  it("puts the floor at month 7, and an ending plan's end before its floor", () => {
    expect(view(row({ ladder_month: 6 })).kind).toBe("active");
    expect(view(row({ ladder_month: 7, price_cents: 699, next_price_cents: 699 })).kind).toBe("floor");
    expect(view(row({ ladder_month: 9, cancel_at_period_end: true })).kind).toBe("ending");
    expect(view(row({ status: "past_due", cancel_at_period_end: true })).kind).toBe("ending");
    expect(view(row({ status: "unpaid", cancel_at_period_end: true }), FREE_PROFILE).kind).toBe("unpaid");
  });

  it("carries the row's prices, and no next price for an ending plan", () => {
    const a = view(ROWS.active3);
    expect([a.month, a.step, a.priceCents, a.nextPriceCents, a.live]).toEqual([3, 3, 1099, 999, true]);
    const e = view(ROWS.ending);
    expect([e.priceCents, e.nextPriceCents]).toEqual([1099, null]);
    const f = view(ROWS.floor);
    expect([f.step, f.priceCents, f.nextPriceCents]).toEqual([7, 699, 699]);
    // What the server says it will charge beats the ladder.
    expect(view(row({ next_price_cents: 1099 })).nextPriceCents).toBe(1099);
    const i = view(ROWS.incomplete, FREE_PROFILE);
    expect([i.month, i.step, i.priceCents, i.nextPriceCents, i.live]).toEqual([0, 1, 1299, null, false]);
    // Pending is month 1 in progress: its period end starts month 2, so month 1 is labelled now.
    expect(stepLabels(i.calendar).slice(0, 2)).toEqual(["Oct", "Nov"]);
  });

  it("never draws unknown as free or as zero", () => {
    const u = view(undefined);
    expect(u.priceCents).toBeGreaterThan(0);
    expect(u.calendar).toBeNull();
    expect(hasPlan(u)).toBe(false);
    expect(planRow(u, TODAY, false)).toBeNull();
  });

  it("puts any month on its step", () => {
    expect([0, 1, 3, 7, 40, Number.NaN].map(stepOf)).toEqual([1, 1, 3, 7, 7, 1]);
  });

  it("knows which states draw a plan", () => {
    expect(["active3", "floor", "ending", "pastDue", "unpaid", "incomplete"].every((k) =>
      hasPlan(view(ROWS[k as keyof typeof ROWS], FREE_PROFILE))
    )).toBe(true);
    expect(hasPlan(view(ROWS.ended, FREE_PROFILE))).toBe(false);
    expect(hasPlan(view(null, PAID_PROFILE))).toBe(false);
  });
});

/*
 * Premium that planView alone would call a code (#805, #809, #810). A code's Premium has
 * no end (app/api/redeem writes none) and every paid source writes one (lib/billing.ts
 * writePaidPremium: the paid time plus three days), so Premium with an end and no plan
 * that runs is a paid plan whose row moved on first, and an App Store row past its end
 * that Apple may still renew is Apple's.
 */
describe("a code, or a plan that is catching up", () => {
  const CODE: ProfileRow = { ...PAID_PROFILE, premium_until: null };
  const day = (n: number) => new Date(TODAY.getTime() + n * 86_400_000).toISOString();
  const APPLE: AppleRow = { original_transaction_id: "2000000999000001", product_id: "com.speakethos.app.premium.monthly", environment: "Production", status: 1, expires_at: day(7), grace_until: null, auto_renew: true, billing_retry: false, revoked_at: null, updated_at: day(-1), in_trial: false, trial_started_at: null, cancelled_in_trial_at: null };
  const is = (profile: ProfileRow, billing: BillingRow | null, apple: AppleRow | null | "billed" | undefined) => settledPlan(planView(profile, billing, TODAY, apple), profile, apple, TODAY).kind;

  it("Premium with an end and nothing that runs is a paid plan catching up; the same rows under a code's are a code", () => {
    const past = day(-1 / 24);
    for (const [name, billing, apple] of [
      ["an App Store plan past its end, set to end", null, { ...APPLE, expires_at: past, auto_renew: false }],
      ["an App Store plan refunded", null, { ...APPLE, revoked_at: past }],
      ["one refunded that would have renewed", null, { ...APPLE, expires_at: past, revoked_at: past }],
      ["a web plan Stripe ended", ROWS.ended, null],
      ["no row at all", null, null],
    ] as const) {
      expect(is(PAID_PROFILE, billing, apple), name).toBe("settling");
      expect(is(CODE, billing, apple), name).toBe("code");
    }
    /* a plan that runs decides alone */
    expect(is(PAID_PROFILE, null, APPLE)).toBe("apple");
    expect(is(PAID_PROFILE, ROWS.active3, null)).toBe("active");
  });

  it("an App Store plan past its end that would renew is Apple's while its three days run, beside a code's Premium as well", () => {
    for (const row of [{ ...APPLE, expires_at: day(-0.1) }, { ...APPLE, expires_at: day(-0.1), in_trial: true }, { ...APPLE, expires_at: day(-2.9) }]) for (const p of [PAID_PROFILE, CODE]) expect(is(p, null, row)).toBe("apple");
    expect(is(PAID_PROFILE, ROWS.ended, { ...APPLE, expires_at: day(-0.1) })).toBe("apple");
    expect(is(PAID_PROFILE, null, { ...APPLE, expires_at: day(-3.1) })).toBe("settling");
    expect(is(CODE, null, { ...APPLE, expires_at: day(-3.1) })).toBe("code");
  });

  it("is a code exactly where no plan runs or may still renew, by a rule written out again here", () => {
    const stripe = [null, ...["active", "past_due", "unpaid", "incomplete", "canceled"].flatMap((status) => [false, true].map((cancel_at_period_end) => row({ status, cancel_at_period_end })))];
    const apple: (AppleRow | null | "billed")[] = [null, "billed", APPLE, { ...APPLE, auto_renew: false }, { ...APPLE, expires_at: day(-0.1) }, { ...APPLE, expires_at: day(-0.1), auto_renew: false }, { ...APPLE, revoked_at: day(-0.1) }, { ...APPLE, status: 3, expires_at: day(-0.1), billing_retry: true, grace_until: day(1) }, { ...APPLE, status: 3, expires_at: day(-0.1), billing_retry: true }, { ...APPLE, expires_at: day(-30) }];
    let codes = 0, others = 0;
    for (const b of stripe) for (const a of apple) {
      const runs = b !== null && ["active", "past_due", "unpaid", "incomplete"].includes(String(b.status));
      const appleRuns = a === "billed" || (a !== null && ([APPLE_STATUS.active, APPLE_STATUS.gracePeriod, APPLE_STATUS.billingRetry] as number[]).includes(appleStatusAt(a, TODAY)));
      const renews = a !== null && a !== "billed" && !!a.auto_renew && !a.revoked_at && Date.parse(a.expires_at as string) + PREMIUM_BACKSTOP_MS > TODAY.getTime();
      const code = !runs && !appleRuns && !renews;
      expect(is(CODE, b, a) === "code", JSON.stringify([b?.status, a])).toBe(code);
      expect(is(PAID_PROFILE, b, a), JSON.stringify([b?.status, a])).not.toBe("code");
      if (code) codes++; else others++;
    }
    expect(Math.min(codes, others)).toBeGreaterThan(0);
  });
});

describe("the paywall's words", () => {
  it("reads each step today, with its date and its spoken value", () => {
    expect(paywallStep(1, TODAY)).toMatchObject({
      cents: 1299,
      line: "Month 1, today",
      valueText: "Month 1, today, A$12.99",
    });
    expect(paywallStep(4, TODAY)).toMatchObject({
      cents: 999,
      line: "Month 4, from 25 Jan",
      valueText: "Month 4, from 25 January, A$9.99",
    });
    expect(paywallStep(7, TODAY)).toMatchObject({
      cents: 699,
      line: "Month 7 on, from 25 Apr",
      valueText: "Month 7 on, from 25 April, A$6.99",
    });
  });

  it("says the whole ladder once", () => {
    expect(ladderSentence()).toBe(
      "Month 1 A$12.99, month 2 A$11.99, month 3 A$10.99, month 4 A$9.99, month 5 A$8.99, month 6 A$7.99, month 7 on A$6.99."
    );
  });

  it("keeps the spec's lines", () => {
    /* the price is the title's, in month 1's own figure whichever month is looked at, and the small print's */
    expect(`${PAYWALL_COPY.offer.price} ${PAYWALL_COPY.offer.then}`.replaceAll("\u00a0", " ")).toBe("A$12.99 a month, and less each month");
    expect(PAYWALL_COPY.offer.price).toContain(formatAud(FIRST_PRICE_CENTS));
    expect(PAYWALL_COPY.caption).toContain(formatAud(FIRST_PRICE_CENTS));
    expect(PAYWALL_COPY.start).toBe("Start Premium");
    expect(PAYWALL_COPY.caption).toBe(
      "Renews monthly until you cancel in the app. If a plan ends, the next starts at A$12.99."
    );
  });

  /* The reel's build 4: the first row sells "Every recording scored"
     (#514), so the foot cannot say money never buys scores. It buys more
     scored recordings, never a higher one. */
  it("closes on what money never buys, without contradicting the first row", () => {
    expect(PAYWALL_COPY.closing).toBe("Money never buys a star, a day in a row or a higher score.");
    expect(PAYWALL_COPY.closing).not.toMatch(/scores\.$/);
  });
});

/** What a plan says in all three places it stands: its page and its sheet, its row, and its picture. */
const says = (v: PlanView, native = false) => {
  const { stands, title, line } = planSays(v, TODAY, native);
  return [stands, title, line];
};
const rowOf = (v: PlanView, native = false) => planRow(v, TODAY, native)?.line ?? null;

describe("a plan's words: its name and what comes next, a row, and its picture", () => {
  it("running: the price now stands on its step, so the words say only the next one", () => {
    const v = view(ROWS.active3);
    expect(says(v)).toEqual(["runs", "Premium", "A$9.99 from 24 November."]);
    expect(planSays(v, TODAY, false).line).not.toContain("10.99");
    expect(rowOf(v)).toBe("Premium, A$9.99 from 24 Nov");
    expect(pictureLabel(v, TODAY)).toBe("Month 3. A$10.99 now, A$9.99 from 24 November, A$6.99 from 24 February.");
  });

  it("month 6, whose next price is the last: its picture names it once", () => {
    const v = view(row({ ladder_month: 6, price_cents: 799, next_price_cents: 699 }));
    expect(says(v)[2]).toBe("A$6.99 from 24 November.");
    expect(pictureLabel(v, TODAY)).toBe("Month 6. A$7.99 now, A$6.99 from 24 November.");
  });

  it("the lowest price, for as long as they stay", () => {
    const v = view(ROWS.floor);
    expect(says(v)).toEqual(["runs", "Premium", "Your lowest price, for as long as you stay."]);
    expect(rowOf(v)).toBe("Premium, A$6.99 a month");
    expect(pictureLabel(v, TODAY)).toBe("Month 9. A$6.99 now, your lowest price.");
  });

  it("cancelled: it says so, how long it is on, and what keeping it brings back", () => {
    const v = view(ROWS.ending);
    expect(says(v)).toEqual(["ending", "Cancelled", "It’s on until 24 November."]);
    expect(rowOf(v)).toBe("Premium until 24 Nov");
    expect(MANAGE_COPY.keep).toBe("Keep Premium after all");
    expect(keepLine(v, TODAY)).toBe("A$9.99 from 24 November, as before");
    expect(pictureLabel(v, TODAY)).toBe("Month 3. A$10.99 now. The plan ends on 24 November.");
  });

  it("declined: that first, that Premium is still on, and the card is the thing to do", () => {
    const v = view(ROWS.pastDue);
    expect([v.declined, v.cancelling]).toEqual([true, false]);
    expect(says(v)).toEqual(["declined", "Your card was declined", "Premium is still on for now. Put another one in and it stays that way."]);
    expect(planRow(v, TODAY, false)).toEqual({ line: "Card declined", wrong: true });
    /* the declined renewal is month 4's, and that is the amount being tried again */
    expect(pictureLabel(v, TODAY)).toBe("Month 3. Month 4’s A$9.99 is being retried.");
    expect(MANAGE_COPY.updateCard).toBe("Update card");
  });

  it("declined and set to end elsewhere: until when, and only if it goes through", () => {
    // Set to end at the period's end in Stripe's portal, or by the app before a declined plan's cancel ended it at once.
    const after = view(row({ status: "past_due", cancel_at_period_end: true, next_price_cents: null }));
    expect([after.kind, after.declined, after.cancelling]).toEqual(["ending", true, true]);
    expect(says(after)).toEqual(["ending", "Cancelled", "It’s on until 24 November if the A$9.99 that was declined goes through."]);
    expect(planRow(after, TODAY, false)).toEqual({ line: "Card declined, set to end", wrong: true });
    expect(keepLine(after, TODAY)).toBeNull();
    expect(pictureLabel(after, TODAY)).toBe("Month 3. Month 4’s A$9.99 is being retried, and the plan is set to end.");
  });

  it("declined counts its months from the renewal Stripe already rolled into", () => {
    // Stripe opens the next period when it invoices, paid or not: on a declined renewal the period end is where month m + 2 starts.
    const v = view(ROWS.pastDue);
    expect(stepLabels(v.calendar)).toEqual(["Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan on"]);
    expect(monthStart(v.calendar!, 4)).toEqual(d(2026, 10, 24));
    // The same subscription once the retry lands, and cancelled while declined: the same labels.
    expect(stepLabels(view(row({ ladder_month: 4, price_cents: 999, next_price_cents: 899 })).calendar)).toEqual(stepLabels(v.calendar));
    expect(stepLabels(view(row({ status: "past_due", cancel_at_period_end: true, next_price_cents: null })).calendar)).toEqual(stepLabels(v.calendar));
    // Unpaid: Stripe keeps rolling periods nobody pays for, so no date is sure. The steps are counted instead.
    expect(stepLabels(view(ROWS.unpaid, FREE_PROFILE).calendar)).toEqual(["1", "2", "3", "4", "5", "6", "7 on"]);
  });

  it("unpaid never says Premium is on, and says what they made is", () => {
    const u = view(ROWS.unpaid, FREE_PROFILE);
    expect(says(u)).toEqual(["declined", "Your card was declined", "Put another one in and Premium comes straight back. Everything you’ve made is still here."]);
    expect(planRow(u, TODAY, false)).toEqual({ line: "Card declined", wrong: true });
    // One set to end elsewhere (the portal) is drawn with no cancel offered again.
    const after = view(row({ status: "unpaid", cancel_at_period_end: true, next_price_cents: null }), FREE_PROFILE);
    expect([after.kind, after.declined, after.cancelling]).toEqual(["unpaid", true, true]);
    expect(says(after)).toEqual(["ending", "Cancelled", "Premium is off, and the plan ends on 24 November."]);
    expect(rowOf(after)).toBe("Card declined, ends 24 Nov");
    expect(pictureLabel(after, TODAY)).toBe("Month 3. Premium is off until month 4’s A$9.99 goes through. The plan ends on 24 November.");
    for (const v of [u, after]) expect(`${says(v)} ${rowOf(v)}`).not.toMatch(/still on|on until/);
  });

  it("a first payment that is still with the bank: whose turn it is, and that it is nobody's here", () => {
    const i = view(ROWS.incomplete, FREE_PROFILE);
    expect(says(i)).toEqual(["pending", "Your bank is still checking", "Premium turns on by itself when they’re done."]);
    expect(planRow(i, TODAY, false)).toEqual({ line: "Your bank is still checking", wrong: false });
    expect(MANAGE_COPY.wait).toBe("One moment");
  });

  it("over: that it is, and that nothing they made went with it", () => {
    expect(says(view(ROWS.ended, FREE_PROFILE))).toEqual(["ended", "Your plan has ended", "Everything you’ve made is still here."]);
  });

  it("free, code, ended and unknown have no row", () => {
    for (const v of [view(null, FREE_PROFILE), view(null, PAID_PROFILE), view(ROWS.ended, FREE_PROFILE), view(undefined)]) for (const native of [true, false]) expect(planRow(v, TODAY, native)).toBeNull();
    // Timothy's words, 16 Nov, emoji included (#485).
    expect(CODE_LINE).toBe("Yay! You’ve got Premium 🎉");
    expect(CODE_EXPLORE).toBe("Explore");
  });

  it("stands first in its group while it needs them, or is about to change, and nowhere else", () => {
    const first = (["active3", "floor", "ending", "pastDue", "unpaid", "incomplete", "ended"] as const).filter((k) => planPresses(view(ROWS[k], FREE_PROFILE)));
    expect(first).toEqual(["pastDue", "unpaid", "incomplete"]);
    expect(planPresses(view(row({ status: "past_due", cancel_at_period_end: true, next_price_cents: null })))).toBe(false);
    expect(planPresses(view(null, PAID_PROFILE))).toBe(false);
  });

  it("a row with no end still says something true", () => {
    const active = view(row({ current_period_end: null }));
    expect(active.calendar).toBeNull();
    expect(says(active)[2]).toBe("A$9.99 next month.");
    expect(rowOf(active)).toBe("Premium, A$9.99 next month");
    expect(pictureLabel(active, TODAY)).toBe("Month 3. A$10.99 now, A$9.99 next month, A$6.99 from month 7.");
    const ending = view(row({ current_period_end: null, cancel_at_period_end: true, next_price_cents: null }));
    expect(says(ending)[2]).toBe("It’s on until the end of this month.");
    expect(rowOf(ending)).toBe("Premium until this month ends");
    expect(keepLine(ending, TODAY)).toBe("A$9.99 next month, as before");
  });
});

describe("Cancel Premium?", () => {
  it("says what goes and on what day, what a new plan starts at, and that everything they made stays", () => {
    expect(CANCEL_COPY).toEqual({ title: "Cancel Premium?", action: "Cancel it", keep: "Keep Premium" });
    expect(cancelAsk(view(ROWS.active3), TODAY, false)).toEqual({
      goes: "Scores past 3\u00a0a\u00a0day, and your Log past 7\u00a0days, on 24 November. A new plan starts at A$12.99.",
      stays: "Every recording and star, and your days\u00a0in\u00a0a\u00a0row.",
      again: true,
    });
    expect([DAILY_GRANT, FREE_DAYS, formatAud(FIRST_PRICE_CENTS)]).toEqual([3, 7, "A$12.99"]);
    expect(cancelAsk(view(row({ current_period_end: null })), TODAY, false).goes).toMatch(/when this month ends\./);
  });

  it("of a declined plan says that Premium goes now, because lib/billing.ts cancelPlan ends it there and then and voids what was being tried, and that this cannot be taken back", () => {
    for (const v of [view(ROWS.pastDue), view(ROWS.unpaid, FREE_PROFILE)]) {
      expect(cancelAsk(v, TODAY, false)).toEqual({ goes: "Premium, now. A new plan starts at A$12.99.", stays: "Every recording and star, and your days\u00a0in\u00a0a\u00a0row. What was declined is never taken.", again: false });
    }
  });

  it("names no price in the app", () => {
    expect(cancelAsk(view(ROWS.active3), TODAY, true).goes).toBe("Scores past 3\u00a0a\u00a0day, and your Log past 7\u00a0days, on 24 November.");
    expect(cancelAsk(view(ROWS.pastDue), TODAY, true).goes).toBe("Premium, now.");
  });
});

describe("the paywall over a plan that is held", () => {
  it("knows the accounts whose Start would only open the portal: unpaid, or a first payment pending", () => {
    expect(heldPlan(view(ROWS.unpaid, FREE_PROFILE))).toBe(true);
    expect(heldPlan(view(ROWS.incomplete, FREE_PROFILE))).toBe(true);
    for (const r of [ROWS.active3, ROWS.floor, ROWS.ending, ROWS.pastDue, ROWS.ended]) {
      expect(heldPlan(view(r, FREE_PROFILE))).toBe(false);
    }
    expect(heldPlan(view(null, FREE_PROFILE))).toBe(false);
    expect(heldPlan(view(undefined))).toBe(false);
  });

  it("says why the tap opens Stripe's card page, never a second plan", () => {
    expect(PAYWALL_COPY.heldOpening).toBe("You already have a plan. Opening your card.");
  });
});

describe("deleting the account", () => {
  it("says, before the confirm, that a live plan ends now with no refund for the rest of the month", () => {
    expect(deletePlanLine(view(ROWS.active3), TODAY)).toBe("Your plan ends now too, with no refund for the days left to 24 Nov.");
    expect(deletePlanLine(view(ROWS.floor), TODAY)).toBe("Your plan ends now too, with no refund for the days left to 24 Nov.");
    // Already set to end: it ends sooner, and those days are not refunded either.
    expect(deletePlanLine(view(ROWS.ending), TODAY)).toBe("Your plan ends now too, with no refund for the days left to 24 Nov.");
    expect(deletePlanLine(view(row({ current_period_end: null })), TODAY)).toBe(
      "Your plan ends now too, with no refund for the rest of this month."
    );
  });

  it("has no paid days to speak of on a declined or pending plan: the charge left open is closed", () => {
    expect(deletePlanLine(view(ROWS.pastDue), TODAY)).toBe("Your plan ends now too, and the declined A$9.99 is never charged.");
    expect(deletePlanLine(view(ROWS.unpaid, FREE_PROFILE), TODAY)).toBe(
      "Your plan ends now too, and the declined A$9.99 is never charged."
    );
    expect(deletePlanLine(view(row({ status: "past_due", cancel_at_period_end: true, next_price_cents: null })), TODAY)).toBe(
      "Your plan ends now too, and the declined A$9.99 is never charged."
    );
    expect(deletePlanLine(view(ROWS.incomplete, FREE_PROFILE), TODAY)).toBe(
      "Your plan ends now too, and its first payment is never taken."
    );
  });

  it("says nothing about a plan there is not", () => {
    for (const v of [view(null, FREE_PROFILE), view(null, PAID_PROFILE), view(ROWS.ended, FREE_PROFILE), view(undefined)]) {
      expect(deletePlanLine(v, TODAY)).toBeNull();
    }
  });
});

describe("back from paying, and the price drop", () => {
  it("says the money arrived before it says anything else, and after two minutes that it is safe", () => {
    expect(NEWS_COPY).toEqual({
      title: "Your payment’s in",
      soon: "Premium turns on by itself, usually within a minute.",
      slow: "It’s taking longer than it should. Your money is safe.",
      write: "Write to us",
    });
  });

  it("celebrates once per new month, never on first sight, never for month 1, never past the floor", () => {
    const at = (m: number) => view(row({ ladder_month: m, price_cents: null, next_price_cents: null }));
    expect(dropDecision(at(4), null)).toEqual({ show: false, store: 4, from: null });
    expect(dropDecision(at(4), 3)).toEqual({ show: true, store: 4, from: 3 });
    expect(dropDecision(at(4), 4)).toEqual({ show: false, store: null, from: null });
    expect(dropDecision(at(1), 1)).toEqual({ show: false, store: null, from: null });
    expect(dropDecision(at(2), 1)).toEqual({ show: true, store: 2, from: 1 });
    // A new plan went back down: stored, not celebrated.
    expect(dropDecision(at(1), 5)).toEqual({ show: false, store: 1, from: null });
    // Past the floor the price holds.
    expect(dropDecision(at(8), 7)).toEqual({ show: false, store: 8, from: null });
    expect(dropDecision(at(7), 6)).toEqual({ show: true, store: 7, from: 6 });
    // Months this device never saw: the drop is from the last one it did.
    expect(dropDecision(at(9), 5)).toEqual({ show: true, store: 9, from: 5 });
    // Nothing for a plan that is not live, or a free account.
    expect(dropDecision(view(ROWS.incomplete, FREE_PROFILE), 0)).toEqual({ show: false, store: null, from: null });
    expect(dropDecision(view(null, FREE_PROFILE), null)).toEqual({ show: false, store: null, from: null });
  });

  it("reads the stored month defensively", () => {
    expect([parseSeen(null), parseSeen("3"), parseSeen("x"), parseSeen("-1"), parseSeen("2.5")]).toEqual([
      null, 3, null, null, null,
    ]);
    // Blank storage is first sight, never month 0 (which any month would beat).
    expect([parseSeen(""), parseSeen("  ")]).toEqual([null, null]);
  });

  it("says the drop on the day it lands, and the day it started after that", () => {
    // Month 4 started today, 25 Oct: the period end is 25 Nov.
    const today = view(row({ ladder_month: 4, price_cents: 999, next_price_cents: 899, current_period_end: iso(2026, 11, 25) }));
    expect(dropWords(today, TODAY)).toEqual({ when: "From today.", next: "It drops again if you stay.", fromCents: 1099, toCents: 999 });
    const late = view(row({ ladder_month: 4, price_cents: 999, next_price_cents: 899 }));
    expect(dropWords(late, TODAY).when).toBe("Since 24 October.");
    const floor = view(row({ ladder_month: 7, price_cents: 699, next_price_cents: 699, current_period_end: iso(2026, 11, 25) }));
    expect(dropWords(floor, TODAY).next).toBe("It stays there for as long as you do.");
    // Set to end: what is left of it, and no price that will not come.
    const ending = view(row({ ladder_month: 4, price_cents: 999, cancel_at_period_end: true, next_price_cents: null, current_period_end: iso(2026, 11, 25) }));
    expect(dropWords(ending, TODAY).next).toBe("It’s on until 25 November.");
  });

  it("goes from the price this phone last saw, so a skipped month still shows its drop", () => {
    const at = (m: number) =>
      view(row({ ladder_month: m, price_cents: null, next_price_cents: null, current_period_end: iso(2026, 11, 25) }));
    // Last seen in month 5, back in month 9: A$8.99 down to the lowest.
    expect(dropWords(at(9), TODAY, 5)).toMatchObject({ fromCents: 899, toCents: 699 });
    expect(dropWords(at(8), TODAY, 6)).toMatchObject({ fromCents: 799, toCents: 699 });
    expect(dropWords(at(5), TODAY, 3)).toMatchObject({ fromCents: 1099, toCents: 899 });
    // Nothing seen, or a nonsense one: the month before.
    expect(dropWords(at(5), TODAY)).toMatchObject({ fromCents: 999 });
    expect(dropWords(at(5), TODAY, 9)).toMatchObject({ fromCents: 999 });
  });
});

/** Every state a web plan can be in, with its date and without. */
const STATES: [string, PlanView][] = [
  ...Object.entries(ROWS).map(([k, r]) => [k, view(r, FREE_PROFILE)] as [string, PlanView]),
  ...Object.entries(ROWS).map(([k, r]) => [`${k}, no date`, view({ ...r, current_period_end: null }, FREE_PROFILE)] as [string, PlanView]),
  ["month 6", view(row({ ladder_month: 6, price_cents: 799, next_price_cents: 699 }))],
  ["pastDue, ending", view(row({ status: "past_due", cancel_at_period_end: true, next_price_cents: null }))],
  ["unpaid, ending", view(row({ status: "unpaid", cancel_at_period_end: true, next_price_cents: null }), FREE_PROFILE)],
  ["free", view(null, FREE_PROFILE)],
  ["code", view(null, PAID_PROFILE)],
  ["unknown", view(undefined)],
];
const HELD_OUT = /\b(gyms?|workouts?|drills?|training|train(?:s|ed)?|reps?)\b/i;
/** Everything said of one plan. */
const sayings = (v: PlanView, native: boolean) => {
  const s = planSays(v, TODAY, native), ask = cancelAsk(v, TODAY, native);
  return [s.title, s.line, planRow(v, TODAY, native)?.line ?? "", ask.goes, ask.stays, (native ? appDeletePlanLine : deletePlanLine)(v, TODAY) ?? "", ...(native ? [] : [pictureLabel(v, TODAY), keepLine(v, TODAY) ?? "", dropWords(v, TODAY).when, dropWords(v, TODAY).next])];
};

describe("every string", () => {
  const strings: string[] = [
    ...[{ ...PAYWALL_COPY, offer: Object.values(PAYWALL_COPY.offer).join(" ") }, MANAGE_COPY, CANCEL_COPY, CODE_COPY, IN_COPY, NEWS_COPY, PLAN_PAGE, STORE_COPY].flatMap((o) => Object.values(o)),
    CODE_LINE,
    CODE_EXPLORE,
    DELETE_ANY_PLAN,
    ladderSentence(),
    ...[1, 2, 3, 4, 5, 6, 7].flatMap((n) => Object.values(paywallStep(n, TODAY)).filter((s): s is string => typeof s === "string")),
    ...STATES.flatMap(([, v]) => sayings(v, false)),
  ];

  it("has no em dash, and none of the banned words", () => {
    expect(strings.filter((s) => s.includes("\u2014") || HELD_OUT.test(s))).toEqual([]);
  });

  it("never prints NaN, undefined, null or a zero price", () => {
    expect(strings.filter((s) => /NaN|undefined|null|A\$0\.00/.test(s))).toEqual([]);
  });

  it("puts no full stop on a title, and one on every line under it", () => {
    for (const [name, v] of STATES) for (const native of [true, false]) {
      const s = planSays(v, TODAY, native);
      expect(s.title, name).not.toMatch(/[.!]$/);
      expect(s.line, name).toMatch(/\.$/);
    }
  });
});

/*
 * Inside the iPhone app (lib/app-money.ts, plan P1): a plan's words, for every state, say
 * no price, no month of the staircase, no code, nothing "soon" and no card.
 */
describe("the app's words", () => {
  const all = [...Object.values(APP_PAYWALL_COPY), APP_DECLINED, ...STATES.flatMap(([, v]) => sayings(v, true))];

  it("never says a price, the staircase, a code, a card or soon", () => {
    const priced = /A\$|\$\d|\d\.\d\d|\bdrop|\bcode\b|\bsoon\b|\bcard\b|stripe|month \d|ladder|lowest price/i;
    expect(all.filter((s) => priced.test(s))).toEqual([]);
    expect(all.filter((s) => s.includes("\u2014") || HELD_OUT.test(s) || /NaN|undefined|null/.test(s))).toEqual([]);
  });

  it("says when a plan bought on the web renews, and where it was bought", () => {
    expect(says(view(ROWS.active3), true)).toEqual(["runs", "Premium", "It renews on 24 November. You bought it on the web."]);
    expect(says(view(ROWS.floor), true)[2]).toBe("It renews on 24 November. You bought it on the web.");
    expect(says(view({ ...ROWS.active3, current_period_end: null }), true)[2]).toBe("It renews every month. You bought it on the web.");
    expect(rowOf(view(ROWS.active3), true)).toBe("Premium, renews 24 Nov");
  });

  it("says a cancelled plan and a declined one without the charge's price, and that only as a payment", () => {
    expect(says(view(ROWS.ending), true)).toEqual(says(view(ROWS.ending)));
    expect(says(view(ROWS.pastDue), true)).toEqual(["declined", "Your payment was declined", "Premium is still on while it’s tried again."]);
    expect(says(view(ROWS.unpaid, FREE_PROFILE), true)[2]).toBe("Premium is off until it goes through. Everything you’ve made is still here.");
    expect(planRow(view(ROWS.pastDue), TODAY, true)).toEqual({ line: "Payment declined", wrong: true });
    expect(rowOf(view(ROWS.ending), true)).toBe(rowOf(view(ROWS.ending)));
  });

  it("deletes with the same warning, the declined renewal unpriced", () => {
    expect(appDeletePlanLine(view(ROWS.pastDue), TODAY)).toBe("Your plan ends now too, and the declined renewal is never charged.");
    expect(appDeletePlanLine(view(ROWS.active3), TODAY)).toBe(deletePlanLine(view(ROWS.active3), TODAY));
  });
});

describe("Settings, Plan, where there is no plan that runs", () => {
  it("has a line for each: the free plan, a code, and one that is catching up, and no word about what is not for sale", () => {
    expect(PLAN_PAGE.free).toBe("You’re on the free plan");
    expect(Object.values(PLAN_PAGE).join(" ")).not.toMatch(/open yet|soon/i);
    expect(PLAN_PAGE.code).toBe("It came with an invite code. It’s yours to keep, and nothing renews.");
    expect(PLAN_PAGE.settling).toBe("Your plan is being updated. It’s right again in a minute.");
    /* a code is compared as it was typed (app/api/redeem) */
    expect(CODE_COPY).toMatchObject({ row: "I have a code", head: "Invite code", help: "Exactly as you got it, capitals and all." });
  });
});

/*
 * An App Store plan (plan C1; design.md A8): Apple bills it and Apple's
 * sheet manages it, so its words name no price of ours, no month of our
 * staircase, no card, and say when it renews or ends and that Apple bills it. Every
 * status Apple has, the grace period, auto-renew off, a row that couldn't
 * be read, and the delete confirm's line.
 */
describe("an App Store plan", () => {
  function apple(over: Partial<AppleRow> = {}): AppleRow {
    return {
      original_transaction_id: "2000000999000001",
      product_id: "com.speakethos.app.premium.monthly",
      environment: "Sandbox",
      status: 1,
      expires_at: iso(2026, 11, 14),
      grace_until: null,
      auto_renew: true,
      billing_retry: false,
      revoked_at: null,
      updated_at: iso(2026, 10, 14),
      ...over,
    };
  }
  const APPLE_PROFILE: ProfileRow = PAID_PROFILE;
  const APPLE = {
    renews: apple(),
    ending: apple({ auto_renew: false }),
    grace: apple({ status: 4, expires_at: iso(2026, 10, 23), billing_retry: true, grace_until: iso(2026, 11, 8) }),
    retry: apple({ status: 3, expires_at: iso(2026, 10, 1), billing_retry: true, grace_until: iso(2026, 10, 17) }),
    expired: apple({ status: 2, expires_at: iso(2026, 10, 1), auto_renew: false }),
    refunded: apple({ revoked_at: iso(2026, 10, 20) }),
  } satisfies Record<string, AppleRow>;
  const av = (row: AppleRow | null | undefined | "billed", profile: ProfileRow | null | undefined = APPLE_PROFILE, billing: BillingRow | null = null) =>
    planView(profile, billing, TODAY, row);

  it("draws each of Apple's statuses as its state, the clock deciding over the stored status", () => {
    expect(av(APPLE.renews).apple).toEqual({ state: "renews", until: new Date(iso(2026, 11, 14)), period: "month" });
    expect(av(APPLE.ending).apple?.state).toBe("ending");
    expect(av(APPLE.grace).apple).toEqual({ state: "grace", until: new Date(iso(2026, 11, 8)), period: "month" });
    expect(av(APPLE.retry, FREE_PROFILE).apple).toEqual({ state: "retry", until: null, period: "month" });
    // A row stored as active whose period has passed with no renewal is expired, not running.
    expect(av(apple({ expires_at: iso(2026, 10, 20) }), FREE_PROFILE).kind).toBe("ended");
    for (const k of ["renews", "ending", "grace", "retry"] as const) {
      const v = av(APPLE[k], k === "retry" ? FREE_PROFILE : APPLE_PROFILE);
      expect(v.kind, k).toBe("apple");
      expect(hasPlan(v), k).toBe(true);
      expect(v.month, k).toBe(0);
      expect(v.calendar, k).toBeNull();
    }
    expect(av(APPLE.grace).declined).toBe(true);
    expect(av(APPLE.ending).cancelling).toBe(true);
    expect(av(APPLE.retry, FREE_PROFILE).live).toBe(false);
  });

  it("draws an expired or refunded plan as ended, and never as a code", () => {
    expect(av(APPLE.expired, FREE_PROFILE).kind).toBe("ended");
    expect(av(APPLE.refunded, FREE_PROFILE).kind).toBe("ended");
    expect(hasPlan(av(APPLE.expired, FREE_PROFILE))).toBe(false);
    // Premium written by Apple and the row couldn't be read: billed by Apple, with no date.
    expect(av("billed", APPLE_PROFILE)).toMatchObject({ kind: "apple", apple: { state: "on", until: null } });
    expect(av("billed", FREE_PROFILE).kind).toBe("free");
    // Couldn't tell at all: the profile's own word, as before the App Store.
    expect(av(undefined, PAID_PROFILE).kind).toBe("code");
    // A code's Premium stays a code, whatever the App Store holds.
    expect(av(null, PAID_PROFILE).kind).toBe("code");
    expect(av(APPLE.expired, PAID_PROFILE).kind).toBe("code");
  });

  it("lets a live Stripe plan decide first, and waits for the billing read", () => {
    expect(av(APPLE.renews, APPLE_PROFILE, ROWS.active3).kind).toBe("active");
    expect(planView(APPLE_PROFILE, undefined, TODAY, APPLE.renews).kind).toBe("unknown");
    // An ended Stripe row beside a running App Store plan: the App Store plan.
    expect(av(APPLE.renews, APPLE_PROFILE, ROWS.ended).kind).toBe("apple");
  });

  it("says its period, when it renews or ends, and that Apple bills it, the same in the app and on the web", () => {
    const want = {
      renews: ["runs", "Premium", "Monthly. It renews on 14 November, and Apple bills it."],
      ending: ["ending", "Cancelled", "It’s on until 14 November."],
      grace: ["declined", "Your payment was declined", "Premium is still on while Apple tries again, until 8 November."],
      retry: ["declined", "Your payment was declined", "Premium is off for now. Change how you pay in your Apple Account and it comes back by itself."],
    } as const;
    for (const k of ["renews", "ending", "grace", "retry"] as const) for (const native of [true, false]) expect(says(av(APPLE[k], k === "retry" ? FREE_PROFILE : APPLE_PROFILE), native), k).toEqual(want[k]);
    expect(says(av("billed"))).toEqual(["runs", "Premium", "Apple bills it."]);
    /* the way there is said by the names that stand on it */
    expect(CANCEL_PATH).toBe("Settings, Plan, then Manage it with Apple");
  });

  it("has one row, in the app and on the web", () => {
    for (const native of [true, false]) {
      expect(rowOf(av(APPLE.renews), native)).toBe("Premium, renews 14 Nov, billed by Apple");
      expect(rowOf(av(APPLE.ending), native)).toBe("Premium until 14 Nov");
      expect(planRow(av(APPLE.grace), TODAY, native)).toEqual({ line: "Payment declined", wrong: true });
      expect(rowOf(av("billed"), native)).toBe("Premium, billed by Apple");
    }
    expect(planPresses(av(APPLE.grace))).toBe(true);
    expect(planPresses(av(APPLE.renews))).toBe(false);
  });

  it("warns before deleting that Apple keeps billing until it is cancelled with Apple (C10)", () => {
    const keeps = "Your App Store plan keeps billing until you cancel it with Apple.";
    for (const k of ["renews", "grace"] as const) {
      expect(deletePlanLine(av(APPLE[k]), TODAY)).toBe(keeps);
      expect(appDeletePlanLine(av(APPLE[k]), TODAY)).toBe(keeps);
    }
    expect(deletePlanLine(av(APPLE.retry, FREE_PROFILE), TODAY)).toBe(keeps);
    expect(deletePlanLine(av(APPLE.ending), TODAY)).toBe("Your App Store plan already ends on 14 Nov.");
    expect(appleDeleteLine(av("billed"), TODAY)).toBe(keeps);
    expect(deletePlanLine(av(APPLE.expired, FREE_PROFILE), TODAY)).toBeNull();
  });

  it("never says a price of ours, a month of our staircase, a card or a code, in any state", () => {
    const all = [
      ...Object.values(STORE_COPY),
      OTHER_ACCOUNT,
      ...Object.values(APPLE).flatMap((r) => {
        const v = av(r, r === APPLE.retry ? FREE_PROFILE : APPLE_PROFILE);
        return [...says(v), rowOf(v) ?? "", appleDeleteLine(v, TODAY) ?? ""];
      }),
    ];
    expect(all.filter((s) => /A\$|\d\.\d\d|\bdrop|\bcode\b|\bsoon\b|\bcard\b|stripe|month \d|ladder|lowest price/i.test(s))).toEqual([]);
    expect(all.filter((s) => s.includes("\u2014") || HELD_OUT.test(s) || /NaN|undefined|null/.test(s))).toEqual([]);
  });

  it("names Apple's own pages by their addresses", () => {
    expect(APPLE_EULA_URL).toBe("https://www.apple.com/legal/internet-services/itunes/dev/stdeula/");
    expect(APPLE_SUBSCRIPTIONS_URL).toBe("https://apps.apple.com/account/subscriptions");
  });
});

/**
 * The App Store plan's free trial wherever the plan is said: free until a day while it
 * renews, and cancelled like any other once it is. The day to stop it by stands over the
 * line (components/premium/PlanBody.tsx, lib/trial.ts `cancelBy`).
 */
describe("an App Store plan's free trial", () => {
  /** Today is Sun 25 Oct; the trial ends on Wednesday 28 Oct. */
  const END = iso(2026, 10, 28);
  const trialRow = (over: Partial<AppleRow> = {}): AppleRow => ({
    original_transaction_id: "2000000999000001",
    product_id: "com.speakethos.app.premium.monthly",
    environment: "Production",
    status: 1,
    expires_at: END,
    grace_until: null,
    auto_renew: true,
    billing_retry: false,
    revoked_at: null,
    updated_at: iso(2026, 10, 21),
    in_trial: true,
    trial_started_at: iso(2026, 10, 21),
    cancelled_in_trial_at: null,
    ...over,
  });
  const renewing = () => planView(PAID_PROFILE, null, TODAY, trialRow());
  const cancelled = () => planView(PAID_PROFILE, null, TODAY, trialRow({ auto_renew: false, cancelled_in_trial_at: iso(2026, 10, 23) }));

  it("knows a running trial from the row, and only a running one", () => {
    expect(renewing().apple).toEqual({ state: "renews", until: new Date(END), trial: true, period: "month" });
    expect(cancelled().apple).toEqual({ state: "ending", until: new Date(END), trial: true, period: "month" });
    // No trial column (a database before 0043), or false: a plan like any other.
    expect(planView(PAID_PROFILE, null, TODAY, trialRow({ in_trial: undefined })).apple).toEqual({ state: "renews", until: new Date(END), period: "month" });
    expect(planView(PAID_PROFILE, null, TODAY, trialRow({ in_trial: false })).apple).toEqual({ state: "renews", until: new Date(END), period: "month" });
    // A renewal declined after the trial: Apple's retry, never a trial.
    const retry = planView(FREE_PROFILE, null, TODAY, trialRow({ status: 3, expires_at: iso(2026, 10, 20), billing_retry: true }));
    expect(retry.apple).toEqual({ state: "retry", until: null, period: "month" });
    // A trial that ended without a renewal draws as ended.
    expect(planView(FREE_PROFILE, null, TODAY, trialRow({ expires_at: iso(2026, 10, 24), auto_renew: false })).kind).toBe("ended");
  });

  it("renewing and cancelled: the trial and its end, on its page and in its row", () => {
    expect(says(renewing())).toEqual(["trial", "Premium", "Then it renews on 28 October, and Apple bills it."]);
    expect(says(cancelled())).toEqual(["ending", "Cancelled", "It’s on until 28 October."]);
    for (const native of [true, false]) {
      expect(rowOf(renewing(), native)).toBe("Premium, free until 28 Oct");
      expect(rowOf(cancelled(), native)).toBe("Premium until 28 Oct");
    }
  });

  it("an App Store plan says its own period where no date stands (lib/premium-plans.ts), never a month alone", () => {
    const at = (product_id: string, over: Partial<AppleRow> = {}) => planView(PAID_PROFILE, null, TODAY, trialRow({ in_trial: false, product_id, ...over }));
    const Y = "com.speakethos.app.premium.yearly";
    const W = "com.speakethos.app.premium.weekly";
    const M = "com.speakethos.app.premium.monthly";
    expect([Y, W, M].map((id) => at(id).apple?.period)).toEqual(["year", "week", "month"]);
    expect([Y, W, M].map((id) => says(at(id))[2].split(".")[0])).toEqual(["Yearly", "Weekly", "Monthly"]);
    // With no date, the words follow the plan.
    const undated = (id: string, auto_renew: boolean) => {
      const v = at(id, { auto_renew });
      return { ...v, apple: v.apple ? { ...v.apple, until: null } : null };
    };
    expect(says(undated(Y, true))[2]).toBe("Yearly. Apple bills it.");
    expect(says(undated(Y, false))[2]).toBe("It’s on until the year you paid for is up.");
    expect(says(undated(W, false))[2]).toBe("It’s on until the week you paid for is up.");
    // Billed by Apple with no row: no period to say, so none.
    expect(says(billedByApple())[2]).toBe("Apple bills it.");
  });

  it("a Sandbox trial (TestFlight, App Review) draws the customer's end it is handed, never Apple's 3 minutes (#779)", () => {
    // Bought at 9:28 today; Apple's Sandbox end is 3 minutes later.
    const APPLES = new Date(2026, 9, 25, 9, 31).toISOString();
    const sandboxRow = trialRow({ environment: "Sandbox", trial_started_at: new Date(2026, 9, 25, 9, 28).toISOString(), expires_at: APPLES });
    const customers = new Date(END);
    // Handed the customer's end: the trial lines and their date, marked Sandbox for the reminder's re-check.
    const v = planView(PAID_PROFILE, null, TODAY, sandboxRow, customers);
    expect(v.apple).toEqual({ state: "renews", until: customers, trial: true, sandbox: true, period: "month" });
    expect(says(v)[2]).toBe("Then it renews on 28 October, and Apple bills it.");
    expect(rowOf(v)).toBe("Premium, free until 28 Oct");
    // Not handed one (no StoreKit period yet, or none at all): Apple's own end, as before.
    expect(planView(PAID_PROFILE, null, TODAY, sandboxRow).apple).toEqual({ state: "renews", until: new Date(APPLES), trial: true, period: "month" });
    // A row that is no trial never takes it.
    expect(planView(PAID_PROFILE, null, TODAY, trialRow({ environment: "Sandbox", in_trial: false }), customers).apple).toEqual({ state: "renews", until: new Date(END), period: "month" });
    // The status is still Apple's: a Sandbox row past its own end draws as ended, whatever it is handed.
    expect(planView(FREE_PROFILE, null, TODAY, trialRow({ environment: "Sandbox", expires_at: iso(2026, 10, 24) }), customers).kind).toBe("ended");
  });

  it("a plan that is no trial has the trial's words nowhere", () => {
    const paid = planView(PAID_PROFILE, null, TODAY, trialRow({ in_trial: false }));
    expect(says(paid)).toEqual(["runs", "Premium", "Monthly. It renews on 28 October, and Apple bills it."]);
    expect(rowOf(paid)).toBe("Premium, renews 28 Oct, billed by Apple");
  });

  it("keeps COPY-RULES: no em dash, no banned word, no price", () => {
    const all = [renewing(), cancelled()].flatMap((v) => [...says(v), rowOf(v) ?? ""]);
    expect(all.filter((x) => x.includes("\u2014") || gymWord(x) !== null || /A\$|\d\.\d\d|NaN|undefined|null/.test(x))).toEqual([]);
  });
});
