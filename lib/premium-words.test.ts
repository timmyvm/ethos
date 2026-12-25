import { describe, expect, it } from "vitest";
import { CANCEL_PATH } from "./plan-view";
import { APP, PLAN, WEB, app, html, plans, read, web } from "./test-stubs/premium-sheets";
import { PREMIUM_WEEKLY } from "./premium-plans";

/**
 * Every word about money, in every state it can be in, in the order it is read, so that
 * no fact Apple or Stripe asks for (the price and its period, the trial and what it turns
 * into, that it renews by itself, how to cancel, Restore, the terms) can go missing,
 * change, or move behind something less important, whatever the sheet comes to look like.
 *
 * Each list is what somebody hears going through the sheet from the top: the words, and
 * for a picture or a slider the sentence it says. " | " stands before a second line and
 * before a price at the end of a row. A line here that has to change is a change to what
 * people are told about money. Read it as one.
 */
const CLOSING = "Money never buys a star, a day in a row or a higher score.";
/* a sleeve says its name; the rest of it is heard once it has been pressed (lib/premium-sheet.test.ts) */
const SCORED = "Every recording scored", GAMES = "Every game, every day", LOG = "Your whole Log", SKILLS = "Four more skills", BOSS = "The weekly boss, any day";
/** The crate, and what is painted on it: the subscription's own title (3.1.2). */
const crate = (...sleeves: string[]) => [...sleeves, "Ethos Premium"];
/** Under the plans, a line each. The first is only there where the crate has three (app/globals.css `data-fourth`). */
const under = (fourth: string, ...rest: string[]) => [fourth, ...rest].map((s) => `And ${s[0].toLowerCase()}${s.slice(1)}`);
const FREE = "Free: 3 scores a day, 7 days of your Log";

/** Every state is described, and nothing is described that is not a state. */
function holds(states: Record<string, Parameters<typeof read>[0]>, said: Record<string, string[]>) {
  it("every state it can be in is here", () => expect(Object.keys(said).sort()).toEqual(Object.keys(states).sort()));
  it.each(Object.keys(said))("%s", (name) => expect(read(states[name])).toEqual(said[name]));
}

describe("the Premium sheet on the web", () => {
  /* what it costs is the title, and it is in the small print: the key only starts it */
  const TITLE = "A$12.99 a month, and less each month";
  const PRICE = [
    "Your price drops every month you stay",
    "Month 1 A$12.99, month 2 A$11.99, month 3 A$10.99, month 4 A$9.99, month 5 A$8.99, month 6 A$7.99, month 7 on A$6.99.",
    "(slider) Your price by month: Month 1, today, A$12.99",
  ];
  const MORE = [FREE, "I have a code", CLOSING];
  const OFFER = [TITLE, ...crate(SCORED, GAMES, LOG, SKILLS), ...PRICE, ...under(SKILLS, BOSS, "What the camera saw"), ...MORE];
  const AGREE = "Renews monthly until you cancel in the app. If a plan ends, the next starts at A$12.99.";
  const START = [AGREE, "Start Premium", "Not now"];
  const DECLINED = ["Your card was declined", "Put another one in and Premium comes straight back. Everything you’ve made is still here."];
  const CODE = ["Invite code", "Invite code", "Exactly as you got it, capitals and all."];
  holds(WEB, {
    rest: [...OFFER, ...START],
    /* what they pressed is the first of them, and this phone cannot film them */
    pressedSkills: [TITLE, ...crate(SKILLS, SCORED, GAMES, LOG), ...PRICE, ...under(LOG, BOSS), ...MORE, ...START],
    busy: [...OFFER, ...START],
    /* on the one line over the key, which says what to do about it */
    error: [...OFFER, AGREE, "It didn’t open. Nothing was charged.", "Try again", "Not now"],
    opening: [...OFFER, AGREE, "You already have a plan. Opening your card.", "Start Premium", "Not now"],
    /* a plan that is held is told so: no list, no price, and never a second plan */
    unpaid: [...DECLINED, "Update card", "Not now"],
    unpaidFailed: [...DECLINED, "Stripe didn’t open. Try again in a minute.", "Try again", "Not now"],
    pending: ["Your bank is still checking", "Premium turns on by itself when they’re done.", "One moment", "Not now"],
    /* the key says what it is waiting for */
    code: [...CODE, "Type your code", "Not now"],
    codeTyped: [...CODE, "Unlock", "Not now"],
    codeWrong: [...CODE.slice(0, 2), "That code doesn’t match. Check it and try again.", "Unlock", "Not now"],
    codeBusy: [...CODE, "Unlock", "Not now"],
    account: ["Premium needs an account", "Make one and you’ll come back here.", "Create an account", "I already have one"],
    in: ["You’re in", "Everything’s open.", "Done"],
    /* the key does what they came for */
    inGoes: ["You’re in", "Everything’s open.", "Play Interview"],
  });

  it("at another month: the day it starts, and what a screen reader hears; the title still says what month 1 costs, because that is what Start starts", () => {
    const el = web({ month: 4 });
    expect(read(el)).toContain("(slider) Your price by month: Month 4, from 23 March, A$9.99");
    expect(read(el)[0]).toBe(TITLE);
    const seen = read(el, true).join(" ");
    expect(seen).toContain("Month 4, from 23 Mar");
    /* every month's price is on its step, whichever is picked, and the last says that it goes on */
    for (const price of ["12.99", "11.99", "10.99", "9.99", "8.99", "7.99", "6.99"]) expect(seen).toContain(price);
    expect(seen).toContain("Jun on");
  });
});

describe("the Premium sheet in the iPhone app", () => {
  const PLANS = ["Yearly | Save 48% | A$79.99 a year | A$6.67 a month", "Monthly | A$12.99 a month", "Weekly | A$4.99 a week"];
  const ASKS = ["Questions", "Is it worth it?", "Can I get a refund?"];
  /* what the key agrees to is over it, with the licence and the policy it is under in the same breath (3.1.2) */
  const agree = (terms: string) => `${terms} Renews automatically until you cancel in Settings, Plan. Terms of Use, Privacy`;
  const WHEN = "Free until 6 Jan. I’ll remind you on 4 Jan. Cancel by then and it costs nothing.";
  const further = (cancel: string, restored?: string) => [...ASKS, cancel, `Restore purchases${restored ? ` | ${restored}` : ""}`, CLOSING];
  const FOUR = crate(SCORED, GAMES, LOG, SKILLS), REST = [...under(SKILLS, BOSS), FREE];
  /* the title is the offer: how long it is free and, in the same size, what it costs after (3.1.2), of the plan that is picked */
  const offer = (then: string, { when = WHEN, restored, four = FOUR }: { when?: string; restored?: string; four?: string[] } = {}) => [`2 weeks free, then ${then}`, ...four, when, ...PLANS, ...REST, ...further("What if I forget to cancel?", restored), agree(`No payment due now. Ethos Premium, 2 weeks free, then ${then}.`)];
  const TRIAL = offer("A$79.99 a year");
  const TAP = ["Start 2 weeks free", "Not now"];
  const PLAIN = [...further("How do I cancel?"), agree("Ethos Premium, A$79.99 a year."), "Subscribe", "Not now"];
  /* no trial for this Apple Account: the title has said the first thing it gives, so the crate has the boss for it, and what free gives stands where the dates would */
  const NAMED = ["Every recording scored, every day", ...crate(GAMES, LOG, SKILLS, BOSS), FREE, ...PLANS, ...under(BOSS), ...PLAIN];
  const NONE = "Nothing to restore on this Apple Account. If another one paid, sign in to it in the Settings app, then try again.";
  const KEPT = ["Your money is safe", "Apple has it and I can’t see it yet.", "Look again", "Write to us"];
  const IN = ["You’re in", "Everything’s open."];
  holds(APP, {
    trial: [...TRIAL, ...TAP],
    /* every price about the trial is the picked plan's */
    monthly: [...offer("A$12.99 a month"), ...TAP],
    /* a phone that will not ring says the day to keep, never that it will */
    trialSilent: [...offer("A$79.99 a year", { when: "Free until 6 Jan. Cancel by 4 Jan and it costs nothing." }), ...TAP],
    /* somebody with ten or more, the oldest of them behind the free Log */
    counted: [...offer("A$79.99 a year", { four: crate(SCORED, GAMES, `${LOG}, 82 recordings`, SKILLS) }), ...TAP],
    noTrial: NAMED,
    trialOff: NAMED,
    tasted: ["Interview, any day", ...FOUR, "With Premium, or play it free tomorrow.", ...PLANS, ...REST, ...PLAIN],
    /* StoreKit has not answered: no price and no trial is said */
    loading: [...FOUR, ...REST, ...further("How do I cancel?"), "Subscribe", "Not now"],
    /* and where it has nothing, that is the page: nothing is for sale on it */
    lost: ["Premium didn’t load", "The App Store didn’t answer.", "Try again"],
    lostAgain: ["Premium didn’t load", "Still nothing from the App Store. Look again later, or write to us.", "Try again", "Write to us"],
    busy: [...TRIAL, ...TAP],
    restoring: [...TRIAL, ...TAP],
    restoredNone: [...offer("A$79.99 a year", { restored: NONE }), ...TAP],
    failed: [...TRIAL, "The App Store didn’t take it.", "Try again", "Not now"],
    failedAgain: [...TRIAL, "Still no luck. Write to us", "Try again", "Not now"],
    offline: [...TRIAL, "You’re offline. Connect, then try again.", "Try again", "Not now"],
    testOnly: [...TRIAL, "Test purchases only work on test accounts.", ...TAP],
    /* bought: nothing is for sale any more, and no date is guessed about it */
    pending: ["Waiting for a yes", "It turns on by itself when they say so.", "Done"],
    kept: KEPT,
    checking: KEPT,
    /* the press is seen to have done something */
    looked: [KEPT[0], "Not yet. I look again each time Ethos opens, and Premium turns on by itself.", ...KEPT.slice(2)],
    refused: [KEPT[0], "Apple has it, and something on my side won’t match it to you. Write to us and we’ll put it right.", "Write to us", "Not now"],
    other: ["This plan is on t•••@gmail.com", "Sign in there to use it. What’s on this account stays on this account.", "Sign in there", "Not now"],
    account: ["Premium needs an account", "Make one and you’ll come back here.", "Create an account", "I already have one"],
    have: [...IN, "Done"],
    in: [...IN, "Done"],
    inGoes: [...IN, "Play Interview"],
    inTrial: [...IN, "Free until 6 January. I’ll remind you on the 4th.", "Done"],
    /* what the phone did about reminding them, whichever way it went: never a promise it cannot keep */
    inTrialAsking: [...IN, "Free until 6 January.", "Done"],
    inTrialDenied: [...IN, "Free until 6 January. Cancel by the 4th and you pay nothing.", "Done"],
    inTrialAbsent: [...IN, "Free until 6 January. Cancel by the 4th and you pay nothing.", "Done"],
    /* our server could not say the day: none is made up */
    inTrialNoDate: [...IN, "Done"],
  });

  it("the billed price is the plan's own, marked as the largest money in its row (App Review 3.1.2), and never crossed out", () => {
    const drawn = html(APP.trial);
    expect(drawn.match(/<b data-look="paywall-plan-price">[^<]+<\/b>/g)).toEqual(["79.99", "12.99", "4.99"].map((p) => `<b data-look="paywall-plan-price">A$${p}</b>`));
    for (const el of [...Object.values(APP), ...Object.values(WEB)]) expect(html(el)).not.toMatch(/<(s|del|strike)\b|line-through/);
  });

  it("what it costs is said over the key and in the title in one breath with the trial, whichever plan is picked", () => {
    for (const [picked, price] of [[plans(true)[0].id, "A$79.99 a year"], [plans(true)[1].id, "A$12.99 a month"], [PREMIUM_WEEKLY, "A$4.99 a week"]] as const) {
      const said = read(app({ picked }));
      expect(said[0]).toBe(`2 weeks free, then ${price}`);
      expect(said.find((s) => s.startsWith("No payment due now."))).toContain(`2 weeks free, then ${price}.`);
    }
  });

  it("what our own checkout or an invite code would sell is never said here, and nobody is hurried, in any state", () => {
    for (const [name, el] of Object.entries(APP)) expect(read(el, true).join(" "), name).not.toMatch(/invite|Stripe|\bcode\b|drops every|month 7/i);
    for (const [name, el] of [...Object.entries(APP), ...Object.entries(WEB)]) expect(read(el, true).join(" "), name).not.toMatch(/most popular|best value|only today|hurry|last chance|expires|limited/i);
  });
});

describe("your plan", () => {
  const STRIPE = "Card and receipts | Opens Stripe, then brings you back.";
  const KEEP = "Keep Premium after all";
  const OUT = "Cancel Premium";
  /* why the picture under it goes down, for as long as it does */
  const MONTH3 = ["Premium", "Your price drops a little every month you stay.", "A$9.99 from 23 January."];
  const STEPS3 = "(img) Month 3. A$10.99 now, A$9.99 from 23 January, A$6.99 from 23 April.";
  const DECLINED = "Your card was declined";
  const asked = (goes: string, stays = "") => ["Cancel Premium?", "Goes", goes, "Stays", `Every recording and star, and your days in a row.${stays}`, "Cancel it", "Keep Premium"];
  const APPLE = "Manage it with Apple | Change it or cancel it there.";
  holds(PLAN, {
    /* what is paid now stands on its step, which the picture's sentence says; the words say only what comes next */
    running: [...MONTH3, STEPS3, STRIPE, OUT],
    lowest: ["Premium", "Your lowest price, for as long as you stay.", "(img) Month 9. A$6.99 now, your lowest price.", STRIPE, OUT],
    ending: ["Cancelled", "It’s on until 23 January.", `${KEEP} | A$9.99 from 23 January, as before`, STRIPE],
    declined: [DECLINED, "Premium is still on for now. Put another one in and it stays that way.", "Update card", OUT],
    declinedEnding: ["Cancelled", "It’s on until 23 January if the A$9.99 that was declined goes through.", KEEP, STRIPE],
    unpaid: [DECLINED, "Put another one in and Premium comes straight back. Everything you’ve made is still here.", "Update card", OUT],
    unpaidEnding: ["Cancelled", "Premium is off, and the plan ends on 23 January.", KEEP, STRIPE],
    pending: ["Your bank is still checking", "Premium turns on by itself when they’re done.", "One moment", STRIPE],
    over: ["Your plan has ended", "Everything you’ve made is still here.", "Done"],
    /* asked once: what goes and when, what a new plan costs, and what stays. A declined one ends now, and that is said first */
    asking: asked("Scores past 3 a day, and your Log past 7 days, on 23 January. A new plan starts at A$12.99."),
    askingDeclined: asked("Premium, now. A new plan starts at A$12.99.", " What was declined is never taken."),
    keeping: ["Cancelled", "It’s on until 23 January.", `${KEEP} | A$9.99 from 23 January, as before`, STRIPE],
    toStripe: [...MONTH3, STEPS3, "Card and receipts | One moment…", OUT],
    failed: [...MONTH3, "Stripe didn’t open. Try again in a minute.", STEPS3, STRIPE, OUT],
    /* in the app, a plan bought on the web: no price and no card, and it can still be cancelled */
    app: ["Premium", "It renews on 23 January. You bought it on the web.", OUT],
    appAsking: asked("Scores past 3 a day, and your Log past 7 days, on 23 January."),
    appEnding: ["Cancelled", "It’s on until 23 January."],
    /* and nothing here can mend one that was declined: it is only looked for again */
    appDeclined: ["Your payment was declined", "Premium is still on while it’s tried again.", "Look again", OUT],
    /* the App Store's: only Apple changes it */
    apple: ["Premium", "Yearly. It renews on 14 January, and Apple bills it.", APPLE],
    appleTrial: ["Premium", "Cancel by Mon 11 Jan and it stays free", "Then it renews on 14 January, and Apple bills it.", APPLE],
    appleEnding: ["Cancelled", "It’s on until 14 January.", "Manage it with Apple | Turn it back on there."],
    appleGrace: ["Your payment was declined", "Premium is still on while Apple tries again, until 8 January.", "Manage it with Apple"],
    appleRetry: ["Your payment was declined", "Premium is off for now. Change how you pay in your Apple Account and it comes back by itself.", "Manage it with Apple"],
  });

  it("the way to cancel Apple's plan is said everywhere by the name of the row that does it", () => {
    expect(CANCEL_PATH.endsWith(APPLE.split(" | ")[0])).toBe(true);
  });
});
