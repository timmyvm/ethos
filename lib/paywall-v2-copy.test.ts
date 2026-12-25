import { afterEach, describe, expect, it, vi } from "vitest";

/* The spine's reads, held or failing, per test. */
const spineRead = vi.hoisted(() => ({ held: null as { created_at: string }[] | null, fetch: (): Promise<{ created_at: string }[]> => Promise.resolve([]) }));
vi.mock("./client-data", () => ({ heldSpine: () => spineRead.held, fetchRepSpine: () => spineRead.fetch() }));

import { FREE_DAYS } from "./allowance-copy";
import { DAILY_GRANT } from "./metering";
import {
  BUSY_WINDOW_DAYS,
  CANCEL_ANSWER,
  CANCEL_HELP,
  MONEY_COPY,
  MONEY_LINES,
  SHEET_V2_COPY,
  buyFailedLine,
  busyDays,
  busySince,
  cancelByLine,
  forgetAnswer,
  heldSpineFacts,
  moneyLetter,
  nth,
  periodOfProduct,
  perMonthLine,
  planTerms,
  priceLike,
  readBusy,
  readSpineFacts,
  restoreSays,
  saveLine,
  sheetDates,
  timelineSteps,
  trialLine,
  trialTap,
  trialTitle,
  trialWords,
  worthAnswer,
  yearlySaving,
  youreInFor,
} from "./paywall-v2-copy";
import type { TrialFacts } from "./native-store";
import { CANCEL_PATH, MANAGE_COPY } from "./plan-view";
import { gymWord } from "./register";

/**
 * What the iPhone app's Premium sheet says (components/premium/AppPages.tsx draws it;
 * lib/premium-words.test.ts holds the pages). Every price here is StoreKit's.
 */
afterEach(() => {
  spineRead.held = null;
  spineRead.fetch = () => Promise.resolve([]);
});

/** Noon on a local day, as the phone reads it. */
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);
const NOW = at(2026, 12, 16, 10);
/** The ones that are words already: one is made from an address. */
const words = (o: object) => Object.values(o).filter((s): s is string => typeof s === "string");
const rows = (dates: Date[]) => dates.map((d) => ({ created_at: d.toISOString() }));

describe("the headline (Timothy, 18 Dec)", () => {
  const h = SHEET_V2_COPY.headline;

  it("says what Premium does, the same for a new account and an old one: never a number of theirs", () => {
    expect(h).toBe("Every recording scored, every day");
    expect(h).not.toMatch(/\d/);
  });

  it("is about five words, a title with no full stop, and never sells the trial (the billed price outranks every trial word, 3.1.2)", () => {
    expect(h.split(/\s+/).length).toBeLessThanOrEqual(6);
    expect(h).not.toMatch(/\.\s*$/);
    expect(h).not.toMatch(/free|trial|week/i);
  });

  it("stands over the free plan's allowance, so what Premium adds reads against what free keeps", () => {
    expect(SHEET_V2_COPY.allowance).toBe(`Free plan: ${DAILY_GRANT} a day`);
    expect(SHEET_V2_COPY.allowance).not.toMatch(/trial|\.$/i);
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
  it("a busy day or more says their own days", () => {
    expect(worthAnswer({ busy: 4, trial: "7 days", cancelBy: "Tue 22 Dec" })).toBe(`On 4 of your last 14 days you went past the free ${DAILY_GRANT} scored recordings.`);
  });

  it("none, or a failed read, with a trial: its cancel-by date, and no length to outrun it", () => {
    // The cancel-by date comes about two days before the trial's end, so "use it for 7 days, then decide by" that date said two things at once.
    const want = "Use it the way you practise now, then decide by Mon 21 Dec. Your recordings stay on your account either way.";
    for (const busy of [0, null]) expect(worthAnswer({ busy, trial: "7 days", cancelBy: "Mon 21 Dec" })).toBe(want);
    expect(want).not.toMatch(/\d+ days?\b.*decide by/);
  });

  it("none, or a failed read, and no trial or no date for one: what free keeps, from the meter's and the Log's own numbers", () => {
    const want = `Free keeps ${DAILY_GRANT} scored recordings a day, and your Log shows day 1 and the last ${FREE_DAYS} days. The list here is what Premium adds.`;
    for (const busy of [0, null]) for (const trial of ["7 days", null]) expect(worthAnswer({ busy, trial, cancelBy: null })).toBe(want);
    expect(want).toMatch(/^Free keeps 3 .* the last 7 days\./);
  });
});

describe("the trial's words", () => {
  it("says the length in words, whole weeks as weeks", () => {
    expect(trialWords({ unit: "day", count: 14 })).toBe("2 weeks");
    expect(trialWords({ unit: "day", count: 7 })).toBe("1 week");
    expect(trialWords({ unit: "day", count: 3 })).toBe("3 days");
    expect(trialWords({ unit: "month", count: 1 })).toBe("1 month");
    expect(trialWords({ unit: "year", count: 1 })).toBe("1 year");
  });

  it("is the sheet's title: how long it is free, and in the same breath and the same size what it costs after", () => {
    expect(trialTitle({ trial: "2 weeks", price: "A$79.99", period: "year" })).toEqual({ free: "2 weeks free,", then: "then", price: "A$79.99", after: "\u00a0a\u00a0year" });
    expect(trialTitle({ trial: "1 month", price: "A$4.99", period: "week" })).toMatchObject({ free: "1 month free,", after: "\u00a0a\u00a0week" });
  });

  it("the key: Start 2 weeks free, its length StoreKit's", () => {
    expect(trialTap({ unit: "day", count: 14 })).toBe("Start 2 weeks free");
    expect(trialTap({ unit: "day", count: 3 })).toBe("Start 3 days free");
    expect(trialTap({ unit: "month", count: 1 })).toBe("Start 1 month free");
  });

  it("what the key agrees to (3.1.2): the trial and what it renews into, the plan's price and period, that it renews by itself, where to cancel", () => {
    expect(planTerms({ trial: "2 weeks", price: "A$79.99", period: "year" })).toBe("2 weeks free, then A$79.99 a year. Renews automatically until you cancel in Settings, Plan.");
    expect(planTerms({ trial: null, price: "A$12.99", period: "month" })).toBe("A$12.99 a month. Renews automatically until you cancel in Settings, Plan.");
    expect(planTerms({ trial: null, price: "A$4.99", period: "week" })).not.toMatch(/free|trial/i);
    expect(SHEET_V2_COPY.noPaymentNow).toBe("No payment due now");
  });

  const STEP = { cancelBy: "29 Dec", endShort: "31 Dec" };
  it("its three days: today, the day it can still be stopped by, and the day it starts, each a word or two", () => {
    expect(timelineSteps({ ...STEP, reach: "granted" })).toEqual([
      { key: "start", when: "Today", what: "Everything opens" },
      { key: "cancel", when: "29 Dec", what: "I remind you" },
      { key: "charge", when: "31 Dec", what: "It starts", more: ", unless you stop it" },
    ]);
    for (const reach of ["granted", "prompt"] as const) for (const s of timelineSteps({ ...STEP, reach })) expect(s.what.split(/\s+/).length, s.what).toBeLessThanOrEqual(4);
  });

  it("promises a reminder only as this phone can keep it", () => {
    expect(timelineSteps({ ...STEP, reach: "prompt" })[1].what).toBe("I can remind you");
    for (const reach of ["denied", "absent"] as const) expect(timelineSteps({ ...STEP, reach })[1]).toMatchObject({ what: "Cancel by then", more: ", pay nothing" });
    /* Apple's own limit is 24 hours before the end, a day or more later */
    for (const reach of ["granted", "prompt", "denied", "absent"] as const) expect(timelineSteps({ ...STEP, reach }).map((s) => `${s.what}${s.more ?? ""}`).join(" ")).not.toMatch(/last day|last safe|final day|[$€£¥]/i);
  });

  it("What if I forget to cancel? by what the phone can do, and the way there always whole, by the names that stand on it", () => {
    expect(CANCEL_PATH).toBe("Settings, Plan, then Manage it with Apple");
    expect(forgetAnswer("Sat 19 Dec", "granted", "9 am")).toBe(`I remind you at 9 am on Sat 19 Dec. To cancel: ${CANCEL_PATH}.`);
    expect(forgetAnswer("Sat 19 Dec", "prompt", "9 am")).toBe(`Once you start, I ask to send you notifications, then remind you at 9 am on Sat 19 Dec. To cancel: ${CANCEL_PATH}.`);
    expect(forgetAnswer("Sat 19 Dec", "denied", "9 am")).toBe(`Notifications are off for Ethos on this phone. So keep the date: cancel by Sat 19 Dec in ${CANCEL_PATH}.`);
    expect(forgetAnswer("Sat 19 Dec", "absent", "9 am")).toBe(`Keep the date: cancel by Sat 19 Dec in ${CANCEL_PATH}.`);
  });

  it("How do I cancel? says the same way, and never a month alone: there are three plans", () => {
    expect(CANCEL_ANSWER).toBe(`${CANCEL_PATH}. Premium runs to the end of the week, month or year you paid for.`);
  });

  it("over your plan, in a trial: the day that matters, as a title", () => {
    expect(cancelByLine("Sat 19 Dec")).toBe("Cancel by Sat 19 Dec and it stays free");
  });

  it("on “You’re in”: when it stops being free, and who will say so", () => {
    const end = at(2026, 12, 31), by = at(2026, 12, 29);
    expect(trialLine({ end, by, rings: true })).toBe("Free until 31 December. I’ll remind you on the 29th.");
    expect(trialLine({ end, by, rings: false })).toBe("Free until 31 December. Cancel by the 29th and you pay nothing.");
    /* iOS is being asked: nothing is promised yet */
    expect(trialLine({ end, by, rings: null })).toBe("Free until 31 December.");
    expect(trialLine({ end: at(2027, 1, 1), by: at(2026, 12, 30), rings: true })).toBe("Free until 1 January. I’ll remind you on 30 December.");
    expect(trialLine({ end, by: null, rings: true })).toBe("Free until 31 December.");
    expect(trialLine({ end: null, by, rings: true })).toBeNull();
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 30, 31].map(nth)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "30th", "31st"]);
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

  it("only while the sheet can still start the trial: where it sells, or at the account it asks for on the way", () => {
    expect(sheetDates({ kind: "sell", ...DATES })).toEqual(DATES);
    expect(sheetDates({ kind: "account", ...DATES })).toEqual(DATES);
  });

  it("never with Premium already on, another account's plan, or once a purchase is made: nothing there starts a trial", () => {
    for (const kind of ["have", "other", "inTrial", "inPaid"] as const) {
      expect(sheetDates({ kind, ...DATES }), kind).toBeNull();
    }
  });

  it("never while a purchase is out (#775), or with no date to say", () => {
    for (const kind of ["pending", "kept", "refused"] as const) expect(sheetDates({ kind, ...DATES }), kind).toBeNull();
    expect(sheetDates({ kind: "sell", cancelBy: null, endShort: "Wed 23 Dec" })).toBeNull();
    expect(sheetDates({ kind: "sell", cancelBy: "Mon 21 Dec", endShort: null })).toBeNull();
  });

  it("Premium already on: the no-trial worth answer", () => {
    const have = sheetDates({ kind: "have", ...DATES });
    expect(worthAnswer({ busy: 0, trial: "7 days", cancelBy: have?.cancelBy ?? null })).toBe(worthAnswer({ busy: 0, trial: null, cancelBy: null }));
  });
});

/* One answer for everybody, so Help reads no plan to give it. */
describe("How do I cancel Premium?, as Help says it", () => {
  it("is true of a plan bought on the web, of Apple's and of a free trial, by the names of the rows that do it", () => {
    expect(CANCEL_HELP).toBe("Settings, Plan, then Cancel Premium, or Manage it with Apple. It stays on until what you’ve paid for runs out. After a declined payment, it ends at once.");
    expect(CANCEL_HELP).toContain(MANAGE_COPY.cancel);
    expect(CANCEL_HELP).toContain(MANAGE_COPY.apple);
    /* it is read in the app too: no way to pay is named (3.1.1) */
    expect(CANCEL_HELP).not.toMatch(/stripe|\bcard\b|\$|code/i);
  });
});

describe("which You’re in (plan 3.4): the trial's only on the server's free_trial", () => {
  const bought = new Date(Date.UTC(2026, 11, 16, 0, 0));
  const facts = (over: Partial<TrialFacts>): TrialFacts => ({
    offer: "free_trial",
    expiresAt: new Date(bought.getTime() + 7 * 86_400_000).toISOString(),
    purchasedAt: bought.toISOString(),
    offerPeriod: "P1W",
    environment: "Production",
    ...over,
  });

  it("no trial facts, or offer none, is the plain one, whatever the sheet offered", () => {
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

/*
 * When money goes wrong: what happened, what is safe, one thing to do, and somebody to
 * write to.
 */
describe("the money states", () => {
  it("Apple has it and we have not seen it: that it is safe comes first, and the one thing that can work now is the key", () => {
    expect(MONEY_COPY.safeHead).toBe("Your money is safe");
    expect(MONEY_COPY.kept).toBe("Apple has it and I can’t see it yet.");
    expect(MONEY_COPY.lookAgain).toBe("Look again");
    expect(MONEY_COPY.stillKept).toBe("Not yet. I look again each time Ethos opens, and Premium turns on by itself.");
    expect(MONEY_COPY.refused).toBe("Apple has it, and something on my side won’t match it to you. Write to us and we’ll put it right.");
  });

  it("a yes that is somebody else's to say, and a plan that is on another account", () => {
    expect(MONEY_COPY.pendingHead).toBe("Waiting for a yes");
    expect(MONEY_COPY.pending).toBe("It turns on by itself when they say so.");
    expect(MONEY_COPY.otherHead("t•••@gmail.com")).toBe("This plan is on t•••@gmail.com");
    expect(MONEY_COPY.otherHead(null)).toBe("This plan is on another account");
  });

  it("writes the letter to us with what happened and when in it already", () => {
    expect(moneyLetter("not confirmed", at(2026, 12, 25, 14))).toMatch(/^a Premium purchase that is not confirmed, 25 December 2026 at 2:00 pm$/);
    expect(moneyLetter("slow", NOW)).toMatch(/^a Premium purchase that is slow, /);
  });

  it("says why nothing was bought by its cause, and never blames the payment for the network", () => {
    expect(MONEY_LINES.offline.text).toBe("You’re offline. Try again once you’re back.");
    for (const why of ["The Internet connection appears to be offline.", "Cannot connect to iTunes Store"]) expect(buyFailedLine(why, true)).toBe(MONEY_LINES.offline);
    expect(buyFailedLine("The App Store is unavailable", false)).toBe(MONEY_LINES.offline);
    expect(buyFailedLine("The App Store is unavailable", true)).toBe(MONEY_LINES.failed);
    expect(MONEY_LINES.failed.text).toBe("The App Store didn’t take it.");
  });

  it("the second time says something else, and has somebody to write to", () => {
    expect(buyFailedLine("Payment declined", true, true)).toBe(MONEY_LINES.failedAgain);
    expect(MONEY_LINES.failedAgain).toEqual({ text: "Still no luck.", alert: true, help: "a Premium purchase that failed" });
    expect(buyFailedLine("offline", true, true)).toBe(MONEY_LINES.offline);
    expect(Object.values(MONEY_LINES).filter((l) => l.help).length).toBe(1);
  });

  it("is one line over the key on the narrowest phone, the way to us with it, so nothing for sale moves", () => {
    /* 288 px of Lexend 600 at 15 px holds 39 characters */
    for (const l of Object.values(MONEY_LINES)) expect(`${l.text}${l.help ? ` ${MONEY_COPY.writeToUs}` : ""}`.length, l.text).toBeLessThanOrEqual(43);
  });

  it("Restore says what it came to under its own name, each answer once", () => {
    expect(restoreSays({ status: "on" })).toBe("Found it. Premium is on.");
    expect(restoreSays({ status: "none" })).toBe("Nothing to restore on this Apple Account. If another one paid, sign in to it in the Settings app, then try again.");
    expect(restoreSays({ status: "other", account: "t•••@gmail.com" })).toBe("This plan is on t•••@gmail.com. Sign in there to use it.");
    expect(restoreSays({ status: "failed", message: "" })).toBe("That didn’t go through. Try again.");
    /* they called Apple's own question off, and know they did */
    expect(restoreSays({ status: "cancelled" })).toBeNull();
  });

  it("claims nothing the phone cannot know: whether money moved, a charge, a refund, or how long it will take", () => {
    const said = [...Object.values(MONEY_LINES).map((l) => l.text), ...words(MONEY_COPY)];
    for (const s of said) expect(s, s).not.toMatch(/\b(charged?|refund|no charge|money back|minutes?|hours?|today|tomorrow)\b/i);
  });
});

describe("the copy's rules (COPY-RULES.md)", () => {
  const all = [
    ...Object.values(SHEET_V2_COPY),
    ...Object.values(MONEY_LINES).map((l) => l.text),
    ...words(MONEY_COPY),
    CANCEL_HELP,
    CANCEL_ANSWER,
    planTerms({ trial: "2 weeks", price: "A$79.99", period: "year" }),
    trialTap({ unit: "day", count: 14 }),
    saveLine(48),
    cancelByLine("Sat 19 Dec"),
    ...(["granted", "prompt", "denied", "absent"] as const).flatMap((reach) => [forgetAnswer("Sat 19 Dec", reach, "9 am"), ...timelineSteps({ cancelBy: "29 Dec", endShort: "31 Dec", reach }).flatMap((x) => [x.when, x.what])]),
    worthAnswer({ busy: 2, trial: null, cancelBy: null }),
    worthAnswer({ busy: 0, trial: "7 days", cancelBy: "Sat 19 Dec" }),
    worthAnswer({ busy: 0, trial: null, cancelBy: null }),
  ];

  it("no em dash, no banned word, no confidence, no straight quote", () => {
    for (const s of all) {
      expect(s).not.toMatch(/\u2014|'|"/);
      expect(gymWord(s), s).toBeNull();
      expect(s).not.toMatch(/confiden/i);
    }
  });

  it("no $0 and no 0.00 anywhere, and no urgency", () => {
    for (const s of all) expect(s).not.toMatch(/\$0|0\.00|\b(hurry|only today|last chance|don’t miss)\b/i);
  });

  it("he is who says it: it is I, and we only where a person at Ethos answers", () => {
    for (const s of all) expect(s, s).not.toMatch(/\bEthos (reminds|asks|is still|checks)\b/);
  });
});
