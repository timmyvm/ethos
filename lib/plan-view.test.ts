import { afterEach, describe, expect, it, vi } from "vitest";
import type { AppleRow, BillingRow, ProfileRow } from "./client-data";
import { FIRST_PRICE_CENTS, formatAud } from "./pricing";
import { gymWord } from "./register";
import {
  APPLE_COPY,
  APPLE_EULA_URL,
  APPLE_SUBSCRIPTIONS_URL,
  APP_DECLINED,
  APP_PAYWALL_COPY,
  STORE_COPY,
  appleDeleteLine,
  applePlanWords,
  appleSettingsLine,
  appPlanPeriod,
  billedByApple,
  otherAccountLine,
  storeTerms,
  APP_PLAN_PERIOD,
  APP_WEB_PLAN,
  CHECKOUT_COPY,
  CODE_EXPLORE,
  CODE_LINE,
  DELETE_ANY_PLAN,
  MANAGE_COPY,
  PAYWALL_COPY,
  addMonths,
  appCancelledStatus,
  appCardLabel,
  appConfirmBody,
  appDeletePlanLine,
  appPlanWords,
  appSettingsLine,
  calendarFromBilling,
  calendarFromToday,
  cancelledStatus,
  cardWords,
  dayAndDate,
  TRIAL_PLAN_COPY,
  trialWordsHere,
  checkoutReturnWords,
  confirmBody,
  daysBetween,
  deletePlanLine,
  dropDecision,
  dropWords,
  endingBody,
  endingTitle,
  hasPlan,
  heldPlan,
  ladderSentence,
  longDate,
  manageLine,
  monthStart,
  monthsToFloor,
  parseSeen,
  paywallStep,
  pictureLabel,
  planView,
  resumedStatus,
  settingsLine,
  shortDate,
  stepLabels,
  stepOf,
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

  it("labels each step with its month, the floor with a plus, or counts them with no date", () => {
    expect(stepLabels(calendarFromToday(TODAY))).toEqual(["Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr+"]);
    expect(stepLabels(calendarFromBilling(ROWS.active3))).toEqual(["Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb+"]);
    expect(stepLabels(null)).toEqual(["1", "2", "3", "4", "5", "6", "7+"]);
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
    expect(cardWords(u, TODAY)).toBeNull();
  });

  it("counts the months to the floor and the step of any month", () => {
    expect([1, 3, 6, 7, 12].map(monthsToFloor)).toEqual([6, 4, 1, 0, 0]);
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

describe("the paywall's words", () => {
  it("reads each step today, with its date and its spoken value", () => {
    expect(paywallStep(1, TODAY)).toMatchObject({
      cents: 1299,
      dateLine: "Today",
      monthLine: "Month 1",
      valueText: "Month 1, today, A$12.99",
    });
    expect(paywallStep(4, TODAY)).toMatchObject({
      cents: 999,
      dateLine: "From 25 Jan",
      monthLine: "Month 4",
      valueText: "Month 4, from 25 January, A$9.99",
    });
    expect(paywallStep(7, TODAY)).toMatchObject({
      cents: 699,
      dateLine: "From 25 Apr",
      monthLine: "Month 7 on",
      valueText: "Month 7 on, from 25 April, A$6.99",
    });
  });

  it("says the whole ladder once", () => {
    expect(ladderSentence()).toBe(
      "Month 1 A$12.99, month 2 A$11.99, month 3 A$10.99, month 4 A$9.99, month 5 A$8.99, month 6 A$7.99, month 7 on A$6.99."
    );
  });

  it("keeps the spec's lines", () => {
    expect(PAYWALL_COPY.start).toBe("Start at A$12.99 a month");
    expect(PAYWALL_COPY.start).toContain(formatAud(FIRST_PRICE_CENTS));
    expect(PAYWALL_COPY.start).toMatch(/ a month$/);
    expect(PAYWALL_COPY.caption).toBe(
      "Renews monthly until you cancel in the app. If a plan ends, the next starts at A$12.99."
    );
  });

  /* The reel's build 4: the first row sells "Every recording scored"
     (#514), so the foot cannot say money never buys scores. It buys more
     scored recordings, never a higher one. */
  it("closes on what money never buys, without contradicting the first row", () => {
    expect(PAYWALL_COPY.closing).toBe("Money never buys stars, streaks, or a higher score.");
    expect(PAYWALL_COPY.closing).not.toMatch(/scores\.$/);
  });
});

describe("You, the manage sheet and Settings, per state", () => {
  it("active, month 3", () => {
    const v = view(ROWS.active3);
    expect(cardWords(v, TODAY)).toEqual({
      month: "Month 3",
      left: { caption: "This month", cents: 1099 },
      right: { caption: "From 24 Nov", cents: 999 },
      foot: "4 months to your lowest price, A$6.99 from 24 Feb.",
      declined: false,
      ghostAfter: false,
    });
    expect(manageLine(v, TODAY)).toBe("Month 3. A$9.99 from 24 Nov.");
    expect(confirmBody(v, TODAY)).toBe("Premium runs to 24 Nov. If the plan ends, the next one starts at A$12.99.");
    expect(cancelledStatus(v, TODAY)).toBe("Cancelled. Premium runs to 24 Nov.");
    expect(settingsLine(v, TODAY)).toBe("Month 3, A$9.99 from 24 Nov");
    expect(pictureLabel(v, TODAY)).toBe(
      "Month 3 of the price ladder. A$10.99 now, A$9.99 from 24 November, A$6.99 from 24 February."
    );
  });

  it("month 6 says one month, and its picture names the floor once", () => {
    const v = view(row({ ladder_month: 6, price_cents: 799, next_price_cents: 699 }));
    expect(cardWords(v, TODAY)!.foot).toBe("1 month to your lowest price, A$6.99 from 24 Nov.");
    expect(pictureLabel(v, TODAY)).toBe("Month 6 of the price ladder. A$7.99 now, A$6.99 from 24 November.");
  });

  it("the floor", () => {
    const v = view(ROWS.floor);
    expect(cardWords(v, TODAY)).toMatchObject({
      month: "Month 9",
      left: { caption: "This month", cents: 699 },
      right: null,
      foot: "Your lowest price, every month from here.",
    });
    expect(settingsLine(v, TODAY)).toBe("Month 9, A$6.99");
    expect(manageLine(v, TODAY)).toBe("Month 9. Your lowest price, every month from here.");
    expect(pictureLabel(v, TODAY)).toBe("Month 9 of the price ladder. A$6.99 now, your lowest price.");
  });

  it("ending", () => {
    const v = view(ROWS.ending);
    expect(cardWords(v, TODAY)).toMatchObject({
      left: { title: "Premium until 24 Nov" },
      right: null,
      foot: "Keep your plan and month 4 is A$9.99.",
      ghostAfter: true,
    });
    expect(endingTitle(v, TODAY)).toBe("Premium until 24 Nov");
    expect(endingBody(v, TODAY)).toBe("Then the plan ends. Keep it and month 4 is A$9.99.");
    expect(settingsLine(v, TODAY)).toBe("Ends 24 Nov");
    expect(pictureLabel(v, TODAY)).toBe("Month 3 of the price ladder. A$10.99 now. The plan ends on 24 November.");
    // After resume the row has its next price back.
    expect(resumedStatus(view(ROWS.active3), TODAY)).toBe("You're staying. Month 4 is A$9.99 from 24 Nov.");
  });

  it("past due", () => {
    const v = view(ROWS.pastDue);
    expect([v.declined, v.cancelling]).toEqual([true, false]);
    // The declined renewal is month 4's, and that is the amount being retried.
    expect(cardWords(v, TODAY)).toMatchObject({
      left: { title: "Card declined" },
      right: null,
      foot: "Premium stays on while month 4's A$9.99 is retried.",
      declined: true,
      ghostAfter: false,
    });
    expect(settingsLine(v, TODAY)).toBe("Card declined");
    expect(pictureLabel(v, TODAY)).toBe("Month 3 of the price ladder. Month 4's A$9.99 is being retried.");
    expect(MANAGE_COPY.updateCard).toBe("Update card");
  });

  it("past due says, before the confirm, that a cancel ends the plan now and the declined charge with it", () => {
    // lib/billing.ts cancelPlan cancels a declined plan at once and voids
    // the renewal Stripe was retrying, so Premium ends now too: it was
    // only on while the retries ran.
    const v = view(ROWS.pastDue);
    expect(confirmBody(v, TODAY)).toBe(
      "Your plan ends now, and the declined charge is cancelled. The next one starts at A$12.99."
    );
    // The cancel answers the ended row.
    const after = view(row({ status: "canceled", next_price_cents: null }), FREE_PROFILE);
    expect(after.kind).toBe("ended");
    expect(cancelledStatus(after, TODAY)).toBe("Cancelled. The declined charge won't be taken.");
    expect(cancelledStatus(after, TODAY)).not.toMatch(/Premium runs to/);
  });

  it("past due set to end elsewhere keeps the decline in sight", () => {
    // Set to end at the period's end in Stripe's portal, or by the app
    // before a declined plan's cancel ended it at once.
    const after = view(row({ status: "past_due", cancel_at_period_end: true, next_price_cents: null }));
    expect([after.kind, after.declined, after.cancelling]).toEqual(["ending", true, true]);
    expect(cardWords(after, TODAY)).toMatchObject({
      left: { title: "Card declined" },
      foot: "The plan is set to end. Premium runs to 24 Nov if month 4's A$9.99 goes through.",
      declined: true,
      ghostAfter: true,
    });
    expect(endingBody(after, TODAY)).toBe("The plan is set to end. Premium runs to 24 Nov if month 4's A$9.99 goes through.");
    expect(settingsLine(after, TODAY)).toBe("Card declined, set to end");
    expect(pictureLabel(after, TODAY)).toBe(
      "Month 3 of the price ladder. Month 4's A$9.99 is being retried, and the plan is set to end."
    );
    // Kept: the row goes back to past due, and the retry is still the news.
    expect(resumedStatus(view(ROWS.pastDue), TODAY)).toBe("You're staying. Month 4's A$9.99 is still being retried.");
  });

  it("past due counts its months from the renewal Stripe already rolled into", () => {
    // Stripe opens the next period when it invoices, paid or not: on a
    // declined renewal the period end is where month m + 2 starts.
    const v = view(ROWS.pastDue);
    expect(stepLabels(v.calendar)).toEqual(["Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan+"]);
    expect(monthStart(v.calendar!, 4)).toEqual(d(2026, 10, 24));
    // The same subscription once the retry lands: month 4 paid, same period end, same labels.
    expect(stepLabels(view(row({ ladder_month: 4, price_cents: 999, next_price_cents: 899 })).calendar)).toEqual(
      stepLabels(v.calendar)
    );
    // Cancelled while declined: the same calendar.
    expect(stepLabels(view(row({ status: "past_due", cancel_at_period_end: true, next_price_cents: null })).calendar)).toEqual(
      stepLabels(v.calendar)
    );
    // Unpaid: Stripe keeps rolling periods nobody pays for, so no date is
    // sure. The steps are counted instead.
    expect(stepLabels(view(ROWS.unpaid, FREE_PROFILE).calendar)).toEqual(["1", "2", "3", "4", "5", "6", "7+"]);
  });

  it("unpaid never says Premium runs on, and its cancel ends the plan now with the declined charge", () => {
    const u = view(ROWS.unpaid, FREE_PROFILE);
    expect([u.declined, u.cancelling]).toEqual([true, false]);
    expect(confirmBody(u, TODAY)).toBe(
      "Your plan ends now, and the declined charge is cancelled. The next one starts at A$12.99."
    );
    const ended = view(row({ status: "canceled", next_price_cents: null }), FREE_PROFILE);
    expect(cancelledStatus(ended, TODAY)).toBe("Cancelled. The declined charge won't be taken.");
    // One set to end elsewhere (the portal) is drawn with no cancel offered again.
    const after = view(row({ status: "unpaid", cancel_at_period_end: true, next_price_cents: null }), FREE_PROFILE);
    expect([after.kind, after.declined, after.cancelling]).toEqual(["unpaid", true, true]);
    expect(cancelledStatus(after, TODAY)).toBe("Cancelled. The plan ends on 24 Nov.");
    expect(cardWords(after, TODAY)).toMatchObject({
      left: { title: "Card declined" },
      foot: "Premium is off until month 4's A$9.99 goes through, and the plan ends on 24 Nov.",
      declined: true,
      ghostAfter: true,
    });
    expect(settingsLine(after, TODAY)).toBe("Card declined, ends 24 Nov");
    expect(pictureLabel(after, TODAY)).toBe(
      "Month 3 of the price ladder. Premium is off until month 4's A$9.99 goes through. The plan ends on 24 November."
    );
    expect(resumedStatus(u, TODAY)).toBe("You're staying. Premium switches back on once month 4's A$9.99 goes through.");
    for (const s of [confirmBody(u, TODAY), cancelledStatus(ended, TODAY), cancelledStatus(after, TODAY), resumedStatus(u, TODAY)]) {
      expect(s).not.toMatch(/Premium runs to/);
    }
  });

  it("unpaid and incomplete have words of their own", () => {
    const u = view(ROWS.unpaid, FREE_PROFILE);
    expect(cardWords(u, TODAY)!.foot).toBe("Premium is off until month 4's A$9.99 goes through.");
    const i = view(ROWS.incomplete, FREE_PROFILE);
    expect(cardWords(i, TODAY)).toMatchObject({ month: "Month 1", left: { title: "Payment pending" } });
    expect(settingsLine(i, TODAY)).toBe("Payment pending");
  });

  it("free, code, ended and unknown draw no card and no Settings row", () => {
    for (const v of [view(null, FREE_PROFILE), view(null, PAID_PROFILE), view(ROWS.ended, FREE_PROFILE), view(undefined)]) {
      expect(cardWords(v, TODAY)).toBeNull();
      expect(settingsLine(v, TODAY)).toBeNull();
    }
    // Timothy's words, 16 Nov, emoji included (#485).
    expect(CODE_LINE).toBe("Yay! You've got Premium 🎉");
    expect(CODE_EXPLORE).toBe("Explore");
  });

  it("a null period end still says something true", () => {
    const active = view(row({ current_period_end: null }));
    expect(active.calendar).toBeNull();
    expect(cardWords(active, TODAY)).toMatchObject({
      right: { caption: "Next month", cents: 999 },
      foot: "4 months to your lowest price, A$6.99.",
    });
    expect(manageLine(active, TODAY)).toBe("Month 3. A$9.99 next month.");
    expect(settingsLine(active, TODAY)).toBe("Month 3, A$9.99 next month");
    expect(pictureLabel(active, TODAY)).toBe(
      "Month 3 of the price ladder. A$10.99 now, A$9.99 next month, A$6.99 from month 7."
    );
    const ending = view(row({ current_period_end: null, cancel_at_period_end: true, next_price_cents: null }));
    expect(endingTitle(ending, TODAY)).toBe("Premium until this month ends");
    expect(confirmBody(ending, TODAY)).toBe(
      "Premium runs to the end of this month. If the plan ends, the next one starts at A$12.99."
    );
    expect(settingsLine(ending, TODAY)).toBe("Ends this month");
    expect(resumedStatus(view(row({ current_period_end: null })), TODAY)).toBe("You're staying. Month 4 is A$9.99.");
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
    expect(PAYWALL_COPY.heldOpening).toBe("You already have a plan. Opening its card and receipts…");
    expect(PAYWALL_COPY.updateCard).toBe("Update card");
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

describe("the checkout return and the price drop", () => {
  it("says month 1 and the next step", () => {
    const v = view(row({ ladder_month: 1, price_cents: 1299, next_price_cents: 1199 }));
    expect(checkoutReturnWords(v, TODAY)).toEqual({
      left: { caption: "Month 1", cents: 1299 },
      right: { caption: "From 24 Nov", cents: 1199 },
    });
    expect(CHECKOUT_COPY.on).toBe("Premium is on. This is your first step.");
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
    expect(dropWords(today, TODAY)).toEqual({
      bubble: "Your price dropped. Month 4 starts today.",
      caption: "A$8.99 from 25 Nov.",
      fromCents: 1099,
      toCents: 999,
      hop: { from: 3, to: 4 },
    });
    const late = view(row({ ladder_month: 4, price_cents: 999, next_price_cents: 899 }));
    expect(dropWords(late, TODAY).bubble).toBe("Your price dropped. Month 4 started on 24 Oct.");
    const floor = view(row({ ladder_month: 7, price_cents: 699, next_price_cents: 699, current_period_end: iso(2026, 11, 25) }));
    expect(dropWords(floor, TODAY)).toMatchObject({
      caption: "Your lowest price, every month from here.",
      hop: { from: 6, to: 7 },
    });
  });

  it("rolls from the price this device last saw, so a skipped month still shows its drop", () => {
    const at = (m: number) =>
      view(row({ ladder_month: m, price_cents: null, next_price_cents: null, current_period_end: iso(2026, 11, 25) }));
    // Last seen in month 5, back in month 9: A$8.99 down to the floor, step 5 to 7.
    expect(dropWords(at(9), TODAY, 5)).toMatchObject({ fromCents: 899, toCents: 699, hop: { from: 5, to: 7 } });
    expect(dropWords(at(8), TODAY, 6)).toMatchObject({ fromCents: 799, toCents: 699, hop: { from: 6, to: 7 } });
    expect(dropWords(at(5), TODAY, 3)).toMatchObject({ fromCents: 1099, toCents: 899, hop: { from: 3, to: 5 } });
    // No baseline, or a nonsense one: the month before.
    expect(dropWords(at(5), TODAY)).toMatchObject({ fromCents: 999, hop: { from: 4, to: 5 } });
    expect(dropWords(at(5), TODAY, 9)).toMatchObject({ fromCents: 999, hop: { from: 4, to: 5 } });
  });
});

describe("every string", () => {
  const states: PlanView[] = [
    ...Object.values(ROWS).map((r) => view(r, FREE_PROFILE)),
    ...Object.values(ROWS).map((r) => view({ ...r, current_period_end: null }, FREE_PROFILE)),
    view(row({ ladder_month: 6, price_cents: 799, next_price_cents: 699 })),
    view(null, FREE_PROFILE),
    view(null, PAID_PROFILE),
    view(undefined),
  ];
  const strings: string[] = [
    ...Object.values(PAYWALL_COPY),
    ...Object.values(MANAGE_COPY),
    ...Object.values(CHECKOUT_COPY),
    CODE_LINE,
    CODE_EXPLORE,
    DELETE_ANY_PLAN,
    ladderSentence(),
    ...[1, 2, 3, 4, 5, 6, 7].flatMap((n) => Object.values(paywallStep(n, TODAY)).filter((s): s is string => typeof s === "string")),
  ];
  for (const v of states) {
    const card = cardWords(v, TODAY);
    if (card) {
      strings.push(card.month, card.foot);
      if ("title" in card.left) strings.push(card.left.title);
      else strings.push(card.left.caption);
      if (card.right) strings.push(card.right.caption);
    }
    strings.push(
      pictureLabel(v, TODAY),
      manageLine(v, TODAY),
      confirmBody(v, TODAY),
      cancelledStatus(v, TODAY),
      endingTitle(v, TODAY),
      endingBody(v, TODAY),
      resumedStatus(v, TODAY),
      settingsLine(v, TODAY) ?? "",
      deletePlanLine(v, TODAY) ?? "",
      dropWords(v, TODAY).bubble,
      dropWords(v, TODAY).caption,
      checkoutReturnWords(v, TODAY).left.caption,
      checkoutReturnWords(v, TODAY).right?.caption ?? ""
    );
  }

  it("has no em dash", () => {
    expect(strings.filter((s) => s.includes("—"))).toEqual([]);
  });

  it("has none of the banned words", () => {
    const banned = /\b(gyms?|workouts?|drills?|training|train(?:s|ed)?|reps?)\b/i;
    expect(strings.filter((s) => banned.test(s))).toEqual([]);
  });

  it("never prints NaN, undefined, null or a zero price", () => {
    expect(strings.filter((s) => /NaN|undefined|null|A\$0\.00/.test(s))).toEqual([]);
  });
});

/*
 * Inside the iPhone app (lib/app-money.ts, plan P1): every plan surface's
 * words, for every state, say no price, no ladder month, no drop, no code,
 * nothing "soon" and no card. The web's words above are unchanged.
 */
describe("the app's words", () => {
  const states: [string, PlanView][] = [
    ...Object.entries(ROWS).map(([k, r]) => [k, view(r, FREE_PROFILE)] as [string, PlanView]),
    ...Object.entries(ROWS).map(([k, r]) => [`${k}, no date`, view({ ...r, current_period_end: null }, FREE_PROFILE)] as [string, PlanView]),
    ["pastDue, ending", view(row({ status: "past_due", cancel_at_period_end: true, next_price_cents: null }))],
    ["unpaid, ending", view(row({ status: "unpaid", cancel_at_period_end: true, next_price_cents: null }), FREE_PROFILE)],
    ["free", view(null, FREE_PROFILE)],
    ["code", view(null, PAID_PROFILE)],
    ["unknown", view(undefined)],
  ];
  const appStrings = (v: PlanView): string[] => {
    const w = appPlanWords(v, TODAY);
    return [
      ...(w ? [w.title, w.line] : []),
      appCardLabel(v, TODAY) ?? "",
      appSettingsLine(v, TODAY) ?? "",
      appConfirmBody(v, TODAY),
      appCancelledStatus(v, TODAY),
      appDeletePlanLine(v, TODAY) ?? "",
    ];
  };
  const all = [
    ...Object.values(APP_PAYWALL_COPY),
    APP_PLAN_PERIOD,
    APP_WEB_PLAN,
    APP_DECLINED,
    ...states.flatMap(([, v]) => appStrings(v)),
  ];

  it("never says a price, the ladder, a code, a card or soon", () => {
    const priced = /A\$|\$\d|\d\.\d\d|\bdrop|\bcode\b|\bsoon\b|\bcard\b|stripe|month \d|ladder|lowest price/i;
    expect(all.filter((s) => priced.test(s))).toEqual([]);
  });

  it("keeps the house rules: no em dash, no banned word, nothing unfilled", () => {
    const banned = /\b(gyms?|workouts?|drills?|training|train(?:s|ed)?|reps?)\b/i;
    expect(all.filter((s) => s.includes("—") || banned.test(s) || /NaN|undefined|null/.test(s))).toEqual([]);
  });

  it("says when a renewing plan renews, and where it came from", () => {
    expect(appPlanWords(view(ROWS.active3), TODAY)).toEqual({ title: "Renews 24 Nov", line: "Bought on the web.", declined: false });
    expect(appPlanWords(view(ROWS.floor), TODAY)?.title).toBe("Renews 24 Nov");
    expect(appPlanWords(view({ ...ROWS.active3, current_period_end: null }), TODAY)?.title).toBe("Renews monthly");
    expect(appSettingsLine(view(ROWS.active3), TODAY)).toBe("Renews 24 Nov");
  });

  it("says a plan set to end, and a declined one, without the charge's price", () => {
    expect(appPlanWords(view(ROWS.ending), TODAY)).toEqual({ title: "Premium until 24 Nov", line: "Then the plan ends.", declined: false });
    expect(appPlanWords(view(ROWS.pastDue), TODAY)).toEqual({
      title: "Payment declined",
      line: "Premium stays on while the renewal is retried.",
      declined: true,
    });
    expect(appPlanWords(view(ROWS.unpaid, FREE_PROFILE), TODAY)?.line).toBe("Premium is off until the renewal goes through.");
    expect(appSettingsLine(view(ROWS.pastDue), TODAY)).toBe("Payment declined");
    expect(appSettingsLine(view(ROWS.ending), TODAY)).toBe(settingsLine(view(ROWS.ending), TODAY));
  });

  it("draws no card for free, code, ended or unknown", () => {
    for (const v of [view(null, FREE_PROFILE), view(null, PAID_PROFILE), view(ROWS.ended, FREE_PROFILE), view(undefined)]) {
      expect(appPlanWords(v, TODAY)).toBeNull();
      expect(appCardLabel(v, TODAY)).toBeNull();
    }
  });

  it("confirms a cancel with what ends and when, and nothing about the next plan", () => {
    expect(appConfirmBody(view(ROWS.active3), TODAY)).toBe("Premium runs to 24 Nov.");
    expect(appConfirmBody(view(ROWS.pastDue), TODAY)).toBe("Your plan ends now, and the declined charge is cancelled.");
    expect(appCancelledStatus(view(ROWS.ending), TODAY)).toBe("Cancelled. Premium runs to 24 Nov.");
    expect(appDeletePlanLine(view(ROWS.pastDue), TODAY)).toBe("Your plan ends now too, and the declined renewal is never charged.");
    expect(appDeletePlanLine(view(ROWS.active3), TODAY)).toBe(deletePlanLine(view(ROWS.active3), TODAY));
  });

  it("leaves the web's words as they were", () => {
    expect(PAYWALL_COPY.start).toBe(`Start at ${formatAud(FIRST_PRICE_CENTS)} a month`);
    expect(PAYWALL_COPY.head).toBe("Your price drops every month you stay");
    expect(PAYWALL_COPY.codeSoon).toBe("Checkout opens soon. Right now Premium is by invite code.");
    expect(settingsLine(view(ROWS.active3), TODAY)).toBe("Month 3, A$9.99 from 24 Nov");
  });
});

/*
 * An App Store plan (plan C1; design.md A8): Apple bills it and Apple's
 * sheet manages it, so its words name no price of ours, no ladder month,
 * no card, and say when it renews or ends and that Apple bills it. Every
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

  it("says when it renews or ends, and that Apple bills it", () => {
    expect(applePlanWords(av(APPLE.renews), TODAY)).toEqual({ title: "Renews 14 Nov", line: "Billed by Apple.", declined: false });
    expect(applePlanWords(av(APPLE.ending), TODAY)).toEqual({ title: "Premium until 14 Nov", line: "Then the plan ends.", declined: false });
    expect(applePlanWords(av(APPLE.grace), TODAY)).toEqual({
      title: "Payment declined",
      line: "Premium stays on while Apple retries, until 8 Nov.",
      declined: true,
    });
    expect(applePlanWords(av(APPLE.retry, FREE_PROFILE), TODAY)).toEqual({
      title: "Payment declined",
      line: "Premium is off until Apple renews it. Update the payment method in your Apple Account.",
      declined: true,
    });
    expect(applePlanWords(av("billed"), TODAY)).toEqual({ title: "Premium", line: "Billed by Apple.", declined: false });
    // The app's card and the web's draw the same words for it.
    expect(appPlanWords(av(APPLE.renews), TODAY)).toEqual(applePlanWords(av(APPLE.renews), TODAY));
    expect(cardWords(av(APPLE.renews), TODAY)).toBeNull();
    expect(appCardLabel(av(APPLE.renews), TODAY)).toBe("Premium plan. Renews 14 Nov. Billed by Apple. Manage plan.");
  });

  it("gives Settings' row the same line in the app and on the web", () => {
    expect(appleSettingsLine(av(APPLE.renews), TODAY)).toBe("Billed by Apple, renews 14 Nov");
    expect(appleSettingsLine(av(APPLE.ending), TODAY)).toBe("Ends 14 Nov");
    expect(appleSettingsLine(av(APPLE.grace), TODAY)).toBe("Payment declined");
    expect(appleSettingsLine(av("billed"), TODAY)).toBe("Billed by Apple");
    for (const k of ["renews", "ending", "grace"] as const) {
      expect(settingsLine(av(APPLE[k]), TODAY)).toBe(appleSettingsLine(av(APPLE[k]), TODAY));
      expect(appSettingsLine(av(APPLE[k]), TODAY)).toBe(appleSettingsLine(av(APPLE[k]), TODAY));
    }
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

  it("never says a price of ours, a ladder month, a card or a code, in any state", () => {
    const all = [
      ...Object.values(APPLE_COPY),
      ...Object.values(STORE_COPY),
      storeTerms("US$9.99"),
      otherAccountLine("t•••@gmail.com"),
      otherAccountLine(null),
      ...Object.values(APPLE).flatMap((r) => {
        const v = av(r, r === APPLE.retry ? FREE_PROFILE : APPLE_PROFILE);
        const w = applePlanWords(v, TODAY);
        return [w?.title ?? "", w?.line ?? "", appleSettingsLine(v, TODAY) ?? "", appleDeleteLine(v, TODAY) ?? "", appCardLabel(v, TODAY) ?? ""];
      }),
    ];
    const priced = /A\$|\d\.\d\d(?! a month)|\bdrop|\bcode\b|\bsoon\b|\bcard\b|stripe|month \d|ladder|lowest price/i;
    expect(all.filter((s) => priced.test(s.replace("US$9.99", "")))).toEqual([]);
    const banned = /\b(gyms?|workouts?|drills?|training|train(?:s|ed)?|reps?)\b/i;
    expect(all.filter((s) => s.includes("—") || banned.test(s) || /NaN|undefined|null/.test(s))).toEqual([]);
  });

  it("says the sheet's terms at StoreKit's own price, and names whose plan it is", () => {
    expect(storeTerms("US$9.99")).toBe("Renews monthly at US$9.99 until you cancel. Billed to your Apple Account.");
    expect(otherAccountLine("t•••@gmail.com")).toBe("This plan is on another Ethos account, t•••@gmail.com.");
    expect(STORE_COPY.name).toBe("Ethos Premium, monthly");
    expect(APPLE_EULA_URL).toBe("https://www.apple.com/legal/internet-services/itunes/dev/stdeula/");
    expect(APPLE_SUBSCRIPTIONS_URL).toBe("https://apps.apple.com/account/subscriptions");
  });
});

/**
 * The App Store plan's free trial on the plan surfaces (paywall v2 plan
 * 5.3, 3.2): "Free trial, then renews Wed 23 Dec" while it renews, "Free
 * trial, ends Wed 23 Dec" once cancelled, only on the web and in a shell
 * that draws v2. A 1.0 shell keeps v1's "Renews" and "Premium until"
 * whatever the flag says, until `all`; a caller that never says where it
 * draws gets v1's words.
 */
describe("an App Store plan's free trial", () => {
  const SHELL_1_0 = "Mozilla/5.0 (iPhone) Mobile/15E148 EthosApp/1.0";
  const SHELL_1_0_1 = "Mozilla/5.0 (iPhone) Mobile/15E148 EthosApp/1.0.1";
  const BROWSER = "Mozilla/5.0 (iPhone) Mobile/15E148 Safari/604.1";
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

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("knows a running trial from the row, and only a running one", () => {
    expect(renewing().apple).toEqual({ state: "renews", until: new Date(END), trial: true, period: "month" });
    expect(cancelled().apple).toEqual({ state: "ending", until: new Date(END), trial: true, period: "month" });
    // No trial column (a database before 0043), or false: v1's view exactly.
    expect(planView(PAID_PROFILE, null, TODAY, trialRow({ in_trial: undefined })).apple).toEqual({ state: "renews", until: new Date(END), period: "month" });
    expect(planView(PAID_PROFILE, null, TODAY, trialRow({ in_trial: false })).apple).toEqual({ state: "renews", until: new Date(END), period: "month" });
    // A renewal declined after the trial: Apple's retry, never a trial.
    const retry = planView(FREE_PROFILE, null, TODAY, trialRow({ status: 3, expires_at: iso(2026, 10, 20), billing_retry: true }));
    expect(retry.apple).toEqual({ state: "retry", until: null, period: "month" });
    // A trial that ended without a renewal draws as ended.
    expect(planView(FREE_PROFILE, null, TODAY, trialRow({ expires_at: iso(2026, 10, 24), auto_renew: false })).kind).toBe("ended");
  });

  it("says the trial where it may: on the web, and in a shell that draws v2", () => {
    expect(trialWordsHere(false, BROWSER, "off")).toBe(true);
    expect(trialWordsHere(false, "", "off")).toBe(true);
    expect(trialWordsHere(true, SHELL_1_0, "off")).toBe(false);
    expect(trialWordsHere(true, SHELL_1_0_1, "off")).toBe(false);
    expect(trialWordsHere(true, SHELL_1_0, "new-shell")).toBe(false);
    expect(trialWordsHere(true, SHELL_1_0_1, "new-shell")).toBe(true);
    expect(trialWordsHere(true, SHELL_1_0, "all")).toBe(true);
    // The bridge not asked yet (a first frame): the agent alone says it is the app.
    expect(trialWordsHere(false, SHELL_1_0, "new-shell")).toBe(false);
    expect(trialWordsHere(false, SHELL_1_0_1, "new-shell")).toBe(true);
  });

  it("renewing and cancelled, on the web: the trial and its end, on the card, the sheet's head and Settings' row", () => {
    expect(dayAndDate(new Date(END), TODAY)).toBe("Wed 28 Oct");
    expect(applePlanWords(renewing(), TODAY, false, BROWSER)).toEqual({ title: "Free trial, then renews Wed 28 Oct", line: "Billed by Apple.", declined: false });
    expect(applePlanWords(cancelled(), TODAY, false, BROWSER)).toEqual({ title: "Free trial, ends Wed 28 Oct", line: "Then the plan ends.", declined: false });
    expect(appPlanWords(renewing(), TODAY, false, BROWSER)?.title).toBe(TRIAL_PLAN_COPY.renews("Wed 28 Oct"));
    expect(appleSettingsLine(renewing(), TODAY, false, BROWSER)).toBe("Free trial, then renews Wed 28 Oct");
    expect(appleSettingsLine(cancelled(), TODAY, false, BROWSER)).toBe("Free trial, ends Wed 28 Oct");
    expect(settingsLine(cancelled(), TODAY, false, BROWSER)).toBe("Free trial, ends Wed 28 Oct");
    expect(appSettingsLine(renewing(), TODAY, false, BROWSER)).toBe("Free trial, then renews Wed 28 Oct");
    expect(appCardLabel(renewing(), TODAY, false, BROWSER)).toBe("Premium plan. Free trial, then renews Wed 28 Oct. Billed by Apple. Manage plan.");
  });

  it("unset (17 Dec: v2 is the 1.0.0 shell's sheet): every app shell says the trial", () => {
    for (const shell of [SHELL_1_0, SHELL_1_0_1]) {
      expect(applePlanWords(renewing(), TODAY, true, shell)?.title).toBe("Free trial, then renews Wed 28 Oct");
      expect(appleSettingsLine(cancelled(), TODAY, true, shell)).toBe("Free trial, ends Wed 28 Oct");
    }
    // A caller that never says where it draws: v1's words, as before.
    expect(applePlanWords(renewing(), TODAY)?.title).toBe("Renews 28 Oct");
  });

  it("renewing and cancelled, in a build rolled back to v1 (off): v1's lines, word for word, in every shell", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_PAYWALL_V2", "off");
    vi.resetModules();
    const m = await import("./plan-view");
    const r = m.planView(PAID_PROFILE, null, TODAY, trialRow());
    const c = m.planView(PAID_PROFILE, null, TODAY, trialRow({ auto_renew: false, cancelled_in_trial_at: iso(2026, 10, 23) }));
    for (const [v, title, row] of [
      [r, "Renews 28 Oct", "Billed by Apple, renews 28 Oct"],
      [c, "Premium until 28 Oct", "Ends 28 Oct"],
    ] as const) {
      for (const shell of [SHELL_1_0, SHELL_1_0_1]) {
        expect(m.applePlanWords(v, TODAY, true, shell)?.title).toBe(title);
        expect(m.appleSettingsLine(v, TODAY, true, shell)).toBe(row);
      }
      // A caller that never says where it draws: v1's, the same.
      expect(m.applePlanWords(v, TODAY)).toEqual(m.applePlanWords(v, TODAY, true, SHELL_1_0));
      expect(m.appSettingsLine(v, TODAY)).toBe(row);
      expect(m.settingsLine(v, TODAY)).toBe(row);
      expect(m.appCardLabel(v, TODAY)).toBe(m.appCardLabel(v, TODAY, true, SHELL_1_0));
    }
  });

  it("an App Store plan says its own period where no date stands (lib/premium-plans.ts), never a month alone", () => {
    const at = (product_id: string, over: Partial<AppleRow> = {}) => planView(PAID_PROFILE, null, TODAY, trialRow({ in_trial: false, product_id, ...over }));
    const Y = "com.speakethos.app.premium.yearly";
    const W = "com.speakethos.app.premium.weekly";
    const M = "com.speakethos.app.premium.monthly";
    expect(at(Y).apple?.period).toBe("year");
    expect(at(W).apple?.period).toBe("week");
    expect(at(M).apple?.period).toBe("month");
    expect(appPlanPeriod(at(Y))).toBe("Yearly");
    expect(appPlanPeriod(at(W))).toBe("Weekly");
    expect(appPlanPeriod(at(M))).toBe("Monthly");
    // Billed by Apple with no row: no period to say, so none.
    expect(appPlanPeriod(billedByApple())).toBeNull();
    // With no date, the words follow the plan.
    const undated = (id: string, auto_renew: boolean) => {
      const v = at(id, { auto_renew });
      return { ...v, apple: v.apple ? { ...v.apple, until: null } : null };
    };
    expect(applePlanWords(undated(Y, true), TODAY)?.title).toBe("Renews yearly");
    expect(applePlanWords(undated(W, true), TODAY)?.title).toBe("Renews weekly");
    expect(applePlanWords(undated(Y, false), TODAY)?.title).toBe("Premium until the paid year ends");
    expect(appleSettingsLine(undated(Y, false), TODAY)).toBe("Ends with the paid year");
    expect(appleSettingsLine(undated(W, false), TODAY)).toBe("Ends with the paid week");
    const none = { ...billedByApple(), apple: { state: "renews" as const, until: null } };
    expect(applePlanWords(none, TODAY)?.title).toBe("Renews automatically");
  });

  it("all four in a build with new-shell: 1.0.1 says the trial, 1.0 keeps v1's; with all, every shell says it", async () => {
    const load = async (mode: string) => {
      vi.stubEnv("NEXT_PUBLIC_APP_PAYWALL_V2", mode);
      vi.resetModules();
      return import("./plan-view");
    };
    const m = await load("new-shell");
    const r = m.planView(PAID_PROFILE, null, TODAY, trialRow());
    const c = m.planView(PAID_PROFILE, null, TODAY, trialRow({ auto_renew: false }));
    expect(m.applePlanWords(r, TODAY, true, SHELL_1_0_1)?.title).toBe("Free trial, then renews Wed 28 Oct");
    expect(m.applePlanWords(c, TODAY, true, SHELL_1_0_1)?.title).toBe("Free trial, ends Wed 28 Oct");
    expect(m.appleSettingsLine(r, TODAY, true, SHELL_1_0_1)).toBe("Free trial, then renews Wed 28 Oct");
    expect(m.applePlanWords(r, TODAY, true, SHELL_1_0)?.title).toBe("Renews 28 Oct");
    expect(m.applePlanWords(c, TODAY, true, SHELL_1_0)?.title).toBe("Premium until 28 Oct");
    expect(m.appleSettingsLine(c, TODAY, true, SHELL_1_0)).toBe("Ends 28 Oct");

    const all = await load("all");
    const ra = all.planView(PAID_PROFILE, null, TODAY, trialRow());
    expect(all.applePlanWords(ra, TODAY, true, SHELL_1_0)?.title).toBe("Free trial, then renews Wed 28 Oct");
  });

  it("a Sandbox trial (TestFlight, App Review) draws the customer's end it is handed, never Apple's 3 minutes (#779)", () => {
    // Bought at 9:28 today; Apple's Sandbox end is 3 minutes later.
    const APPLES = new Date(2026, 9, 25, 9, 31).toISOString();
    const sandboxRow = trialRow({ environment: "Sandbox", trial_started_at: new Date(2026, 9, 25, 9, 28).toISOString(), expires_at: APPLES });
    const customers = new Date(END);
    // Handed the customer's end: the trial lines and their date, marked Sandbox for the reminder's re-check.
    const v = planView(PAID_PROFILE, null, TODAY, sandboxRow, customers);
    expect(v.apple).toEqual({ state: "renews", until: customers, trial: true, sandbox: true, period: "month" });
    expect(applePlanWords(v, TODAY, false, BROWSER)?.title).toBe("Free trial, then renews Wed 28 Oct");
    expect(appleSettingsLine(v, TODAY, false, BROWSER)).toBe("Free trial, then renews Wed 28 Oct");
    // Not handed one (no StoreKit period yet, or none at all): Apple's own end, as before.
    expect(planView(PAID_PROFILE, null, TODAY, sandboxRow).apple).toEqual({ state: "renews", until: new Date(APPLES), trial: true, period: "month" });
    // A row that is no trial never takes it.
    expect(planView(PAID_PROFILE, null, TODAY, trialRow({ environment: "Sandbox", in_trial: false }), customers).apple).toEqual({ state: "renews", until: new Date(END), period: "month" });
    // The status is still Apple's: a Sandbox row past its own end draws as ended, whatever it is handed.
    expect(planView(FREE_PROFILE, null, TODAY, trialRow({ environment: "Sandbox", expires_at: iso(2026, 10, 24) }), customers).kind).toBe("ended");
  });

  it("a plan that is no trial reads as before everywhere, the trial's words in none of them", () => {
    const paid = planView(PAID_PROFILE, null, TODAY, trialRow({ in_trial: false }));
    expect(applePlanWords(paid, TODAY, false, BROWSER)?.title).toBe("Renews 28 Oct");
    expect(appleSettingsLine(paid, TODAY, true, SHELL_1_0_1)).toBe("Billed by Apple, renews 28 Oct");
  });

  it("keeps COPY-RULES: no em dash, no full stop on a title, no banned word, no price", () => {
    const all = [renewing(), cancelled()].flatMap((v) => {
      const w = applePlanWords(v, TODAY, false, BROWSER);
      return [w?.title ?? "", w?.line ?? "", appleSettingsLine(v, TODAY, false, BROWSER) ?? ""];
    });
    expect(all.filter((x) => x.includes("\u2014"))).toEqual([]);
    expect(all.filter((x) => gymWord(x) !== null || /A\$|\d\.\d\d|NaN|undefined|null/.test(x))).toEqual([]);
    expect([TRIAL_PLAN_COPY.renews("Wed 28 Oct"), TRIAL_PLAN_COPY.ends("Wed 28 Oct")].filter((t) => t.endsWith("."))).toEqual([]);
  });

  it("dates the trial's end with its year past 300 days, as every plan date does", () => {
    expect(dayAndDate(d(2027, 12, 1), TODAY)).toBe("Wed 1 Dec 2027");
  });
});
