import { describe, expect, it } from "vitest";
import { SHEET_V2_COPY } from "./paywall-v2-copy";
import { APP, PLAN, WEB, app, html, read, web } from "./test-stubs/premium-sheets";
import { formatHour } from "./time-label";

/**
 * Every word about money, in every state it can be in, in the order it is read. This is
 * what the byte-for-byte picture of the old sheet was kept for: that no fact Apple or
 * Stripe asks for (the price and its period, the trial and what it turns into, that it
 * renews by itself, how to cancel, Restore, the terms) can go missing, change, or move
 * behind something less important, whatever the sheet comes to look like.
 *
 * Each list is what somebody hears going through the sheet from the top: the words, and
 * for a picture or a slider the sentence it says. " | " stands before a second line and
 * before a price at the end of a row. A line here that has to change is a change to what
 * people are told about money. Read it as one.
 */
const CLOSING = "Money never buys a star, a day in a row or a higher score.";

/** Every state is described, and nothing is described that is not a state. */
function holds(states: Record<string, Parameters<typeof read>[0]>, said: Record<string, string[]>) {
  it("every state it can be in is here", () => expect(Object.keys(said).sort()).toEqual(Object.keys(states).sort()));
  it.each(Object.keys(said))("%s", (name) => expect(read(states[name])).toEqual(said[name]));
}

describe("the Premium sheet on the web", () => {
  const GIVES = [
    "Every recording scored | Free plan: 3 a day",
    "You on video | What the camera saw, to the second",
    "Your whole Log | Every recording, back to day 1",
    "Four more skills | Structure, credibility, engagement, steadiness",
    "The weekly boss, any day | You pick the topic",
    "Every game, every day | Speed rush, Interview, more Hostile Q&A",
  ];
  const OFFER = [
    ...GIVES,
    "Your price drops every month you stay",
    "Month 1 A$12.99, month 2 A$11.99, month 3 A$10.99, month 4 A$9.99, month 5 A$8.99, month 6 A$7.99, month 7 on A$6.99.",
    "(slider) Your price by month: Month 1, today, A$12.99",
    CLOSING,
  ];
  const START = ["Renews monthly until you cancel in the app. If a plan ends, the next starts at A$12.99.", "Start at A$12.99 a month"];
  const OUT = ["I have a code", "Not now"];
  const TITLE = "Premium opens everything";
  holds(WEB, {
    rest: [TITLE, ...OFFER, ...START, ...OUT],
    /* before Checkout opens nobody can start, so nothing says they can: no renewal, no day, and the key is the code's */
    shut: [TITLE, ...OFFER.map((w) => w.replace("Month 1, today, A$12.99", "Month 1, A$12.99")), "Not on sale here yet. Until it is, Premium is by invite code.", "I have an invite code", "Not now"],
    /* opened by something Premium: what they pressed, and still what is being sold */
    asked: ["Your first recording is still here", `${TITLE}.`, ...OFFER, ...START, ...OUT],
    tasted: ["Speed rush, level 1. 3 of 5 on your first try.", "Play it any day with Premium.", ...OFFER, ...START, ...OUT],
    busy: [TITLE, ...OFFER, ...START, ...OUT],
    error: [TITLE, ...OFFER, "Checkout didn't open. Try again.", ...START, ...OUT],
    opening: [TITLE, ...OFFER, "You already have a plan. Opening its card and receipts…", ...START, ...OUT],
    /* over a plan that is held: its own months, and its card, never a second plan and never what a new one would cost today */
    unpaid: [TITLE, ...GIVES, "Your price drops every month you stay", "(img) Month 3. Premium is off until month 4’s A$9.99 goes through.", CLOSING, "Premium is off until month 4’s A$9.99 goes through.", "Update card", ...OUT],
    pending: [TITLE, ...GIVES, "Your price drops every month you stay", "(img) Month 1. A$12.99 once the first payment goes through.", CLOSING, "Premium switches on once your first payment goes through.", "Card and receipts", ...OUT],
    code: ["Invite code", "Invite code", "Unlock", "Start at A$12.99 a month", "Not now"],
    codeWrong: ["Invite code", "Invite code", "That code doesn’t match. Check it and try again.", "Unlock", "Not now"],
    codeBusy: ["Invite code", "Invite code", "Unlock", "Start at A$12.99 a month", "Not now"],
    account: ["A plan needs an account", "Make one and you’ll come back here.", "Create an account", "I already have one", "Not now"],
    in: ["You’re in", "Premium is on this account now.", "Done"],
  });

  it("at another month: its price, the day it starts, and what a screen reader hears; the key still says what month 1 costs", () => {
    const el = web({ month: 4 });
    expect(read(el)).toContain("(slider) Your price by month: Month 4, from 23 March, A$9.99");
    expect(read(el)).toContain("Start at A$12.99 a month");
    const seen = read(el, true).join(" ");
    expect(seen).toMatch(/A\$9\.99/);
    expect(seen).toContain("From 23 Mar | Month 4");
    /* every month's price is on the line, whichever is picked */
    for (const price of ["12.99", "11.99", "10.99", "9.99", "8.99", "7.99", "6.99"]) expect(seen).toContain(price);
  });

  it("while Checkout is shut nothing on it can be read as a price to pay today, at any month", () => {
    for (const month of [1, 4, 7]) {
      const seen = read(web({ checkout: false, month }), true).join(" ");
      expect(seen, `month ${month}`).toContain("Once it’s on sale");
      expect(seen, `month ${month}`).not.toMatch(/Start at|Today|Renews|From \d|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/);
    }
  });
});

describe("the Premium sheet in the iPhone app", () => {
  const GIVES = ["Your whole Log | Every recording, back to day 1", "Every game, every day | Speed rush, Interview, more Hostile Q&A", "The weekly boss, any day | You pick the topic"];
  const TOP = ["Every recording scored, every day", "Free plan: 3 a day", ...GIVES];
  const PLANS = ["Ethos Premium", "Yearly | A$6.67 a month | A$79.99 a year | Save 48%", "Monthly | A$12.99 a month", "Weekly | A$4.99 a week"];
  const ASKS = ["Questions", "Is it worth it?", "Can I get a refund?"];
  /* what the key agrees to is over it, with the licence and the policy it is under in the same breath (3.1.2) */
  const agree = (terms: string) => `${terms} Renews automatically until you cancel in Settings, Plan. Terms of Use, Privacy`;
  const OUT = ["Restore", "Not now"];
  const days = (price: string) => ["How your free trial works", "Today Full access", "Day 12, Mon 4 Jan We remind you", `Day 14, Wed 6 Jan You pay ${price}`];
  const start = (then: string) => [agree(`No payment due now. 2 weeks free, then ${then}.`), "Start 2-week free trial", ...OUT];
  const OFFER = [...TOP, ...PLANS, ...days("A$79.99"), ...ASKS, "What if I forget to cancel?"];
  const START = start("A$79.99 a year");
  const PLAIN = [...TOP, ...PLANS, ...ASKS, "How do I cancel?", CLOSING, agree("A$79.99 a year."), "Subscribe", ...OUT];
  const KEPT = ["Your purchase went through with Apple", "Ethos is still confirming it. Premium turns on here once it’s confirmed, and Ethos checks again each time it opens.", "Check again", "Email us", "Close"];
  holds(APP, {
    /* a build of the app that carries no store sells nothing, says so once, and closes */
    closed: [
      "Premium opens everything",
      "Every recording scored | Free plan: 3 a day",
      "Your whole Log | Every recording, back to day 1",
      "Four more skills | Structure, credibility, engagement, steadiness",
      "The weekly boss, any day | You pick the topic",
      "Every game, every day | Speed rush, Interview, more Hostile Q&A",
      "Premium can’t be bought in this version of the app.",
      "Done",
    ],
    trial: [...OFFER, ...START],
    /* every price about the trial is the picked plan's */
    monthly: [...TOP, ...PLANS, ...days("A$12.99"), ...ASKS, "What if I forget to cancel?", ...start("A$12.99 a month")],
    /* no trial for this Apple Account, or the trial taken back: no word about one */
    noTrial: PLAIN,
    trialOff: PLAIN,
    /* StoreKit has not answered: no price and no trial is said */
    loading: [...TOP, "Ethos Premium", ...ASKS, CLOSING, "Terms of Use, Privacy", "Subscribe", ...OUT],
    noProduct: [...TOP, ...ASKS, "How do I cancel?", CLOSING, "Premium didn’t load from the App Store. Try again, or email us.", "Terms of Use, Privacy", "Try again", ...OUT],
    busy: [...OFFER, ...START],
    restoring: [...OFFER, ...START],
    failed: [...OFFER, "The App Store didn’t complete the purchase. Check the payment method in your Apple Account, then try again. Email us", ...START],
    offline: [...OFFER, "You’re offline, so the App Store didn’t take the purchase. Try again once you’re back.", ...START],
    none: [...OFFER, "No App Store plan is running on this Apple Account. If another Apple Account paid, sign in to it in the Settings app, then tap Restore again. Email us", ...START],
    restoreFailed: [...OFFER, "Restore didn’t finish. Try again, or email us.", ...START],
    testOnly: [...OFFER, "Test purchases unlock Premium on test accounts only.", ...START],
    /* bought: nothing is for sale any more, and no date is guessed about it */
    pending: ["Waiting for approval on your Apple Account", "Premium turns on here once it’s approved.", "Questions", "Can I get a refund?", "How do I cancel?", CLOSING, "Terms of Use, Privacy", "Done", "Restore"],
    kept: KEPT,
    checking: KEPT,
    refused: ["Apple took the purchase and Ethos couldn’t confirm it", "Email us with the time you bought it.", "Email us", "Close"],
    other: ["This plan is on another Ethos account", "t•••@gmail.com", "Sign in to it", "Not now"],
    account: ["A plan needs an account", "Make one and you’ll come back here.", "Create an account", "I already have one", "Not now"],
    /* already theirs: how it is cancelled and who refunds it follow where it came from, and a code has neither */
    have: ["You’re in", "Premium is on this account.", ...GIVES, ...ASKS, "How do I cancel?", CLOSING, "Done"],
    haveHeld: ["You’re in", "Premium is on this account.", ...GIVES, "Questions", "Is it worth it?", CLOSING, "Done"],
    haveCode: ["You’re in", "Premium is on this account.", ...GIVES, "Questions", "Is it worth it?", CLOSING, "Done"],
    in: ["You’re in", "Premium is on this account now.", "Done"],
    inTrial: ["You’re in", "I’ll be listening.", "Cancel by Tue 5 Jan and it stays free.", `Reminder set for Tue 5 Jan, ${formatHour(9)}.`, "Done"],
    /* what the phone did about reminding them, whichever way it went: never a promise it cannot keep, and always the way to cancel where it will not */
    inTrialAsking: ["You’re in", "I’ll be listening.", "Cancel by Tue 5 Jan and it stays free.", "Setting your reminder…", "Done"],
    inTrialDenied: ["You’re in", "I’ll be listening.", "Cancel by Tue 5 Jan and it stays free.", "Notifications are off for Ethos on this phone. To cancel: Settings, Plan, Manage plan, then Manage subscription.", "Done"],
    inTrialAbsent: ["You’re in", "I’ll be listening.", "Cancel by Tue 5 Jan and it stays free.", "To cancel: Settings, Plan, Manage plan, then Manage subscription.", "Done"],
    /* the day to cancel by has gone, or our server could not say it: no date is made up */
    inTrialNoDate: ["You’re in", "I’ll be listening.", "To cancel: Settings, Plan, Manage plan, then Manage subscription.", "Done"],
  });

  it("a trial on a phone whose notifications were already off says what one that is refused now does", () => {
    const off = read(app({ reach: "denied", unlocked: { kind: "trial", end: new Date(2027, 0, 6, 9, 30), cancelBy: new Date(2027, 0, 5), environment: "Production" } }));
    expect(off).toEqual(read(APP.inTrialDenied));
    expect(off[3]).toBe(SHEET_V2_COPY.deniedLine);
  });

  it("the billed price is the plan's own, marked as the largest money in its row (App Review 3.1.2), never crossed out", () => {
    const drawn = html(APP.trial);
    expect(drawn.match(/<b data-look="paywall-plan-price">[^<]+<\/b>/g)).toEqual(["79.99", "12.99", "4.99"].map((p) => `<b data-look="paywall-plan-price">A$${p}</b>`));
    for (const el of [...Object.values(APP), ...Object.values(WEB)]) expect(html(el)).not.toMatch(/<(s|del|strike)\b|line-through/);
  });

  it("what our own checkout or an invite code would sell is never said here, and nobody is hurried, in any state", () => {
    for (const [name, el] of Object.entries(APP)) expect(read(el, true).join(" "), name).not.toMatch(/invite|Stripe|I have a code|drops every|month 7/i);
    for (const [name, el] of [...Object.entries(APP), ...Object.entries(WEB)]) expect(read(el, true).join(" "), name).not.toMatch(/most popular|best value|only today|hurry|last chance|expires|limited/i);
  });
});

describe("your plan", () => {
  const ROW = "Card and receipts | Opens Stripe, then brings you back.";
  const APPLE = ["Billed by Apple.", "Manage subscription | Cancel or change it in Apple’s subscriptions."];
  holds(PLAN, {
    running: ["A$10.99 this month", "Month 3. A$9.99 from 23 Jan.", "(img) Month 3. A$10.99 now, A$9.99 from 23 January, A$6.99 from 23 April.", ROW, "Cancel plan"],
    lowest: ["A$6.99 this month", "Month 9. Your lowest price, every month from here.", "(img) Month 9. A$6.99 now, your lowest price.", ROW, "Cancel plan"],
    ending: ["Premium until 23 Jan", "Then the plan ends. Keep it and month 4 is A$9.99.", "(img) Month 3. A$10.99 now. The plan ends on 23 January.", ROW, "Keep my plan"],
    declined: ["Card declined", "Premium stays on while month 4’s A$9.99 is retried.", "(img) Month 3. Month 4’s A$9.99 is being retried.", "Receipts", "Cancel plan", "Update card"],
    declinedEnding: ["Card declined", "The plan is set to end. Premium runs to 23 Jan if month 4’s A$9.99 goes through.", "(img) Month 3. Month 4’s A$9.99 is being retried, and the plan is set to end.", ROW, "Keep my plan"],
    unpaid: ["Card declined", "Premium is off until month 4’s A$9.99 goes through.", "(img) Month 3. Premium is off until month 4’s A$9.99 goes through.", "Receipts", "Cancel plan", "Update card"],
    unpaidEnding: ["Card declined", "Premium is off until month 4’s A$9.99 goes through, and the plan ends on 23 Jan.", "(img) Month 3. Premium is off until month 4’s A$9.99 goes through. The plan ends on 23 January.", ROW, "Keep my plan"],
    pending: ["Payment pending", "Premium switches on once your first payment goes through.", "(img) Month 1. A$12.99 once the first payment goes through.", ROW],
    over: ["Your plan has ended", "A new one starts at month 1, A$12.99."],
    /* it asks once, and says what is kept and what a new plan costs; a declined plan ends now, and that is said first */
    asking: ["Cancel your plan?", "Premium runs to 23 Jan. If the plan ends, the next one starts at A$12.99.", "Keep my plan", "Cancel plan"],
    cancelling: ["Cancel your plan?", "Premium runs to 23 Jan. If the plan ends, the next one starts at A$12.99.", "Keep my plan", "Cancel plan"],
    askingFailed: ["Cancel your plan?", "Your plan ends now, and the declined charge is cancelled. The next one starts at A$12.99.", "Stripe didn't answer. Try again.", "Keep my plan", "Cancel plan"],
    cancelled: ["Cancelled", "Premium runs to 23 Jan.", "Done"],
    kept: ["You’re staying", "Month 4 is A$9.99 from 23 Jan.", "Done"],
    /* in the app, a plan bought on the web: no price and no card, and it can still be cancelled */
    keeping: ["Premium until 23 Jan", "Then the plan ends. Keep it and month 4 is A$9.99.", "(img) Month 3. A$10.99 now. The plan ends on 23 January.", "Card and receipts | Opens Stripe, then brings you back.", "Keep my plan"],
    toStripe: ["A$10.99 this month", "Month 3. A$9.99 from 23 Jan.", "(img) Month 3. A$10.99 now, A$9.99 from 23 January, A$6.99 from 23 April.", "Card and receipts | One moment…", "Cancel plan"],
    app: ["Renews 23 Jan", "Bought on the web.", "Cancel plan"],
    appAsking: ["Cancel your plan?", "Premium runs to 23 Jan.", "Keep my plan", "Cancel plan"],
    appEnding: ["Premium until 23 Jan", "Then the plan ends."],
    /* the App Store's: only Apple changes it */
    apple: ["Renews 14 Jan", ...APPLE],
    appleTrial: ["Free trial, then renews Thu 14 Jan", ...APPLE],
    appleEnding: ["Premium until 14 Jan", "Then the plan ends.", APPLE[1]],
    appleGrace: ["Payment declined", "Premium stays on while Apple retries, until 8 Jan.", APPLE[1]],
    appleRetry: ["Payment declined", "Premium is off until Apple renews it. Update the payment method in your Apple Account.", APPLE[1]],
  });
});
