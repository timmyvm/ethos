import { trialCopyOn, type PaywallV2Mode } from "./app-money";
import { trialWordsHere } from "./plan-view";
import { TRIAL_CANCEL_SENTENCE } from "@/content/settings-help";

/*
 * Terms' App Store section where the app sells a free trial (paywall v2;
 * COPY-RULES, True or gone: Terms change in the same commit as the code).
 * components/TermsBilling.tsx draws these three lines in place of v1's
 * Billing, Renewal and Cancelling; every other line stands. Checked
 * against the code and Apple's rules:
 *  - nothing is charged on confirming a free trial: StoreKit's
 *    introductory offer at price 0 (lib/trial.ts `trialOffer`), and the
 *    first charge is Apple's renewal when the trial ends;
 *  - renewal is turned off at least 24 hours before the end of the
 *    current period, the trial's included (Apple's rule; the sheet's
 *    cancel-by date keeps a day's margin inside it, lib/trial.ts `cancelBy`);
 *  - cancelled, Premium runs to the row's `expires_at`, a trial's last
 *    day included, in Help's own sentence (content/settings-help.ts
 *    `TRIAL_CANCEL_SENTENCE`), so the app says one thing.
 */
export const APP_STORE_TRIAL_TERMS = {
  billing:
    "Apple charges your Apple Account when you confirm the purchase, or when the free trial ends if you start with one, then again each month on the day it renews.",
  renewal:
    "It renews automatically until you turn renewal off, at least 24 hours before the end of the free trial or the month you've paid for.",
  cancelling: `In Ethos, Settings, Plan, Manage plan, then Manage subscription opens your Apple Account's subscriptions, where you cancel. ${TRIAL_CANCEL_SENTENCE}`,
} as const;

/**
 * Whether Terms say the trial here: in the app, where the sheet may sell
 * one, which is a shell that draws v2 (lib/plan-view.ts `trialWordsHere`,
 * the switch Help's trial sentence follows) with the trial copy on
 * (lib/app-money.ts `trialCopyOn`; the rollback says none). A 1.0.0 shell
 * before `all`, and the web, whose Terms have no App Store section, keep
 * theirs as they were. `mode` and `flag` are the build's; a test passes
 * its own.
 */
export function trialTermsHere(native: boolean, userAgent: string, mode?: PaywallV2Mode, flag?: string | null): boolean {
  return native && trialWordsHere(native, userAgent, mode) && trialCopyOn(flag);
}
