import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NATIVE_CANCEL_ANSWER_TRIAL, TRIAL_CANCEL_SENTENCE } from "@/content/settings-help";
import { APP_STORE_TRIAL_TERMS, trialTermsHere } from "./app-store-terms";

/*
 * Terms' App Store section during the free trial (paywall v2; COPY-RULES,
 * True or gone: Terms change in the same commit as the code). Where the
 * app can sell a trial, Billing, Renewal and Cancelling say what a trial
 * does; everywhere else the section is as it was, byte for byte
 * (check-app-money's Terms golden holds the drawn page).
 */

const SHELL_1_0 = "Mozilla/5.0 (iPhone) Mobile/15E148 EthosApp/1.0";
const SHELL_1_0_1 = "Mozilla/5.0 (iPhone) Mobile/15E148 EthosApp/1.0.1";
const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Version/18.1 Mobile/15E148 Safari/604.1";

describe("where Terms say the trial", () => {
  it("in a shell that draws v2, with the trial copy on", () => {
    expect(trialTermsHere(true, SHELL_1_0_1, "new-shell", undefined)).toBe(true);
    expect(trialTermsHere(true, SHELL_1_0, "all", undefined)).toBe(true);
    expect(trialTermsHere(true, SHELL_1_0_1, "all", "on")).toBe(true);
  });

  it("never in a 1.0.0 shell before `all`, with the flag unset, on the rollback, or on the web", () => {
    expect(trialTermsHere(true, SHELL_1_0, "new-shell", undefined)).toBe(false);
    expect(trialTermsHere(true, SHELL_1_0_1, "off", undefined)).toBe(false);
    expect(trialTermsHere(true, SHELL_1_0, "off", undefined)).toBe(false);
    expect(trialTermsHere(true, SHELL_1_0_1, "new-shell", "off")).toBe(false);
    expect(trialTermsHere(true, SHELL_1_0, "all", " OFF ")).toBe(false);
    // The web's Terms have no App Store section to change.
    expect(trialTermsHere(false, SAFARI, "all", undefined)).toBe(false);
    expect(trialTermsHere(false, SHELL_1_0_1, "all", undefined)).toBe(false);
  });
});

describe("the trial's lines", () => {
  const { billing, renewal, cancelling } = APP_STORE_TRIAL_TERMS;

  it("Billing: nothing charged on confirming a free trial; the first charge when it ends", () => {
    expect(billing).toBe(
      "Apple charges your Apple Account when you confirm the purchase, or when the free trial ends if you start with one, then again each month on the day it renews."
    );
    expect(billing).not.toMatch(/when you confirm the purchase, then again/);
  });

  it("Renewal: Apple's 24 hours, before the trial's end or the paid month's", () => {
    expect(renewal).toBe(
      "It renews automatically until you turn renewal off, at least 24 hours before the end of the free trial or the month you've paid for."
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

describe("TermsBilling draws them (components/TermsBilling.tsx)", () => {
  const src = readFileSync("components/TermsBilling.tsx", "utf8");

  it("asks once, in the layout effect that already settles the shell, before the hydrated page paints", () => {
    expect(src).toMatch(/useLayoutEffect\(\(\) => \{[\s\S]*?setTrial\(native && trialTermsHere\(native, navigator\.userAgent\)\);[\s\S]*?\}, \[\]\);/);
    expect(src).toMatch(/<AppStoreTerms trial=\{trial\} \/>/);
  });

  it("keeps v1's three lines, word for word, for every shell that sells no trial", () => {
    const flat = src.replace(/\s+/g, " ");
    expect(flat).toContain(
      "<Lead>Billing.</Lead> Apple charges your Apple Account when you confirm the purchase, then again each month on the day it renews."
    );
    expect(flat).toContain(
      "<Lead>Renewal.</Lead> It renews automatically until you turn renewal off, at least 24 hours before the end of the month you&apos;ve paid for."
    );
    expect(flat).toContain(
      "where you cancel. Premium stays on to the end of the month you&apos;ve paid for."
    );
  });
});
