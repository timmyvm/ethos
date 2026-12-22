import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/* The spine's reads, held or failing, per test (plan 4.2's failed read). */
const spineRead = vi.hoisted(() => ({ held: null as { created_at: string }[] | null, fetch: (): Promise<{ created_at: string }[]> => Promise.resolve([]) }));
/* The plan's two reads, per test: the billing row (Stripe) and the App Store row (#792). */
const planRead = vi.hoisted(() => ({
  profile: (): Promise<unknown> => Promise.resolve(null),
  billing: (): Promise<unknown> => Promise.resolve(null),
  apple: (): Promise<unknown> => Promise.resolve(null),
}));
vi.mock("./client-data", () => ({
  heldSpine: () => spineRead.held,
  fetchRepSpine: () => spineRead.fetch(),
  fetchProfile: () => planRead.profile(),
  fetchBilling: () => planRead.billing(),
  fetchApplePlan: () => planRead.apple(),
}));

import { FREE_DAYS } from "./allowance-copy";
import { GAMES } from "./games";
import { READ_TIMEOUT_MS } from "./load";
import { DAILY_GRANT } from "./metering";
import {
  CODE_CANCEL_ANSWER,
  DECLINED_ENDING_CANCEL_ANSWER,
  ENDING_CANCEL_ANSWER,
  FAQ,
  NATIVE_CANCEL_ANSWER,
  NATIVE_CANCEL_ANSWER_TRIAL,
  SETTLING_CANCEL_ANSWER,
  WEB_CANCEL_ANSWER,
} from "@/content/settings-help";
import { appConfirmBody, appPlanWords, appSettingsLine, billedByApple, DECLINED_CANCEL, declinedEndingLine, PENDING_LINE, planView, settingsLine, settledPlan, SETTLING_ROW, type PlanView } from "./plan-view";
import type { AppleRow, BillingRow, ProfileRow } from "./client-data";
import { APPLE_STATUS, PREMIUM_BACKSTOP_MS, appleStatusAt } from "./apple-plan";
import {
  BUSY_WINDOW_DAYS,
  CANCEL_ANSWER,
  cancelAnswer,
  CANCEL_PATH,
  MONEY_COPY,
  MONEY_KEPT_HELP,
  MONEY_LINES,
  MONEY_REFUSED_HELP,
  buyFailedLine,
  SHEET_V2_COPY,
  emailUsParts,
  busyDays,
  busySince,
  cancelByLine,
  cancelWayOf,
  forgetAnswer,
  headlineFor,
  helpCancelAnswer,
  readHelpPlan,
  type HelpPlan,
  heldSpineFacts,
  benefitLines,
  readBusy,
  readSpineFacts,
  periodOfProduct,
  perMonthLine,
  planTerms,
  priceLike,
  reminderSetLine,
  saveLine,
  premiumSourceOf,
  readPremiumWay,
  sheetCancelAnswer,
  sheetRefundAnswer,
  sheetDates,
  spineFacts,
  timelineSteps,
  trialTap,
  trialWords,
  worthAnswer,
  yearlySaving,
  youreInFor,
} from "./paywall-v2-copy";
import type { TrialFacts } from "./native-store";
import { shortDate } from "./plan-view";

afterEach(() => {
  spineRead.held = null;
  spineRead.fetch = () => Promise.resolve([]);
  planRead.profile = () => Promise.resolve(null);
  planRead.billing = () => Promise.resolve(null);
  planRead.apple = () => Promise.resolve(null);
});

/** Noon on a local day, as the phone reads it. */
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

/**
 * The clock held at `day` for each test in the describe that calls it
 * (#812). readHelpPlan and readPremiumWay read `new Date()`, and the
 * fixtures here are dated against TODAY: on the real clock the App Store
 * row "a week from today" ended on 23 Dec 2026, and from its backstop's
 * end, three days on, these tests failed. Date alone: timers stay real,
 * so the reads' ceilings run as they do. A test that fakes the timers
 * takes this down first and starts its own clock at `day`.
 */
function pinClock(day: Date) {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(day);
  });
  afterEach(() => {
    vi.useRealTimers();
  });
}

const NOW = at(2026, 12, 16, 10);
const rows = (dates: Date[]) => dates.map((d) => ({ created_at: d.toISOString() }));

describe("the headline (Charles Liu's four tests, 18 Dec)", () => {
  it("with no opener's own, it says what Premium does, the same for a new account and an old one: never a stat", () => {
    expect(headlineFor({})).toBe("Every recording scored, every day");
    expect(headlineFor({ opener: null })).toBe(SHEET_V2_COPY.headline);
    expect(SHEET_V2_COPY.headline).not.toMatch(/\d/);
  });

  it("an opener's own headline wins", () => {
    expect(headlineFor({ opener: "Your whole Log" })).toBe("Your whole Log");
  });

  it("is about five words, a title with no full stop, and never sells the trial (the billed price outranks every trial word, 3.1.2)", () => {
    const h = headlineFor({});
    expect(h.split(/\s+/).length).toBeLessThanOrEqual(6);
    expect(h).not.toMatch(/\.\s*$/);
    expect(h).not.toMatch(/free|trial|week/i);
  });

  it("stands over the free plan's allowance, so the unlock reads against what free keeps (the review of 18 Dec)", () => {
    expect(SHEET_V2_COPY.allowance).toBe(`Free plan: ${DAILY_GRANT} a day`);
    expect(SHEET_V2_COPY.allowance).not.toMatch(/trial|\.$/i);
  });
});

describe("what Premium adds: three short lines (plan 3.2, 4.2; 18 Dec)", () => {
  const keys = (spine: Parameters<typeof benefitLines>[0]) => benefitLines(spine, NOW).map((b) => b.key);

  it("is three lines: the Log, the games and the boss", () => {
    expect(keys(null)).toEqual(["log", "games", "boss"]);
    expect(benefitLines(null, NOW).map((b) => b.text)).toEqual([
      "Your whole Log, from day one",
      "Speed rush, Interview, more Hostile Q&A",
      "Any Weekly boss topic, any time",
    ]);
  });

  it("names what the games line opens: the two Premium games by their own names, and more Hostile Q&A, never unlimited (30 a day)", () => {
    const games = benefitLines(null, NOW)[1].text;
    for (const g of GAMES.filter((x) => x.premium)) expect(games).toContain(g.name);
    expect(games).toMatch(/\bmore Hostile Q&A$/);
    expect(games).not.toMatch(/unlimited|every game/i);
  });

  it("a first recording outside the free Log's days says how many recordings the whole Log holds", () => {
    expect(benefitLines(spineFacts(rows([at(2026, 11, 12), at(2026, 12, 15)])), NOW)[0].text).toBe("Your whole Log, all 2 recordings");
    const many = spineFacts(rows(Array.from({ length: 22 }, (_, i) => at(2026, 11, 22 + i))));
    expect(benefitLines(many, NOW)[0].text).toBe("Your whole Log, all 22 recordings");
  });

  it("inside the free Log's days, one recording, none, or a failed read: no figure of theirs", () => {
    const plain = "Your whole Log, from day one";
    expect(benefitLines(spineFacts(rows([at(2026, 12, 12), at(2026, 12, 15)])), NOW)[0].text).toBe(plain);
    expect(benefitLines(spineFacts(rows([at(2026, 10, 1)])), NOW)[0].text).toBe(plain);
    expect(benefitLines(spineFacts([]), NOW)[0].text).toBe(plain);
    expect(benefitLines(null, NOW)[0].text).toBe(plain);
  });

  it("cuts where the Log cuts: 7 times 24 hours back from now", () => {
    const edge = new Date(NOW.getTime() - FREE_DAYS * 86_400_000);
    const two = (first: Date) => spineFacts(rows([first, at(2026, 12, 15)]));
    expect(benefitLines(two(new Date(edge.getTime() + 60_000)), NOW)[0].text).toMatch(/from day one/);
    expect(benefitLines(two(new Date(edge.getTime() - 60_000)), NOW)[0].text).toBe("Your whole Log, all 2 recordings");
  });

  it("each line holds one line on a phone: six words at most, no full stop, no trial word", () => {
    for (const spine of [null, spineFacts(rows([at(2026, 1, 1), at(2026, 12, 1)]))]) {
      for (const { text } of benefitLines(spine, NOW)) {
        expect(text.split(/\s+/).length, text).toBeLessThanOrEqual(6);
        expect(text).not.toMatch(/\.$/);
        expect(text).not.toMatch(/free|trial/i);
      }
    }
  });
});

describe("the spine's reads", () => {
  it("takes the spine this visit holds, without a read", async () => {
    spineRead.held = rows([at(2026, 12, 1), at(2026, 12, 2)]);
    spineRead.fetch = () => Promise.reject(new Error("never asked"));
    expect(heldSpineFacts()?.n).toBe(2);
    expect((await readSpineFacts())?.n).toBe(2);
  });

  it("is null, never 0, when nothing is held and the read fails", async () => {
    expect(heldSpineFacts()).toBeNull();
    spineRead.fetch = () => Promise.reject(new Error("refused"));
    expect(await readSpineFacts()).toBeNull();
  });
});

describe("busy days (plan 4.2)", () => {
  const take = (d: Date, capped: boolean) => ({ created_at: d.toISOString(), capped });

  it("a day with 5 takes and none capped is 0", () => {
    expect(busyDays([1, 2, 3, 4, 5].map((h) => take(at(2026, 12, 15, h + 8), false)), NOW)).toBe(0);
  });

  it("a day with one capped take is 1, and two capped takes on one day are still 1", () => {
    expect(busyDays([take(at(2026, 12, 15, 9), false), take(at(2026, 12, 15, 10), true)], NOW)).toBe(1);
    expect(busyDays([take(at(2026, 12, 15, 10), true), take(at(2026, 12, 15, 11), true)], NOW)).toBe(1);
  });

  it("counts distinct local days inside the last 14, today included", () => {
    const inside = [take(at(2026, 12, 16, 9), true), take(at(2026, 12, 10), true), take(busySince(NOW), true)];
    const outside = [take(new Date(busySince(NOW).getTime() - 1), true), take(at(2026, 11, 1), true)];
    expect(busyDays([...inside, ...outside], NOW)).toBe(3);
    expect(busySince(NOW)).toEqual(new Date(2026, 11, 3));
    expect(BUSY_WINDOW_DAYS).toBe(14);
  });

  it("only `capped: true` counts: a stored marker, never inferred", () => {
    expect(busyDays([{ created_at: at(2026, 12, 15).toISOString(), capped: "true" }, { created_at: at(2026, 12, 14).toISOString() }], NOW)).toBe(0);
  });

  it("a read with no backend is unknown, never 0", async () => {
    expect(await readBusy(NOW)).toBeNull();
  });
});

describe("Is it worth it?", () => {
  it("busy 1 or more says their own days", () => {
    expect(worthAnswer({ busy: 4, trial: "7 days", cancelBy: "Tue 22 Dec" })).toBe(
      `On 4 of your last 14 days you went past the free ${DAILY_GRANT} scored recordings.`
    );
  });

  it("busy 0, or a failed read, with a trial: its cancel-by date, and no length to outrun it", () => {
    // The cancel-by date comes about two days before the trial's end, so
    // "use it for 7 days, then decide by" that date said two things at once.
    const want = "Use it the way you practise now, then decide by Mon 21 Dec. Your recordings stay on your account either way.";
    expect(worthAnswer({ busy: 0, trial: "7 days", cancelBy: "Mon 21 Dec" })).toBe(want);
    expect(worthAnswer({ busy: null, trial: "7 days", cancelBy: "Mon 21 Dec" })).toBe(want);
    expect(worthAnswer({ busy: 0, trial: "7 days", cancelBy: "Mon 21 Dec" })).not.toMatch(/\d+ days?\b.*decide by/);
  });

  it("a trial with no cancel-by date to say (a purchase still out) is the no-trial answer", () => {
    expect(worthAnswer({ busy: 0, trial: "7 days", cancelBy: null })).toBe(worthAnswer({ busy: 0, trial: null, cancelBy: null }));
  });

  it("busy 0, or a failed read, with no trial: what free keeps, from the meter's and the Log's own numbers", () => {
    const want = `Free keeps ${DAILY_GRANT} scored recordings a day and the last ${FREE_DAYS} days of your Log. The list above is what Premium adds.`;
    expect(worthAnswer({ busy: 0, trial: null, cancelBy: null })).toBe(want);
    expect(worthAnswer({ busy: null, trial: null, cancelBy: null })).toBe(want);
    expect(want).toBe("Free keeps 3 scored recordings a day and the last 7 days of your Log. The list above is what Premium adds.");
  });
});

describe("the trial's words (plan 3.2; Timothy, 17 Dec)", () => {
  it("says the length in words, whole weeks as weeks", () => {
    expect(trialWords({ unit: "day", count: 14 })).toBe("2 weeks");
    expect(trialWords({ unit: "day", count: 7 })).toBe("1 week");
    expect(trialWords({ unit: "day", count: 3 })).toBe("3 days");
    expect(trialWords({ unit: "month", count: 1 })).toBe("1 month");
    expect(trialWords({ unit: "year", count: 1 })).toBe("1 year");
  });

  it("the tap: Start 2-week free trial, its length StoreKit's", () => {
    expect(trialTap({ unit: "day", count: 14 })).toBe("Start 2-week free trial");
    expect(trialTap({ unit: "day", count: 7 })).toBe("Start 1-week free trial");
    expect(trialTap({ unit: "day", count: 3 })).toBe("Start 3-day free trial");
    expect(trialTap({ unit: "month", count: 1 })).toBe("Start 1-month free trial");
  });

  it("the terms under the tap (3.1.2): the trial and what it renews into, the plan's price and period, auto-renewal, where to cancel", () => {
    expect(planTerms({ trial: "2 weeks", price: "A$79.99", period: "year" })).toBe(
      "2 weeks free, then A$79.99 a year. Renews automatically until you cancel in Settings, Plan."
    );
    expect(planTerms({ trial: null, price: "A$12.99", period: "month" })).toBe(
      "A$12.99 a month. Renews automatically until you cancel in Settings, Plan."
    );
    expect(planTerms({ trial: null, price: "A$4.99", period: "week" })).toBe(
      "A$4.99 a week. Renews automatically until you cancel in Settings, Plan."
    );
    expect(planTerms({ trial: null, price: "A$4.99", period: "week" })).not.toMatch(/free|trial/i);
  });

  it("the cancel-by line and the reminder's confirmation", () => {
    expect(cancelByLine("Sat 19 Dec")).toBe("Cancel by Sat 19 Dec and it stays free.");
    expect(reminderSetLine("Sat 19 Dec", "9 am")).toBe("Reminder set for Sat 19 Dec, 9 am.");
  });

  it("the reassurance over the tap while a trial is offered: nothing is charged at the purchase, so none is due now", () => {
    expect(SHEET_V2_COPY.noPaymentNow).toBe("No payment due now");
  });

  it("What if I forget to cancel? by what the phone can do, the reminder booked by itself, the cancel path always whole", () => {
    expect(CANCEL_PATH).toBe("Settings, Plan, Manage plan, then Manage subscription");
    expect(forgetAnswer("Sat 19 Dec", "granted", "9 am")).toBe(
      "Ethos reminds you at 9 am on Sat 19 Dec. To cancel: Settings, Plan, Manage plan, then Manage subscription."
    );
    expect(forgetAnswer("Sat 19 Dec", "prompt", "9 am")).toBe(
      "Once you start, Ethos asks to send you notifications, then reminds you at 9 am on Sat 19 Dec. To cancel: Settings, Plan, Manage plan, then Manage subscription."
    );
    expect(forgetAnswer("Sat 19 Dec", "denied", "9 am")).toBe(
      "Notifications are off for Ethos on this phone, so keep the date: cancel by Sat 19 Dec in Settings, Plan, Manage plan, then Manage subscription."
    );
    expect(forgetAnswer("Sat 19 Dec", "absent", "9 am")).toBe("Keep the date: cancel by Sat 19 Dec in Settings, Plan, Manage plan, then Manage subscription.");
  });

  it("How do I cancel? is Help's own answer", () => {
    expect(CANCEL_ANSWER).toBe(NATIVE_CANCEL_ANSWER);
    expect(cancelAnswer(false)).toBe(NATIVE_CANCEL_ANSWER);
  });

  it("How do I cancel? never says a month alone: three plans, a week, a month or a year", () => {
    expect(cancelAnswer(true)).toBe(NATIVE_CANCEL_ANSWER_TRIAL);
    expect(cancelAnswer(true)).not.toMatch(/the month you paid for/);
    expect(cancelAnswer(false)).toMatch(/week, month or year you paid for\.$/);
    expect(cancelAnswer(true)).toMatch(/^Settings, Plan, Manage plan, then Manage subscription/);
  });

  const STEP = { cancelDay: 12, cancelBy: "Tue 29 Dec", endDay: 14, endShort: "Thu 31 Dec", price: "A$79.99" };

  it("the timeline in Timothy's three lines, one short line a step: Today full access, Day 12 we remind you, Day 14 you pay the plan's price", () => {
    expect(timelineSteps({ ...STEP, reach: "granted" })).toEqual([
      { key: "start", when: "Today", what: "Full access" },
      { key: "cancel", when: "Day 12, Tue 29 Dec", what: "We remind you" },
      { key: "charge", when: "Day 14, Thu 31 Dec", what: "You pay A$79.99" },
    ]);
  });

  it("the reminder named as it will be: one iOS hasn't been asked for yet is a reminder we can send; the date to keep where nothing can ring", () => {
    expect(timelineSteps({ ...STEP, reach: "prompt" })[1].what).toBe("We can remind you");
    expect(timelineSteps({ ...STEP, reach: "denied" })[1].what).toBe("Notifications are off. Cancel by then and it stays free");
    expect(timelineSteps({ ...STEP, reach: "absent" })[1].what).toBe("Cancel by then and it stays free");
  });

  it("where a reminder can ring, each step holds one line beside its day: four words at most", () => {
    for (const reach of ["granted", "prompt"] as const) {
      for (const s of timelineSteps({ ...STEP, reach })) expect(s.what.split(/\s+/).length, s.what).toBeLessThanOrEqual(4);
    }
  });

  it("the days are the ones handed in (lib/trial.ts trialDay): 11 when the cancel-by date comes a day early", () => {
    expect(timelineSteps({ ...STEP, cancelDay: 11, cancelBy: "Mon 28 Dec", reach: "granted" })[1].when).toBe("Day 11, Mon 28 Dec");
  });

  it("the timeline never calls the cancel-by date the last safe day: Apple's own limit is 24 hours before the end, a day or more later", () => {
    for (const reach of ["granted", "prompt", "denied", "absent"] as const) {
      const words = timelineSteps({ ...STEP, reach })
        .map((s) => s.what)
        .join(" ");
      expect(words).not.toMatch(/last day|last safe|final day/i);
    }
  });

  it("the only price in the timeline is the plan's, on the day it is charged", () => {
    const steps = timelineSteps({ ...STEP, reach: "granted" });
    expect(steps[0].what + steps[1].what).not.toMatch(/[$€£¥]|\d/);
    expect(steps[2].what).toBe("You pay A$79.99");
    // Apple takes the payment, not Ethos (3.1.1): the step never says "we charge".
    expect(steps[2].what).not.toMatch(/\bwe charge\b/i);
  });
});

describe("the three plans' prices (StoreKit's, never ours)", () => {
  const AU = { yearly: { price: 79.99, displayPrice: "A$79.99", currencyCode: "AUD" }, monthly: { price: 12.99, displayPrice: "A$12.99", currencyCode: "AUD" } };

  it("Yearly saves 48% against twelve months of Monthly, rounded down", () => {
    expect(yearlySaving(AU.yearly, AU.monthly)).toBe(48);
    expect(saveLine(48)).toBe("Save 48%");
    expect(yearlySaving({ price: 49.99, currencyCode: "USD" }, { price: 9.99, currencyCode: "USD" })).toBe(58);
  });

  it("no saving said unless both prices are known, in one currency, and it saves", () => {
    expect(yearlySaving(AU.yearly, null)).toBeNull();
    expect(yearlySaving(null, AU.monthly)).toBeNull();
    expect(yearlySaving(AU.yearly, { price: 12.99, currencyCode: "USD" })).toBeNull();
    expect(yearlySaving(AU.yearly, { price: 0, currencyCode: "AUD" })).toBeNull();
    expect(yearlySaving({ price: 200, currencyCode: "AUD" }, AU.monthly)).toBeNull();
  });

  it("Yearly a month, in StoreKit's own format", () => {
    expect(perMonthLine(AU.yearly)).toBe("A$6.67 a month");
    expect(perMonthLine({ price: 49.99, displayPrice: "US$49.99" })).toBe("US$4.17 a month");
    expect(perMonthLine({ price: 0, displayPrice: "A$0.00" })).toBeNull();
  });

  it("follows the template's symbol, place, decimal mark and grouping", () => {
    expect(priceLike("79,99 €", 79.99 / 12)).toBe("6,67 €");
    expect(priceLike("¥12,000", 1000)).toBe("¥1,000");
    expect(priceLike("¥1200", 100)).toBe("¥100");
    expect(priceLike("CHF 99.00", 8.25)).toBe("CHF 8.25");
    expect(priceLike("free", 1)).toBeNull();
  });

  it("a product's period from its id first, then StoreKit's, then a month", () => {
    expect(periodOfProduct({ id: "com.speakethos.app.premium.yearly", period: "P1M" })).toBe("year");
    expect(periodOfProduct({ id: "com.speakethos.app.premium.weekly", period: null })).toBe("week");
    expect(periodOfProduct({ id: "other", period: "P1Y" })).toBe("year");
    expect(periodOfProduct({ id: "other", period: null })).toBe("month");
  });
});

describe("which states say the trial's dates", () => {
  const DATES = { cancelBy: "Mon 21 Dec", endShort: "Wed 23 Dec" };

  it("only while the sheet can still sell the trial: the sell shelf, or the account ask on the way to it", () => {
    expect(sheetDates({ kind: "sell", outstanding: false, ...DATES })).toEqual(DATES);
    expect(sheetDates({ kind: "account", outstanding: false, ...DATES })).toEqual(DATES);
  });

  it("never with Premium already on, another account's plan, or once a purchase is made: nothing there starts a trial", () => {
    for (const kind of ["have", "other", "inTrial", "inPaid"] as const) {
      expect(sheetDates({ kind, outstanding: false, ...DATES }), kind).toBeNull();
    }
  });

  it("never while a purchase is out (#775), or with no date to say", () => {
    expect(sheetDates({ kind: "sell", outstanding: true, ...DATES })).toBeNull();
    expect(sheetDates({ kind: "sell", outstanding: false, cancelBy: null, endShort: "Wed 23 Dec" })).toBeNull();
    expect(sheetDates({ kind: "sell", outstanding: false, cancelBy: "Mon 21 Dec", endShort: null })).toBeNull();
  });

  it("Premium already on: the no-trial worth answer", () => {
    const have = sheetDates({ kind: "have", outstanding: false, ...DATES });
    expect(worthAnswer({ busy: 0, trial: "7 days", cancelBy: have?.cancelBy ?? null })).toBe(worthAnswer({ busy: 0, trial: null, cancelBy: null }));
  });

  it("elsewhere How do I cancel? follows the shelf: the trial's words under a trial shelf, v1's otherwise", () => {
    expect(sheetCancelAnswer("sell", true)).toBe(NATIVE_CANCEL_ANSWER_TRIAL);
    expect(sheetCancelAnswer("sell", false)).toBe(NATIVE_CANCEL_ANSWER);
    expect(sheetCancelAnswer("other", false)).toBe(NATIVE_CANCEL_ANSWER);
  });
});

/*
 * "How do I cancel?" with Premium already on (#792): Premium may be an App
 * Store plan, a plan bought on the web (Stripe) or a code, and only the
 * first is cancelled in Apple's subscriptions. The answer follows where
 * it came from, in Help's own words for that source, and the question is
 * left out where there is nothing to cancel.
 */
describe("How do I cancel? with Premium already on, by where Premium came from", () => {
  const TODAY = new Date(2026, 11, 16, 10);
  pinClock(TODAY);
  const ON: ProfileRow = { display_name: "Tim", premium: true, premium_until: null, equipped_pose: null };
  const STRIPE: BillingRow = {
    status: "active",
    ladder_month: 3,
    price_cents: 1099,
    next_price_cents: 999,
    current_period_end: new Date(2026, 11, 30).toISOString(),
    cancel_at_period_end: false,
  };
  const APPLE: AppleRow = {
    original_transaction_id: "2000000999000001",
    product_id: "com.speakethos.app.premium.monthly",
    environment: "Production",
    status: 1,
    expires_at: new Date(2026, 11, 23).toISOString(),
    grace_until: null,
    auto_renew: true,
    billing_retry: false,
    revoked_at: null,
    updated_at: TODAY.toISOString(),
    in_trial: true,
    trial_started_at: TODAY.toISOString(),
    cancelled_in_trial_at: null,
  };

  it("an App Store plan: Help's App Store answer in its trial words, true of a trial and a paid month", () => {
    const way = cancelWayOf(planView(ON, null, TODAY, APPLE));
    expect(way).toBe("apple");
    expect(sheetCancelAnswer("have", false, way)).toBe(NATIVE_CANCEL_ANSWER_TRIAL);
    expect(sheetCancelAnswer("have", true, way)).toBe(NATIVE_CANCEL_ANSWER_TRIAL);
    // Apple wrote Premium and its row couldn't be read: still Apple's.
    expect(cancelWayOf(planView(ON, null, TODAY, "billed"))).toBe("apple");
  });

  it("a plan bought on the web: Help's own web answer, Manage plan's Cancel plan, which the app offers for it", () => {
    const help = FAQ.find((f) => f.q === "How do I cancel Premium?")?.a;
    expect(WEB_CANCEL_ANSWER).toBe(help);
    for (const billing of [STRIPE, { ...STRIPE, ladder_month: 9 }]) {
      const way = cancelWayOf(planView(ON, billing, TODAY, null));
      expect(way, String(billing.ladder_month)).toBe("web");
      expect(sheetCancelAnswer("have", true, way)).toBe(WEB_CANCEL_ANSWER);
    }
    expect(WEB_CANCEL_ANSWER).not.toMatch(/Apple|Manage subscription/);
  });

  it("a web plan whose renewal was declined: Cancel plan ends it now and cancels the declined charge, as its confirm says, never 'the month you paid for'", () => {
    for (const status of ["past_due", "unpaid"]) {
      const view = planView(ON, { ...STRIPE, status }, TODAY, null);
      const way = cancelWayOf(view);
      expect(way, status).toBe("declined");
      const answer = sheetCancelAnswer("have", true, way);
      expect(answer).toBe(`Settings, Plan, Manage plan, then Cancel plan. ${DECLINED_CANCEL}`);
      // The manage sheet's confirm says the same before the tap (lib/plan-view.ts appConfirmBody).
      expect(answer).toContain(appConfirmBody(view, TODAY));
      expect(answer).not.toMatch(/the month you paid for|runs to|Apple|Manage subscription/);
    }
  });

  it("a code, a plan already set to end, or a source that couldn't be read: nothing true to answer, so the question is left out", () => {
    expect(cancelWayOf(planView(ON, null, TODAY, null))).toBeNull(); // a code
    expect(cancelWayOf(planView(ON, { ...STRIPE, cancel_at_period_end: true }, TODAY, null))).toBeNull();
    expect(cancelWayOf(planView(ON, null, TODAY, { ...APPLE, auto_renew: false }))).toBeNull();
    expect(cancelWayOf(planView(ON, undefined, TODAY, undefined))).toBeNull();
    expect(sheetCancelAnswer("have", true, null)).toBeNull();
    expect(sheetCancelAnswer("have", false, null)).toBeNull();
  });

  it("never says Apple's subscriptions for Premium that Apple doesn't bill", () => {
    for (const way of ["web", "declined", null] as const) {
      expect(sheetCancelAnswer("have", true, way) ?? "").not.toMatch(/Apple|Manage subscription/);
    }
  });

  it("reads the source from the billing row and the App Store row, as Settings, Plan does", async () => {
    planRead.billing = () => Promise.resolve(STRIPE);
    expect(await readPremiumWay(ON)).toEqual({ source: "web", cancel: "web" });
    planRead.billing = () => Promise.resolve({ ...STRIPE, status: "past_due" });
    expect(await readPremiumWay(ON)).toEqual({ source: "web", cancel: "declined" });
    planRead.billing = () => Promise.resolve(null);
    planRead.apple = () => Promise.resolve(APPLE);
    expect(await readPremiumWay(ON)).toEqual({ source: "apple", cancel: "apple" });
    planRead.apple = () => Promise.resolve(null);
    expect(await readPremiumWay(ON)).toEqual({ source: null, cancel: null });
    // A read that fails is a source unknown: left out, never a guess.
    planRead.billing = () => Promise.reject(new Error("offline"));
    planRead.apple = () => Promise.resolve(APPLE);
    expect(await readPremiumWay(ON)).toEqual({ source: null, cancel: null });
  });
});

/*
 * Help's "How do I cancel Premium?" (#800): the same question as the have
 * shelf's, so the same answer by where Premium came from, in the app and
 * on the web. Before, Help answered by shell: Apple's subscriptions to
 * every phone, Cancel plan to every browser, whatever the account held.
 */
describe("Help's How do I cancel Premium? by where Premium came from", () => {
  const TODAY = new Date(2026, 11, 16, 10);
  pinClock(TODAY);
  const ON: ProfileRow = { display_name: "Tim", premium: true, premium_until: null, equipped_pose: null };
  const OFF: ProfileRow = { ...ON, premium: false };
  const STRIPE: BillingRow = {
    status: "active",
    ladder_month: 3,
    price_cents: 1099,
    next_price_cents: 999,
    current_period_end: new Date(2026, 11, 30).toISOString(),
    cancel_at_period_end: false,
  };
  const APPLE: AppleRow = {
    original_transaction_id: "2000000999000001",
    product_id: "com.speakethos.app.premium.monthly",
    environment: "Production",
    status: 1,
    expires_at: new Date(2026, 11, 23).toISOString(),
    grace_until: null,
    auto_renew: true,
    billing_retry: false,
    revoked_at: null,
    updated_at: TODAY.toISOString(),
    in_trial: false,
    trial_started_at: null,
    cancelled_in_trial_at: null,
  };
  const both = (view: HelpPlan) => [helpCancelAnswer(view, true), helpCancelAnswer(view, false)];

  it("an App Store plan: Apple's subscriptions, in words true of a trial and of the plan's own period, in the app and on the web", () => {
    const paid = (noun: string) => NATIVE_CANCEL_ANSWER_TRIAL.replace("A paid week, month or year runs to its end.", `A paid ${noun} runs to its end.`);
    for (const view of [planView(ON, null, TODAY, APPLE), planView(ON, null, TODAY, { ...APPLE, in_trial: true })]) {
      expect(both(view)).toEqual([paid("month"), paid("month")]);
    }
    expect(both(planView(ON, null, TODAY, { ...APPLE, product_id: "com.speakethos.app.premium.yearly" }))).toEqual([paid("year"), paid("year")]);
    expect(both(planView(ON, null, TODAY, { ...APPLE, product_id: "com.speakethos.app.premium.weekly" }))).toEqual([paid("week"), paid("week")]);
    expect(paid("year")).toBe(
      "Settings, Plan, Manage plan, then Manage subscription, which opens Apple's subscriptions. Cancel there. Cancelled in a free trial, Premium runs to the trial's last day. A paid year runs to its end."
    );
    // No row to name its period (Billed by Apple): all three, each true.
    expect(both(planView(ON, null, TODAY, "billed"))).toEqual([NATIVE_CANCEL_ANSWER_TRIAL, NATIVE_CANCEL_ANSWER_TRIAL]);
  });

  it("a plan bought on the web: Manage plan's Cancel plan, in the app too, never Apple's subscriptions", () => {
    for (const billing of [STRIPE, { ...STRIPE, ladder_month: 9 }]) {
      const view = planView(ON, billing, TODAY, null);
      expect(both(view)).toEqual([WEB_CANCEL_ANSWER, WEB_CANCEL_ANSWER]);
      expect(helpCancelAnswer(view, true)).not.toMatch(/Apple|Manage subscription/);
    }
  });

  it("a web plan whose renewal was declined: Cancel plan, and what its confirm says it does", () => {
    for (const status of ["past_due", "unpaid"]) {
      const view = planView(ON, { ...STRIPE, status }, TODAY, null);
      const answer = `Settings, Plan, Manage plan, then Cancel plan. ${DECLINED_CANCEL}`;
      expect(both(view), status).toEqual([answer, answer]);
      expect(answer).toContain(appConfirmBody(view, TODAY));
    }
  });

  it("no plan: a plan bought in the app is Apple's, one bought on the web is Stripe's, as Help said before", () => {
    for (const view of [planView(OFF, null, TODAY, null), planView(OFF, { ...STRIPE, status: "canceled" }, TODAY, null), planView(OFF, null, TODAY, { ...APPLE, expires_at: new Date(2026, 11, 1).toISOString() }), planView(null, null, TODAY, null)]) {
      expect(view.kind === "free" || view.kind === "ended", view.kind).toBe(true);
      expect(both(view), view.kind).toEqual([NATIVE_CANCEL_ANSWER_TRIAL, WEB_CANCEL_ANSWER]);
    }
  });

  /*
   * Where the have shelf leaves the question out, Help says what is true,
   * so the row it held while the plan was read always lands at its height
   * (#802, the sixth review's N6): a code is free and stays on, a plan
   * already set to end says so, a first payment pending says when Premium
   * switches on. A read that failed is the one null: Help offers it again.
   */
  it("a code, a plan set to end and a first payment pending each get a true line in both shells, and only a failed read gets none", () => {
    const code = planView(ON, null, TODAY, null);
    expect(code.kind).toBe("code");
    expect(both(code)).toEqual([CODE_CANCEL_ANSWER, CODE_CANCEL_ANSWER]);
    for (const view of [
      planView(ON, { ...STRIPE, cancel_at_period_end: true }, TODAY, null),
      planView(OFF, { ...STRIPE, status: "unpaid", cancel_at_period_end: true }, TODAY, null),
      planView(ON, null, TODAY, { ...APPLE, auto_renew: false }),
      planView(ON, null, TODAY, { ...APPLE, auto_renew: false, in_trial: true, cancelled_in_trial_at: TODAY.toISOString() }),
    ]) {
      expect(view.cancelling, view.kind).toBe(true);
      expect(both(view), view.kind).toEqual([ENDING_CANCEL_ANSWER, ENDING_CANCEL_ANSWER]);
    }
    const pending = planView(OFF, { ...STRIPE, status: "incomplete" }, TODAY, null);
    expect(both(pending)).toEqual([PENDING_LINE, PENDING_LINE]);
    // A pending plan set to end still has no end date on Settings, Plan: its line, never "says when".
    expect(both(planView(OFF, { ...STRIPE, status: "incomplete", cancel_at_period_end: true }, TODAY, null))).toEqual([PENDING_LINE, PENDING_LINE]);
    expect(both(planView(undefined, undefined, TODAY, undefined))).toEqual([null, null]);
  });

  /*
   * "Settings, Plan says when" only where its row has a date (the seventh
   * review's F2-2, #806). A web plan whose renewal was declined and which
   * was then cancelled reads "Card declined, set to end" on the web and
   * "Payment declined, set to end" in the app, with no date: the date is
   * in Manage plan, which says the plan ends then if the renewal goes
   * through. So Help sends it to Manage plan.
   */
  it("a declined web plan set to end: its row has no date, so Help names Manage plan, where the date is", () => {
    const view = planView(ON, { ...STRIPE, status: "past_due", cancel_at_period_end: true }, TODAY, null);
    expect([view.kind, view.declined, view.cancelling]).toEqual(["ending", true, true]);
    expect(settingsLine(view, TODAY)).toBe("Card declined, set to end");
    expect(appSettingsLine(view, TODAY, true)).toBe("Payment declined, set to end");
    expect(both(view)).toEqual([DECLINED_ENDING_CANCEL_ANSWER, DECLINED_ENDING_CANCEL_ANSWER]);
    expect(DECLINED_ENDING_CANCEL_ANSWER).toBe("Your plan is already set to end. Settings, Plan, Manage plan says when.");
    // Manage plan has the date, on the web and in the app.
    const end = shortDate(view.periodEnd as Date, TODAY);
    expect(declinedEndingLine(view, TODAY)).toContain(end);
    expect(appPlanWords(view, TODAY, true)?.line).toContain(end);
  });

  it("Help says 'Settings, Plan says when' only where Settings, Plan's row says when, on the web and in the app", () => {
    const views = [
      planView(ON, { ...STRIPE, cancel_at_period_end: true }, TODAY, null),
      planView(ON, { ...STRIPE, status: "past_due", cancel_at_period_end: true }, TODAY, null),
      planView(OFF, { ...STRIPE, status: "unpaid", cancel_at_period_end: true }, TODAY, null),
      planView(OFF, { ...STRIPE, status: "unpaid", cancel_at_period_end: true, current_period_end: null }, TODAY, null),
      planView(ON, { ...STRIPE, cancel_at_period_end: true, current_period_end: null }, TODAY, null),
      planView(ON, null, TODAY, { ...APPLE, auto_renew: false }),
    ];
    for (const view of views) {
      for (const native of [true, false]) {
        if (helpCancelAnswer(view, native) !== ENDING_CANCEL_ANSWER) continue;
        const row = native ? appSettingsLine(view, TODAY, true) : settingsLine(view, TODAY);
        const when = view.periodEnd ? shortDate(view.periodEnd, TODAY) : "this month";
        expect(row, `${view.kind} ${native}`).toContain(when);
      }
    }
  });

  /*
   * Premium a paid plan wrote can outlive its plan's row (the seventh
   * review's F2-1, #805): an App Store plan past its end whose expiry
   * notice from Apple is late or being retried, or a refund or a web plan
   * Stripe ended whose Premium clear failed. The profile
   * still says Premium, with the end every paid source writes
   * (lib/billing.ts writePaidPremium: the paid time plus 3 days), so
   * planView reads a code. A code's Premium never has an end
   * (app/api/redeem writes none), so Help calls it a code only when
   * premium_until is null, and otherwise says the plan is being updated
   * and where to ask: never "free and stays on".
   */
  it("Premium with an end and no plan that runs is a paid plan catching up, never a code that is free and stays on", async () => {
    const now = Date.now();
    const PAID: ProfileRow = { ...ON, premium_until: new Date(now + 2 * 86_400_000).toISOString() };
    const past = new Date(now - 3_600_000).toISOString();
    const rows: [string, BillingRow | null, AppleRow | null][] = [
      ["an App Store plan past its end", null, { ...APPLE, expires_at: past, auto_renew: false }],
      ["an App Store plan refunded", null, { ...APPLE, revoked_at: past }],
      ["an App Store plan refunded that would have renewed", null, { ...APPLE, expires_at: past, revoked_at: past }],
      ["a web plan Stripe ended", { ...STRIPE, status: "canceled", current_period_end: past, next_price_cents: null }, null],
      ["no plan row at all", null, null],
    ];
    for (const [name, billing, apple] of rows) {
      planRead.profile = () => Promise.resolve(PAID);
      planRead.billing = () => Promise.resolve(billing);
      planRead.apple = () => Promise.resolve(apple);
      const view = await readHelpPlan();
      expect(view.kind, name).toBe("settling");
      expect(both(view), name).toEqual([SETTLING_CANCEL_ANSWER, SETTLING_CANCEL_ANSWER]);
      // The same rows under a code's Premium, which has no end: still a code.
      planRead.profile = () => Promise.resolve(ON);
      const code = await readHelpPlan();
      expect(code.kind, name).toBe("code");
      expect(both(code), name).toEqual([CODE_CANCEL_ANSWER, CODE_CANCEL_ANSWER]);
    }
    // An App Store row that couldn't be read stays unknown (#802), with or without an end.
    planRead.profile = () => Promise.resolve(PAID);
    planRead.billing = () => Promise.resolve(null);
    planRead.apple = () => Promise.resolve(undefined);
    expect((await readHelpPlan()).kind).toBe("unknown");
    // A plan that runs decides alone, whatever the profile's end.
    planRead.apple = () => Promise.resolve(APPLE);
    expect((await readHelpPlan()).kind).toBe("apple");
    expect(SETTLING_CANCEL_ANSWER).toBe("Your plan is being updated. Ask at hello@speakethos.com for help.");
  });

  /*
   * An App Store plan past its end with auto-renew on (the eighth review's
   * F3-2, #809): Apple renewed it a day before, or is retrying the charge,
   * and the notice saying so has not landed. It is live and billing through
   * Apple, so it is cancelled in Apple's subscriptions, which Settings,
   * Plan's Manage plan opens: Billed by Apple, with no date. Only while the
   * row's own backstop runs (its end plus the 3 days every paid source
   * adds, lib/billing.ts writePaidPremium), so an App Store plan that ended
   * long ago never speaks for Premium from a code or a web plan. Beside a
   * code's Premium the same: Apple bills it alongside (writePaidPremium
   * leaves a code's Premium as it is), as it did while the row ran.
   */
  it("an App Store plan past its end that would renew is Apple's, in Apple's words, never 'being updated'", async () => {
    const now = Date.now();
    const PAID: ProfileRow = { ...ON, premium_until: new Date(now + 2 * 86_400_000).toISOString() };
    const past = new Date(now - 3_600_000).toISOString();
    for (const row of [{ ...APPLE, expires_at: past }, { ...APPLE, expires_at: past, in_trial: true }, { ...APPLE, expires_at: new Date(now - 2.9 * 86_400_000).toISOString() }]) {
      planRead.profile = () => Promise.resolve(PAID);
      planRead.billing = () => Promise.resolve(null);
      planRead.apple = () => Promise.resolve(row);
      const view = await readHelpPlan();
      expect([view.kind, view.kind === "apple" ? view.apple?.state : null]).toEqual(["apple", "on"]);
      expect(both(view)).toEqual([NATIVE_CANCEL_ANSWER_TRIAL, NATIVE_CANCEL_ANSWER_TRIAL]);
      expect(view.kind === "apple" && appSettingsLine(view, new Date(now), true)).toBe("Billed by Apple");
    }
    // A web plan Stripe ended beside it is still Apple's: the App Store row may renew.
    planRead.billing = () => Promise.resolve({ ...STRIPE, status: "canceled", current_period_end: past });
    expect((await readHelpPlan()).kind).toBe("apple");
    // An App Store row that ended before its backstop could cover today speaks for nothing.
    const long = { ...APPLE, expires_at: new Date(now - 3.1 * 86_400_000).toISOString() };
    planRead.billing = () => Promise.resolve(null);
    planRead.apple = () => Promise.resolve(long);
    expect((await readHelpPlan()).kind).toBe("settling");
    planRead.profile = () => Promise.resolve(ON);
    expect((await readHelpPlan()).kind).toBe("code");
    // A code's Premium beside a row that would renew: Apple may still be charging, so Apple's way, as while the row ran.
    planRead.apple = () => Promise.resolve({ ...APPLE, expires_at: past });
    expect((await readHelpPlan()).kind).toBe("apple");
    planRead.apple = () => Promise.resolve({ ...APPLE });
    expect((await readHelpPlan()).kind).toBe("apple");
  });

  it("every plan Settings, Plan can draw gets a line, so Help's held row is always replaced by a row: only unknown is null", () => {
    const views = [
      planView(OFF, null, TODAY, null),
      planView(ON, null, TODAY, null),
      planView(ON, null, TODAY, "billed"),
      ...["active", "past_due", "unpaid", "incomplete", "canceled"].flatMap((status) =>
        [false, true].map((cancel_at_period_end) => planView(ON, { ...STRIPE, status, cancel_at_period_end }, TODAY, null))
      ),
      planView(ON, { ...STRIPE, ladder_month: 9 }, TODAY, null),
      ...[true, false].map((auto_renew) => planView(ON, null, TODAY, { ...APPLE, auto_renew })),
      planView(ON, null, TODAY, { ...APPLE, status: 3, grace_until: new Date(2026, 11, 20).toISOString() }),
      planView(ON, null, TODAY, { ...APPLE, status: 3 }),
      planView(OFF, null, TODAY, { ...APPLE, status: 2, expires_at: new Date(2026, 11, 1).toISOString() }),
    ];
    for (const view of views) {
      expect(view.kind, view.kind).not.toBe("unknown");
      for (const native of [true, false]) {
        const line = helpCancelAnswer(view, native);
        expect(typeof line, `${view.kind} ${native}`).toBe("string");
        expect(line, view.kind).not.toMatch(/\u2014|\u2013/);
      }
    }
    expect(helpCancelAnswer(planView(ON, undefined, TODAY, null), true)).toBeNull();
    // A paid plan catching up (#805) gets its line too.
    for (const native of [true, false]) expect(helpCancelAnswer({ kind: "settling" }, native)).toBe(SETTLING_CANCEL_ANSWER);
  });

  it("Premium with an end never hears the code's line, whatever rows stand beside it; Premium with none hears it exactly where no plan runs", async () => {
    const now = Date.now();
    const PAID: ProfileRow = { ...ON, premium_until: new Date(now + 2 * 86_400_000).toISOString() };
    const past = new Date(now - 3_600_000).toISOString();
    const billings: (BillingRow | null)[] = [
      null,
      ...["active", "past_due", "unpaid", "incomplete", "canceled"].flatMap((status) =>
        [false, true].map((cancel_at_period_end) => ({ ...STRIPE, status, cancel_at_period_end }))
      ),
      { ...STRIPE, status: "canceled", current_period_end: past },
    ];
    const apples: (AppleRow | null | "billed")[] = [
      null,
      "billed",
      APPLE,
      { ...APPLE, auto_renew: false },
      { ...APPLE, expires_at: past },
      { ...APPLE, expires_at: past, auto_renew: false },
      { ...APPLE, revoked_at: past },
      { ...APPLE, status: 3, expires_at: past, billing_retry: true, grace_until: new Date(now + 86_400_000).toISOString() },
      { ...APPLE, status: 3, expires_at: past, billing_retry: true },
      { ...APPLE, expires_at: new Date(now - 30 * 86_400_000).toISOString() },
    ];
    /* Stripe's statuses a plan surface draws as a plan (lib/plan-view.ts STATUS_KIND), said here on their own. */
    const LIVE_STRIPE = ["active", "trialing", "past_due", "unpaid", "incomplete"];
    let codes = 0;
    let others = 0;
    for (const billing of billings) {
      for (const apple of apples) {
        const name = `${billing?.status ?? "no billing"}${billing?.cancel_at_period_end ? " set to end" : ""}, ${apple === null ? "no App Store row" : apple === "billed" ? "billed" : `App Store ${apple.expires_at === past ? "past its end" : "running"}${apple.revoked_at ? " refunded" : ""}`}`;
        planRead.billing = () => Promise.resolve(billing);
        planRead.apple = () => Promise.resolve(apple);
        planRead.profile = () => Promise.resolve(PAID);
        const paid = await readHelpPlan();
        for (const native of [true, false]) expect(helpCancelAnswer(paid, native), name).not.toBe(CODE_CANCEL_ANSWER);
        // Premium with no end (a code's) is a code exactly where no plan runs
        // or may still renew, by an oracle of its own (the eighth review's
        // F3-4): no Stripe status a plan surface draws, an App Store row that
        // is neither active, nor in grace, nor being retried, nor "billed",
        // and none past its end that Apple may still renew inside its
        // backstop (#809). The kind and the code's line are both held to it.
        planRead.profile = () => Promise.resolve(ON);
        const given = await readHelpPlan();
        const stripeRuns = billing !== null && LIVE_STRIPE.includes(String(billing.status));
        const appleRuns =
          apple === "billed" ||
          (apple !== null && [APPLE_STATUS.active, APPLE_STATUS.gracePeriod, APPLE_STATUS.billingRetry].includes(appleStatusAt(apple, new Date(now)) as 1 | 3 | 4));
        const mayRenew = apple !== null && apple !== "billed" && apple.auto_renew && !apple.revoked_at && Date.parse(apple.expires_at as string) + PREMIUM_BACKSTOP_MS > now;
        const code = !stripeRuns && !appleRuns && !mayRenew;
        expect(given.kind === "code", name).toBe(code);
        for (const native of [true, false]) expect(helpCancelAnswer(given, native) === CODE_CANCEL_ANSWER, `${name} ${native}`).toBe(code);
        codes += code ? 1 : 0;
        others += code ? 0 : 1;
      }
    }
    // Both sides of the rule were reached.
    expect(codes).toBeGreaterThan(0);
    expect(others).toBeGreaterThan(0);
  });

  /*
   * Settings, Plan says what Help says (the eighth review's F3-3, #810):
   * both read planView through lib/plan-view.ts `settledPlan`, so for every
   * profile, billing row and App Store row that answered, the page's plan
   * and Help's are the same, and Settings, Plan reads "Premium, from a
   * code" only beside the code's answer.
   */
  it("Settings, Plan's plan is Help's for every row that answered, and 'from a code' only beside the code's answer", async () => {
    const now = Date.now();
    const today = new Date(now);
    const past = new Date(now - 3_600_000).toISOString();
    const PAID: ProfileRow = { ...ON, premium_until: new Date(now + 2 * 86_400_000).toISOString() };
    const billings: (BillingRow | null)[] = [null, STRIPE, { ...STRIPE, status: "canceled", current_period_end: past }];
    const apples: (AppleRow | null | "billed")[] = [null, "billed", APPLE, { ...APPLE, expires_at: past }, { ...APPLE, expires_at: past, auto_renew: false }, { ...APPLE, revoked_at: past }];
    for (const profile of [ON, PAID, OFF]) {
      for (const billing of billings) {
        for (const apple of apples) {
          planRead.profile = () => Promise.resolve(profile);
          planRead.billing = () => Promise.resolve(billing);
          planRead.apple = () => Promise.resolve(apple);
          const help = await readHelpPlan();
          const page = settledPlan(planView(profile, billing, today, apple), profile, apple, today);
          const name = `${profile.premium_until ? "paid" : profile.premium ? "code" : "free"}, ${billing?.status ?? "no billing"}, ${apple === null ? "no App Store row" : apple === "billed" ? "billed" : JSON.stringify([apple.expires_at === past, apple.auto_renew, !!apple.revoked_at])}`;
          expect(page.kind, name).toBe(help.kind);
          expect(page.kind === "code", name).toBe(helpCancelAnswer(help, true) === CODE_CANCEL_ANSWER);
        }
      }
    }
    expect(SETTLING_ROW).toBe("Premium, updating");
    expect(appSettingsLine(billedByApple(), today, true)).toBe("Billed by Apple");
    expect(settingsLine(billedByApple(), today)).toBe("Billed by Apple");
  });

  it("calls Premium a code only once the App Store's row has answered: a failed App Store read leaves it unknown", async () => {
    planRead.profile = () => Promise.resolve(ON);
    planRead.apple = () => Promise.resolve(undefined);
    expect((await readHelpPlan()).kind).toBe("unknown");
    planRead.apple = () => Promise.reject(new Error("offline"));
    expect((await readHelpPlan()).kind).toBe("unknown");
    // Answered with no App Store plan: a code.
    planRead.apple = () => Promise.resolve(null);
    expect((await readHelpPlan()).kind).toBe("code");
    // Billed by Apple with the row unread: Apple's, never a code.
    planRead.apple = () => Promise.resolve("billed");
    expect((await readHelpPlan()).kind).toBe("apple");
    // A free account with the App Store unread: the no-plan answer, true either way.
    planRead.profile = () => Promise.resolve(OFF);
    planRead.apple = () => Promise.resolve(undefined);
    expect((await readHelpPlan()).kind).toBe("free");
  });

  it("reads the profile, the billing row and the App Store row once, each with the page's ceiling", async () => {
    planRead.profile = () => Promise.resolve(ON);
    expect((await readHelpPlan()).kind).toBe("code");
    planRead.billing = () => Promise.resolve(STRIPE);
    expect((await readHelpPlan()).kind).toBe("active");
    planRead.billing = () => Promise.resolve({ ...STRIPE, status: "past_due" });
    expect((await readHelpPlan()).kind).toBe("pastDue");
    planRead.billing = () => Promise.resolve(null);
    planRead.apple = () => Promise.resolve(APPLE);
    expect((await readHelpPlan()).kind).toBe("apple");
    // A profile that failed to read, with no plan to decide alone: unknown, so Try again (#802), never a guess.
    planRead.profile = () => Promise.reject(new Error("offline"));
    planRead.apple = () => Promise.resolve(null);
    expect((await readHelpPlan()).kind).toBe("unknown");
    // A live billing row decides without it.
    planRead.billing = () => Promise.resolve(STRIPE);
    expect((await readHelpPlan()).kind).toBe("active");
  });

  /*
   * The name above promises a ceiling and one read each; the kinds alone
   * can't show either (the sixth review of 16 Dec, N8). A profile read
   * that never answers must end at READ_TIMEOUT_MS as unknown, never hold
   * Help's row for good, and each of the three reads is made once.
   */
  it("a profile read that never answers ends at the page's ceiling as unknown, and each read is made once", async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ now: TODAY });
    try {
      const calls = { profile: 0, billing: 0, apple: 0 };
      planRead.profile = () => {
        calls.profile++;
        return new Promise(() => {});
      };
      planRead.billing = () => {
        calls.billing++;
        return Promise.resolve(null);
      };
      planRead.apple = () => {
        calls.apple++;
        return Promise.resolve(null);
      };
      let landed: HelpPlan | undefined;
      void readHelpPlan().then((v) => {
        landed = v;
      });
      await vi.advanceTimersByTimeAsync(READ_TIMEOUT_MS - 1);
      expect(landed, "still inside the ceiling").toBeUndefined();
      await vi.advanceTimersByTimeAsync(1);
      expect(landed?.kind).toBe("unknown");
      expect(calls).toEqual({ profile: 1, billing: 1, apple: 1 });
    } finally {
      vi.useRealTimers();
    }
  });

  it("billing and App Store reads that never answer end at the same ceiling, each made once", async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ now: TODAY });
    try {
      const calls = { profile: 0, billing: 0, apple: 0 };
      const never = (key: keyof typeof calls) => () => {
        calls[key]++;
        return new Promise(() => {});
      };
      planRead.profile = () => {
        calls.profile++;
        return Promise.resolve(ON);
      };
      planRead.billing = never("billing");
      planRead.apple = never("apple");
      let landed: HelpPlan | undefined;
      void readHelpPlan().then((v) => {
        landed = v;
      });
      await vi.advanceTimersByTimeAsync(READ_TIMEOUT_MS);
      expect(landed?.kind).toBe("unknown");
      expect(calls).toEqual({ profile: 1, billing: 1, apple: 1 });
    } finally {
      vi.useRealTimers();
    }
  });
});

/*
 * "Can I get a refund?" (#796): Apple refunds what Apple took, so its
 * answer is true wherever the sheet can sell or has just sold (an App
 * Store purchase), and on the have shelf for an App Store plan. A plan
 * bought on the web was paid to Ethos through Stripe, so it gets the web
 * Terms' refund rule; a code paid nothing and an unknown source says
 * nothing true, so the question is left out.
 */
describe("Can I get a refund? by who took the payment", () => {
  const TODAY = new Date(2026, 11, 16, 10);
  const ON: ProfileRow = { display_name: "Tim", premium: true, premium_until: null, equipped_pose: null };
  const STRIPE: BillingRow = {
    status: "active",
    ladder_month: 3,
    price_cents: 1099,
    next_price_cents: 999,
    current_period_end: new Date(2026, 11, 30).toISOString(),
    cancel_at_period_end: false,
  };
  const APPLE: AppleRow = {
    original_transaction_id: "2000000999000001",
    product_id: "com.speakethos.app.premium.monthly",
    environment: "Production",
    status: 1,
    expires_at: new Date(2026, 11, 23).toISOString(),
    grace_until: null,
    auto_renew: false,
    billing_retry: false,
    revoked_at: null,
    updated_at: TODAY.toISOString(),
    in_trial: false,
    trial_started_at: null,
    cancelled_in_trial_at: null,
  };

  it("where the sheet sells, or has just sold, through Apple: Apple's answer", () => {
    for (const kind of ["sell", "account", "other", "inPaid", "inTrial"] as const) {
      expect(sheetRefundAnswer(kind), kind).toBe(SHEET_V2_COPY.refundAnswer);
    }
  });

  it("Premium already on: Apple's for an App Store plan, set to end or not", () => {
    for (const view of [planView(ON, null, TODAY, APPLE), planView(ON, null, TODAY, { ...APPLE, auto_renew: true }), planView(ON, null, TODAY, "billed")]) {
      expect(premiumSourceOf(view)).toBe("apple");
      expect(sheetRefundAnswer("have", premiumSourceOf(view))).toBe(SHEET_V2_COPY.refundAnswer);
    }
  });

  it("a plan bought on the web, in any state: the web Terms' rule, never Apple's page", () => {
    for (const billing of [STRIPE, { ...STRIPE, cancel_at_period_end: true }, { ...STRIPE, status: "past_due" }, { ...STRIPE, ladder_month: 9 }]) {
      const source = premiumSourceOf(planView(ON, billing, TODAY, null));
      expect(source, `${billing.status} ${billing.cancel_at_period_end}`).toBe("web");
      const answer = sheetRefundAnswer("have", source);
      expect(answer).toBe(SHEET_V2_COPY.refundWebAnswer);
      expect(answer).toMatch(/Australian Consumer Law/);
      expect(answer).not.toMatch(/Apple|reportaproblem/);
    }
  });

  it("a code or a source unknown: no refund question", () => {
    expect(premiumSourceOf(planView(ON, null, TODAY, null))).toBeNull(); // a code
    expect(premiumSourceOf(planView(ON, undefined, TODAY, undefined))).toBeNull();
    expect(sheetRefundAnswer("have", null)).toBeNull();
    expect(sheetRefundAnswer("have", undefined)).toBeNull();
  });

  it("the web's answer spends no negation: the mantra is the sheet's one", () => {
    expect(SHEET_V2_COPY.refundWebAnswer).not.toMatch(/\b(not|never|no|don't|doesn't|won't|can't|isn't)\b/i);
  });
});

describe("which You're in (plan 3.4): the trial's only on the server's free_trial", () => {
  const bought = new Date(Date.UTC(2026, 11, 16, 0, 0));
  const facts = (over: Partial<TrialFacts>): TrialFacts => ({
    offer: "free_trial",
    expiresAt: new Date(bought.getTime() + 7 * 86_400_000).toISOString(),
    purchasedAt: bought.toISOString(),
    offerPeriod: "P1W",
    environment: "Production",
    ...over,
  });

  it("no trial facts, or offer none, is v1's You're in, whatever the shelf showed", () => {
    expect(youreInFor({}, { unit: "week", count: 1 }, bought)).toEqual({ kind: "plain" });
    expect(youreInFor({ trial: facts({ offer: "none" }) }, { unit: "week", count: 1 }, bought)).toEqual({ kind: "plain" });
  });

  it("a free trial carries its end and cancel-by date", () => {
    const y = youreInFor({ trial: facts({}) }, null, bought, "Australia/Melbourne");
    expect(y.kind).toBe("trial");
    if (y.kind !== "trial") return;
    expect(y.end?.toISOString()).toBe("2026-12-23T00:00:00.000Z");
    expect(y.cancelBy).not.toBeNull();
    expect(y.environment).toBe("Production");
  });

  it("Sandbox's 3-minute expiry reads as the customer's week", () => {
    const y = youreInFor(
      { trial: facts({ expiresAt: new Date(bought.getTime() + 3 * 60_000).toISOString(), environment: "Sandbox" }) },
      null,
      bought,
      "Australia/Melbourne"
    );
    expect(y.kind === "trial" && y.end?.toISOString()).toBe("2026-12-23T00:00:00.000Z");
  });
});

describe("the copy's rules (COPY-RULES.md)", () => {
  const all = [
    ...Object.values(SHEET_V2_COPY),
    planTerms({ trial: "2 weeks", price: "A$79.99", period: "year" }),
    planTerms({ trial: null, price: "A$4.99", period: "week" }),
    trialTap({ unit: "day", count: 14 }),
    saveLine(48),
    cancelByLine("Sat 19 Dec"),
    reminderSetLine("Sat 19 Dec", "9 am"),
    ...(["granted", "prompt", "denied", "absent"] as const).map((r) => forgetAnswer("Sat 19 Dec", r, "9 am")),
    ...(["granted", "prompt", "denied", "absent"] as const).flatMap((reach) =>
      timelineSteps({ cancelDay: 12, cancelBy: "Tue 29 Dec", endDay: 14, endShort: "Thu 31 Dec", price: "A$79.99", reach }).flatMap((x) => [x.when, x.what])
    ),
    worthAnswer({ busy: 2, trial: null, cancelBy: null }),
    worthAnswer({ busy: 0, trial: "7 days", cancelBy: "Sat 19 Dec" }),
    worthAnswer({ busy: 0, trial: null, cancelBy: null }),
    ...benefitLines(null, NOW).map((b) => b.text),
    ...benefitLines(spineFacts(rows([at(2026, 1, 1), at(2026, 12, 1)])), NOW).map((b) => b.text),
    SHEET_V2_COPY.allowance,
  ];

  it("no em dash, no banned word, no confidence, no rep", () => {
    for (const s of all) {
      expect(s).not.toMatch(/—/);
      expect(s).not.toMatch(/\b(gym|workout|drill|reps?|training)\b/i);
      expect(s).not.toMatch(/confiden/i);
    }
  });

  it("no $0 and no 0.00 anywhere, and no urgency", () => {
    for (const s of all) {
      expect(s).not.toMatch(/\$0|0\.00/);
      expect(s).not.toMatch(/\b(hurry|only today|last chance|don't miss)\b/i);
    }
  });

  it("the tap names the trial's length, Timothy's call of 17 Dec over plan R2: StoreKit's, never typed", () => {
    expect(trialTap({ unit: "day", count: 14 })).toBe("Start 2-week free trial");
  });

  it("Demos's line is his one laugh, at the moment of purchase, and speaks no score", () => {
    expect(SHEET_V2_COPY.demos).toBe("You're in. I'll be listening.");
    expect(SHEET_V2_COPY.demos).not.toMatch(/scor/i);
  });
});

/*
 * The money states (the premium-states plan, P4; S5): what happened,
 * what is safe, one action, and a person to email, in the sheet's own
 * words (v1's STORE_COPY stays v1's, so the rollback golden holds).
 */
describe("the money states: what happened, what is safe, one action, a person to email", () => {
  const lines = Object.values(MONEY_LINES);
  const said = [...lines.map((l) => l.text), MONEY_COPY.keptHead, MONEY_COPY.kept, MONEY_COPY.checkAgain, MONEY_COPY.checking, MONEY_COPY.close, MONEY_COPY.emailUs, MONEY_COPY.refusedHead, MONEY_COPY.refused];

  it("says each state in the plan's words", () => {
    expect(MONEY_COPY.keptHead).toBe("Your purchase went through with Apple");
    expect(MONEY_COPY.kept).toBe("Ethos is still confirming it. Premium turns on here once it's confirmed, and Ethos checks again each time it opens.");
    expect(MONEY_COPY.checkAgain).toBe("Check again");
    expect(MONEY_COPY.close).toBe("Close");
    expect(MONEY_COPY.emailUs).toBe("Email us");
    expect(MONEY_LINES.failed.text).toBe("The App Store didn't complete the purchase. Check the payment method in your Apple Account, then try again.");
    expect(MONEY_LINES.pending.text).toBe("Waiting for approval on your Apple Account. Premium turns on here once it's approved.");
    expect(MONEY_LINES.none.text).toBe(
      "No App Store plan is running on this Apple Account. If another Apple Account paid, sign in to it in the Settings app, then tap Restore again."
    );
    expect(MONEY_LINES.restoreFailed.text).toBe("Restore didn't finish. Try again, or email us.");
    expect(MONEY_LINES.noProduct.text).toBe("Premium didn't load from the App Store. Try again, or email us.");
  });

  /* The review: an offline purchase and a refused one both blamed the payment method. */
  it("says an offline purchase as the network, never the payment method, with no one to email for what is the phone's", () => {
    expect(MONEY_LINES.offline.text).toBe("You're offline, so the App Store didn't take the purchase. Try again once you're back.");
    expect(MONEY_LINES.offline.help).toBeNull();
    expect(buyFailedLine("The Internet connection appears to be offline.", true)).toBe(MONEY_LINES.offline);
    expect(buyFailedLine("Cannot connect to iTunes Store", true)).toBe(MONEY_LINES.offline);
    expect(buyFailedLine("The App Store is unavailable", false)).toBe(MONEY_LINES.offline);
    expect(buyFailedLine("The App Store is unavailable", true)).toBe(MONEY_LINES.failed);
    expect(buyFailedLine("Payment declined", true)).toBe(MONEY_LINES.failed);
    expect(MONEY_LINES.offline.text).not.toMatch(/payment/i);
  });

  it("says a purchase the server refused as what the phone knows, with a person to email", () => {
    expect(MONEY_COPY.refusedHead).toBe("Apple took the purchase and Ethos couldn't confirm it");
    expect(MONEY_COPY.refused).toBe("Email us with the time you bought it.");
    expect(MONEY_REFUSED_HELP).toBe("Premium purchase refused");
    expect(`${MONEY_COPY.refusedHead} ${MONEY_COPY.refused}`).not.toMatch(/payment method|try again/i);
  });

  it("a failure is an alert and the rest are a status; none is drawn in terracotta (the code holds the colour)", () => {
    expect(MONEY_LINES.failed.alert).toBe(true);
    expect(MONEY_LINES.restoreFailed.alert).toBe(true);
    expect(MONEY_LINES.noProduct.alert).toBe(true);
    expect(MONEY_LINES.none.alert).toBe(false);
    expect(MONEY_LINES.pending.alert).toBe(false);
  });

  it("every line where something went wrong on the way to money names a person to email; Ask to Buy, which is Apple's, does not", () => {
    for (const k of ["failed", "none", "restoreFailed", "noProduct"] as const) expect(MONEY_LINES[k].help, k).toMatch(/^Premium/);
    expect(MONEY_LINES.pending.help).toBeNull();
    expect(MONEY_LINES.offline.help).toBeNull();
    expect(MONEY_LINES.testOnly.help).toBeNull();
    expect(MONEY_KEPT_HELP).toBe("Premium purchase not confirmed");
  });

  it("'email us' is said once, at the end, where the line says it: the link is that phrase, never a second one", () => {
    for (const l of lines) {
      const at = l.text.indexOf("email us");
      if (at < 0) continue;
      expect(l.text.endsWith("email us."), l.text).toBe(true);
      expect(l.help, l.text).not.toBeNull();
      expect(emailUsParts(l.text)).toEqual({ before: l.text.slice(0, at), link: "email us", after: "." });
    }
    expect(emailUsParts(MONEY_LINES.failed.text)).toBeNull();
  });

  it("true or gone: claims nothing the client cannot know (whether money moved, a charge, a refund) and promises no time", () => {
    for (const s of said) {
      expect(s, s).not.toMatch(/\b(charged?|refund|no charge|money back|minutes?|hours?|today|tomorrow)\b/i);
    }
    // What the phone does know: Apple returned the purchase, the server hasn't confirmed it.
    expect(MONEY_COPY.keptHead).toMatch(/with Apple$/);
  });

  it("the ledger's rules: no em dash, no banned word, no figure typed, titles without a full stop, sentences with one", () => {
    for (const s of said) {
      expect(s).not.toMatch(/—/);
      expect(s).not.toMatch(/\b(gym|workout|drill|reps?|training)\b/i);
      expect(s).not.toMatch(/confiden/i);
      expect(s).not.toMatch(/\d/);
    }
    for (const t of [MONEY_COPY.keptHead, MONEY_COPY.checkAgain, MONEY_COPY.close, MONEY_COPY.emailUs]) expect(t, t).not.toMatch(/\.$/);
    for (const l of [...lines.map((x) => x.text), MONEY_COPY.kept]) expect(l, l).toMatch(/\.$/);
  });

  it("at most one negation in a line, and none in the kept state's words, which stand beside the mantra", () => {
    const negations = (s: string) => (s.match(/\b(not|never|no|didn't|don't|isn't|can't|won't|nothing|none)\b/gi) ?? []).length;
    for (const l of lines) expect(negations(l.text), l.text).toBeLessThanOrEqual(1);
    expect(negations(`${MONEY_COPY.keptHead} ${MONEY_COPY.kept}`)).toBe(0);
  });
});
