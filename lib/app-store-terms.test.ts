import { readFileSync } from "node:fs";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppStoreTerms, TermsBilling, WebTerms } from "@/components/TermsBilling";
import { APP_STORE_PLAN_TERMS, APP_STORE_TRIAL_TERMS, TERMS_HELD_LEADS, TERMS_HELD_SHAPES, TRIAL_CANCEL_SENTENCE, heldShape, introReadOf, offerProduct, termsLinesFor } from "./app-store-terms";
import { DAILY_GRANT } from "./metering";
import { INTRO_READ_TIMEOUT_MS } from "./native-store";
import { CANCEL_HELP } from "./paywall-v2-copy";
import { MANAGE_COPY } from "./plan-view";
import { FLOOR_MONTH, LADDER_CENTS, formatAud, totalForMonths } from "./pricing";

/*
 * Terms' App Store section. Wherever StoreKit says Premium has an introductory offer,
 * Billing, Renewal and Cancelling say what a trial does, because StoreKit gives an
 * eligible buyer the free weeks whichever sheet sold it. The trial's lines are
 * conditional ("if you start with one"), so they are true with or without an offer,
 * and stand once the read has failed or outlived its ceiling; while it is out inside
 * the ceiling the three lines are held as bars (#797), so a page that will say the
 * plans' own lines never paints the trial's first.
 */
describe("where Terms say the trial", () => {
  const WEEK = { price: 0, priceString: "A$0.00", paymentMode: 0, periods: 1, period: { unit: "week", count: 1 } } as const;

  it("when the product read says Premium has an introductory offer, eligible or not", () => {
    expect(introReadOf({ intro: WEEK })).toBe("offer");
    for (const waiting of [true, false]) expect(termsLinesFor("offer", waiting)).toBe("trial");
  });

  it("the plans' own lines when the read says it has none, or StoreKit knows no such product", () => {
    expect(introReadOf({ intro: null })).toBe("none");
    expect(introReadOf(null)).toBe("none");
    for (const waiting of [true, false]) expect(termsLinesFor("none", waiting)).toBe("plain");
  });

  it("while the read is out inside its ceiling: Billing, Renewal and Cancelling held, never the trial's lines first", () => {
    expect(introReadOf(undefined)).toBe("unknown");
    expect(termsLinesFor("unknown", true)).toBe("held");
    expect(TERMS_HELD_LEADS).toEqual(["Billing.", "Renewal.", "Cancelling."]);
  });

  it("once the read has failed or outlived its ceiling: the trial's conditional lines, true either way", () => {
    expect(termsLinesFor("unknown", false)).toBe("trial");
  });
});

describe("the trial's lines", () => {
  const { billing, renewal, cancelling } = APP_STORE_TRIAL_TERMS;

  it("Billing: nothing charged on confirming a free trial; the first charge when it ends", () => {
    expect(billing).toBe(
      "Apple charges your Apple Account when you confirm the purchase, or when the free trial ends if you start with one, then again each time your weekly, monthly or yearly plan renews."
    );
    expect(billing).not.toMatch(/when you confirm the purchase, then again/);
  });

  it("Renewal: Apple's 24 hours, before the trial's end or the paid month's", () => {
    expect(renewal).toBe(
      "It renews automatically until you turn renewal off, at least 24 hours before the end of the free trial or the week, month or year you’ve paid for."
    );
  });

  it("Cancelling: the way there by the names that stand on it, then what a cancelled trial keeps", () => {
    expect(cancelling).toBe(`In Ethos, Settings, Plan, then ${MANAGE_COPY.apple} opens your Apple Account’s subscriptions, where you cancel. ${TRIAL_CANCEL_SENTENCE}`);
    expect(CANCEL_HELP).toContain(MANAGE_COPY.apple);
    expect(cancelling).not.toMatch(/stays on to the end of the month you've paid for/);
  });

  it("keeps COPY-RULES: no em dash, none of the banned words, no promise", () => {
    for (const line of Object.values(APP_STORE_TRIAL_TERMS)) {
      expect(line).not.toMatch(/\u2014/);
      expect(line).not.toMatch(/\b(gym|workouts?|drills?|reps?|training)\b/i);
      expect(line).not.toMatch(/\b(guarantee|nobody|only app)\b/i);
      expect(line).not.toMatch(/\$|\d+\.\d\d/);
    }
  });
});

/*
 * The held bars (#801): sized like the trial's words, the longer answer,
 * without carrying them, so a page that settles on the plans' own lines never
 * held a trial word to find, select or copy while StoreKit was read.
 */
describe("the held bars", () => {
  const lines = [APP_STORE_TRIAL_TERMS.billing, APP_STORE_TRIAL_TERMS.renewal, APP_STORE_TRIAL_TERMS.cancelling];

  it("carry no letter, digit or mark: only no-break spaces, with the words' own breaks between them", () => {
    expect(TERMS_HELD_SHAPES).toHaveLength(3);
    for (const [i, shape] of TERMS_HELD_SHAPES.entries()) {
      expect(shape).toBe(heldShape(lines[i]));
      expect(shape).toMatch(/^[\u00A0 ]+$/);
      expect(shape).not.toMatch(/[\p{L}\p{N}\p{P}]/u);
      // Word for word: the bar breaks where the sentence would.
      expect(shape.split(" ").length).toBe(lines[i].split(" ").length);
      expect(shape.split(" ").every((w) => w.length > 0)).toBe(true);
    }
  });

  it("weigh each character by its width in the face: narrow ones one space, most two, wide ones three", () => {
    expect(heldShape("il")).toBe("\u00A0\u00A0");
    expect(heldShape("ae")).toBe("\u00A0".repeat(4));
    expect(heldShape("mW")).toBe("\u00A0".repeat(6));
    expect(heldShape("a b")).toBe("\u00A0\u00A0 \u00A0\u00A0");
  });
});

describe("TermsBilling draws them (components/TermsBilling.tsx)", () => {
  const src = readFileSync("components/TermsBilling.tsx", "utf8");
  const words = (el: ReactElement) => renderToStaticMarkup(el).replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

  it("reads StoreKit's three plans once the shell sells, and draws by what they say of the offer: no switch and no shell's version decides", () => {
    expect(src).toMatch(/products\(PREMIUM_PRODUCT_IDS\)/);
    expect(src).toMatch(/offerProduct\(premiumOrder\(r\.products\)\)/);
    expect(src).toMatch(/setIntro\(introReadOf\(/);
    expect(src).toMatch(/<AppStoreTerms lines=\{termsLinesFor\(intro, waiting\)\} \/>/);
    expect(src).not.toMatch(/trialCopyOn|navigator\.userAgent/);
  });

  it("holds the three lines while the read is out, for the read's own ceiling, then lets the answer or the trial's lines stand", () => {
    // The plan's own ceiling (#783): one tempo for every StoreKit read.
    expect(src).toMatch(/setTimeout\([\s\S]{0,80}setWaiting\(false\)[\s\S]{0,20}INTRO_READ_TIMEOUT_MS\)/);
    expect(INTRO_READ_TIMEOUT_MS).toBeLessThanOrEqual(5000);
  });

  it("held: a busy list whose leads stand and whose words are bars nobody can select, find or hear; the other four lines never wait", () => {
    const html = renderToStaticMarkup(createElement(AppStoreTerms, { lines: "held" }));
    expect(html).toMatch(/<ul[^>]+aria-busy="true"/);
    expect(html.match(/data-look="terms-held"/g)).toHaveLength(3);
    expect(html.match(/<span aria-hidden="true" class="skeleton skeleton-text [^"]*select-none">/g)).toHaveLength(3);
    const said = words(createElement(AppStoreTerms, { lines: "held" }));
    for (const line of [...Object.values(APP_STORE_TRIAL_TERMS), ...Object.values(APP_STORE_PLAN_TERMS)]) expect(said).not.toContain(line);
    for (const lead of ["Billing.", "Renewal.", "Cancelling.", "A declined payment. Apple retries it", "Refunds. Apple handles refunds", "Deleting your account. Premium goes with the account.", "Apple’s terms."]) expect(said).toContain(lead);
  });

  it("each answer draws its own three lines, whole, and none of the other's", () => {
    for (const [lines, mine, theirs] of [
      ["trial", APP_STORE_TRIAL_TERMS, APP_STORE_PLAN_TERMS],
      ["plain", APP_STORE_PLAN_TERMS, APP_STORE_TRIAL_TERMS],
    ] as const) {
      const said = words(createElement(AppStoreTerms, { lines }));
      for (const [lead, line] of [["Billing.", mine.billing], ["Renewal.", mine.renewal], ["Cancelling.", mine.cancelling]] as const) expect(said).toContain(`${lead} ${line}`);
      for (const line of Object.values(theirs)) expect(said).not.toContain(line);
    }
  });

  it("what follows them is the same whatever StoreKit says: a declined payment, refunds, deleting the account, Apple's licence", () => {
    for (const lines of ["trial", "plain", "held"] as const) {
      const html = renderToStaticMarkup(createElement(AppStoreTerms, { lines }));
      const said = words(createElement(AppStoreTerms, { lines }));
      expect(said).toContain(
        "A declined payment. Apple retries it, and Premium stays on through Apple’s grace period while it does." +
          "Refunds. Apple handles refunds for purchases made in the app, under Apple’s own rules." +
          "Deleting your account. Premium goes with the account. The subscription keeps billing until you cancel it with Apple." +
          "Apple’s terms. A purchase in the app is also under Apple’s standard licence agreement."
      );
      expect(html).toContain('href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"');
    }
  });

  it("where StoreKit says no offer: the three plans' lines, each the week, month or year a plan runs, never a month alone", () => {
    expect(APP_STORE_PLAN_TERMS.billing).toBe("Apple charges your Apple Account when you confirm the purchase, then again each time your weekly, monthly or yearly plan renews.");
    expect(APP_STORE_PLAN_TERMS.renewal).toBe("It renews automatically until you turn renewal off, at least 24 hours before the end of the week, month or year you’ve paid for.");
    expect(APP_STORE_PLAN_TERMS.cancelling).toMatch(/stays on to the end of the week, month or year you’ve paid for\.$/);
    expect(src.replace(/\s+/g, " ")).toContain("Premium is an auto-renewing subscription sold through the App Store, weekly, monthly or yearly, at the price the App Store shows before you subscribe.");
    for (const line of Object.values(APP_STORE_PLAN_TERMS)) expect(line).not.toMatch(/\btrial\b|\u2014|\$|\d+\.\d\d/);
  });

  it("offerProduct: the first plan that carries the offer, else the first, else none", () => {
    expect(offerProduct([{ intro: null }, { intro: { price: 0 } as never }])).toEqual({ intro: { price: 0 } });
    expect(offerProduct([{ intro: null, id: "a" } as never, { intro: null, id: "b" } as never])).toEqual({ intro: null, id: "a" });
    expect(offerProduct([])).toBeNull();
  });
});

/*
 * The web's terms are what Stripe charges and what the server does: every price from
 * lib/pricing.ts, and each promise in the words the terms were agreed in.
 */
describe("the web's terms (components/TermsBilling.tsx)", () => {
  const html = renderToStaticMarkup(createElement(WebTerms));
  const said = html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&nbsp;|\u00a0/g, " ").replace(/\s+/g, " ");

  it("the price of every month in a row, and the first year's total, from the prices we charge", () => {
    LADDER_CENTS.forEach((cents, i) => expect(said).toContain(`${i + 1 === FLOOR_MONTH ? `${FLOOR_MONTH} on` : i + 1} ${formatAud(cents)}`));
    expect(said).toMatch(/Month Price 1 A\$12\.99/);
    expect(said).toContain(`Your first 12 months ${formatAud(totalForMonths(12))}`);
    expect(html).toMatch(/<caption[^>]*>Premium’s price for each month in a row on one plan<\/caption>/);
  });

  it("every promise, whole", () => {
    for (const line of [
      "Renewal. The plan renews each month on the day you started it, until you cancel. In a shorter month it renews on the last day. Stripe charges your card on that day.",
      "Months in a row. Your price goes by the months you’ve paid in a row on one plan. From month 7 it stays at A$6.99 for as long as you keep it.",
      "Cancelling. Cancel any time: Settings, Plan, then Cancel Premium. Premium stays on to the end of the month you’ve paid for, then the plan ends. If a payment was declined, the plan ends as soon as you cancel, and the declined charge is cancelled.",
      "A declined payment. We retry it for about two weeks. Premium stays on while we do, and your plan keeps its month and its price. If the payment still fails, the plan ends.",
      "Starting again. If a plan ends, the next one starts at month 1, A$12.99.",
      "Price changes. If our prices change, we’ll email you at least 30 days before. A change never touches a month you’ve already paid for.",
      "Refunds. We don’t refund part of a month, except where the Australian Consumer Law says we must.",
      "Bought in the iPhone app. Apple bills that plan, under the App Store’s terms, and it is cancelled in your Apple Account’s subscriptions.",
    ])
      expect(said).toContain(line);
  });

  it("draws nothing priced before it knows where it is: the server's page has no price in it, and all the room the prices will take", () => {
    const server = renderToStaticMarkup(createElement(TermsBilling));
    expect(server).toContain('data-terms-billing="unknown"');
    expect(server.replace(/<[^>]+>/g, " ")).not.toMatch(/\$|\d\.\d\d/);
    expect(server).toContain('<div aria-busy="true"><table class="terms-prices" aria-hidden="true">');
    /* row for row and point for point what comes, each a run of no-break spaces its words' length */
    const shape = (h: string) => [h.match(/<tr>/g)!.length, h.match(/<li>/g)!.length];
    expect(shape(server)).toEqual(shape(html));
    expect(server).toContain(heldShape("Your first 12 months"));
    expect(server.match(/skeleton-text/g)!.length).toBeGreaterThan(25);
  });

  it("says what is free from the meter's own number, before anything about money, and what money never buys", () => {
    const server = renderToStaticMarkup(createElement(TermsBilling)).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(DAILY_GRANT).toBe(3);
    expect(server).toContain("Talking is free, and so are your first three numbers a day.");
    expect(server).toContain("Coins, stars, days in a row and scores are never for sale. You earn every one of them by practising.");
    expect(server).not.toMatch(/core loop|streaks/);
  });
});
