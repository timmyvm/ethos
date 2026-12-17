import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NATIVE_CANCEL_ANSWER_TRIAL, TRIAL_CANCEL_SENTENCE } from "@/content/settings-help";
// @ts-expect-error: the gate's App Store stub is plain JavaScript.
import { termsGoldenWritable } from "../scripts/app-store-stub.mjs";
import { APP_STORE_PLAN_TERMS, APP_STORE_TRIAL_TERMS, TERMS_HELD_LEADS, TERMS_HELD_SHAPES, heldShape, introReadOf, offerProduct, termsLinesFor } from "./app-store-terms";
import { INTRO_READ_TIMEOUT_MS } from "./native-store";

/*
 * Terms' App Store section during the free trial (paywall v2; COPY-RULES,
 * True or gone: Terms change in the same commit as the code). Where the
 * app can sell a trial, Billing, Renewal and Cancelling say what a trial
 * does; everywhere else the section is as it was, byte for byte
 * (check-app-money's Terms golden holds the drawn page).
 */

/*
 * Where Terms say the trial (#793): wherever StoreKit says Premium has an
 * introductory offer, in any app shell under any flag, because StoreKit
 * gives an eligible buyer the free week whichever sheet sold it (a 1.0.0
 * shell's v1 sheet during R1 included: the same capgo 9.0.1 reports the
 * offer in both shells). The trial's lines are conditional ("if you start
 * with one"), so they are true with or without an offer, and stand once
 * the read has failed or outlived its ceiling; while it is out inside the
 * ceiling the three lines are held as a skeleton (#797, #783's pattern),
 * so a page that will draw v1's lines never paints the trial's first.
 * Where StoreKit says there is none, v1's lines, byte for byte
 * (check-app-money's Terms golden).
 */
describe("where Terms say the trial", () => {
  const WEEK = { price: 0, priceString: "A$0.00", paymentMode: 0, periods: 1, period: { unit: "week", count: 1 } } as const;

  it("when the product read says Premium has an introductory offer, eligible or not", () => {
    expect(introReadOf({ intro: WEEK })).toBe("offer");
    for (const waiting of [true, false]) expect(termsLinesFor("offer", waiting)).toBe("trial");
  });

  it("v1's lines when the read says it has none, or StoreKit knows no such product", () => {
    expect(introReadOf({ intro: null })).toBe("none");
    expect(introReadOf(null)).toBe("none");
    for (const waiting of [true, false]) expect(termsLinesFor("none", waiting)).toBe("v1");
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

/*
 * The Terms golden (scripts/golden/terms-app-store-v1.html) is the section
 * 1.0.0 was reviewed with. GOLDEN_WRITE may write it only from a build
 * with both flags unset, and only when the drawn lines say no trial
 * (#794), so a run on any other build can never put the trial's lines in it.
 */
describe("the Terms golden's writer", () => {
  const V1 = ["Billing. Apple charges your Apple Account when you confirm the purchase, then again each month on the day it renews."];
  const TRIAL = [`Billing. ${APP_STORE_TRIAL_TERMS.billing}`];

  it("writes only from a flags-unset build whose section says no trial", () => {
    expect(termsGoldenWritable({ v2Flag: undefined, trialCopyFlag: undefined, lines: V1 })).toBe(true);
    expect(termsGoldenWritable({ v2Flag: "", trialCopyFlag: "", lines: V1 })).toBe(true);
  });

  it("refuses with either flag set, whatever is drawn", () => {
    for (const v2Flag of ["new-shell", "all", "ALL ", "off"]) {
      expect(termsGoldenWritable({ v2Flag, trialCopyFlag: undefined, lines: V1 }), v2Flag).toBe(false);
    }
    expect(termsGoldenWritable({ v2Flag: undefined, trialCopyFlag: "off", lines: V1 })).toBe(false);
  });

  it("refuses a section that says the trial, even on a flags-unset build", () => {
    expect(termsGoldenWritable({ v2Flag: undefined, trialCopyFlag: undefined, lines: TRIAL })).toBe(false);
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
      "It renews automatically until you turn renewal off, at least 24 hours before the end of the free trial or the week, month or year you've paid for."
    );
  });

  it("Cancelling: the way to cancel as before, then Help's own trial sentence, so the app says one thing", () => {
    expect(cancelling.startsWith("In Ethos, Settings, Plan, Manage plan, then Manage subscription opens your Apple Account's subscriptions, where you cancel. ")).toBe(true);
    expect(cancelling.endsWith(TRIAL_CANCEL_SENTENCE)).toBe(true);
    expect(NATIVE_CANCEL_ANSWER_TRIAL.endsWith(TRIAL_CANCEL_SENTENCE)).toBe(true);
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
 * without carrying them, so a page that settles on 1.0.0's lines never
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

  it("reads StoreKit's product once the shell sells, and draws by what it says of the offer, in any shell, under any flag", () => {
    // All three plans (lib/premium-plans.ts): one offer across the group, read off whichever carries it.
    expect(src).toMatch(/products\(PREMIUM_PRODUCT_IDS\)/);
    expect(src).toMatch(/offerProduct\(premiumOrder\(r\.products\)\)/);
    expect(src).toMatch(/setIntro\(introReadOf\(/);
    expect(src).toMatch(/<AppStoreTerms lines=\{termsLinesFor\(intro, waiting\)\} \/>/);
    // No flag decides it: the shell's version and the switches are not read here.
    expect(src).not.toMatch(/trialTermsHere|paywallV2Here|trialCopyOn|navigator\.userAgent/);
  });

  it("holds the three lines while the read is out, for the read's own ceiling, then lets the answer or the trial's lines stand", () => {
    // The plan surfaces' ceiling (#783): one tempo for every StoreKit read on the page.
    expect(src).toMatch(/setTimeout\([\s\S]{0,80}setWaiting\(false\)[\s\S]{0,20}INTRO_READ_TIMEOUT_MS\)/);
    expect(INTRO_READ_TIMEOUT_MS).toBeLessThanOrEqual(5000);
    // Held: a busy list whose leads stand and whose words are bars that hold their wrap.
    expect(src).toMatch(/aria-busy=\{lines === "held" \|\| undefined\}/);
    expect(src).toMatch(/data-look="terms-held"/);
    expect(src).toMatch(/skeleton skeleton-text/);
    // #801: the bars are the shapes, unselectable; the trial's words are never drawn under them.
    expect(src).toMatch(/\{TERMS_HELD_SHAPES\[i\]\}/);
    expect(src).toMatch(/skeleton skeleton-text select-none/);
    expect(src).not.toMatch(/HELD_WORDS/);
  });

  it("where StoreKit says no offer: the three plans' lines, each the week, month or year a plan runs, never a month alone", () => {
    const flat = src.replace(/\s+/g, " ");
    expect(flat).toContain("<Lead>Billing.</Lead> {APP_STORE_PLAN_TERMS.billing}");
    expect(flat).toContain("<Lead>Renewal.</Lead> {APP_STORE_PLAN_TERMS.renewal}");
    expect(flat).toContain("<Lead>Cancelling.</Lead> {APP_STORE_PLAN_TERMS.cancelling}");
    expect(APP_STORE_PLAN_TERMS.billing).toBe("Apple charges your Apple Account when you confirm the purchase, then again each time your weekly, monthly or yearly plan renews.");
    expect(APP_STORE_PLAN_TERMS.renewal).toBe("It renews automatically until you turn renewal off, at least 24 hours before the end of the week, month or year you've paid for.");
    expect(APP_STORE_PLAN_TERMS.cancelling).toMatch(/stays on to the end of the week, month or year you've paid for\.$/);
    expect(flat).toContain("Premium is an auto-renewing subscription sold through the App Store, weekly, monthly or yearly");
    expect(flat).not.toMatch(/Premium is a monthly subscription/);
    for (const line of Object.values(APP_STORE_PLAN_TERMS)) expect(line).not.toMatch(/\btrial\b|\u2014|\$|\d+\.\d\d/);
  });

  it("offerProduct: the first plan that carries the offer, else the first, else none", () => {
    expect(offerProduct([{ intro: null }, { intro: { price: 0 } as never }])).toEqual({ intro: { price: 0 } });
    expect(offerProduct([{ intro: null, id: "a" } as never, { intro: null, id: "b" } as never])).toEqual({ intro: null, id: "a" });
    expect(offerProduct([])).toBeNull();
  });
});
