import { TRIAL_CANCEL_SENTENCE } from "@/content/settings-help";
import type { StoreProduct } from "./native-store";

/**
 * Terms' App Store lines where StoreKit says there is no offer (Billing,
 * Renewal, Cancelling, components/TermsBilling.tsx), for the three plans
 * (lib/premium-plans.ts): each says the week, month or year a plan runs,
 * never a month alone.
 */
export const APP_STORE_PLAN_TERMS = {
  billing: "Apple charges your Apple Account when you confirm the purchase, then again each time your weekly, monthly or yearly plan renews.",
  renewal: "It renews automatically until you turn renewal off, at least 24 hours before the end of the week, month or year you've paid for.",
  cancelling:
    "In Ethos, Settings, Plan, Manage plan, then Manage subscription opens your Apple Account's subscriptions, where you cancel. Premium stays on to the end of the week, month or year you've paid for.",
} as const;

/** Whichever of StoreKit's Premium products says the most about the offer: the first, in the sheet's order, that carries one, else the first; null for none. */
export function offerProduct<T extends Pick<StoreProduct, "intro">>(list: readonly T[]): T | null {
  return list.find((p) => p.intro) ?? list[0] ?? null;
}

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
    "Apple charges your Apple Account when you confirm the purchase, or when the free trial ends if you start with one, then again each time your weekly, monthly or yearly plan renews.",
  renewal:
    "It renews automatically until you turn renewal off, at least 24 hours before the end of the free trial or the week, month or year you've paid for.",
  cancelling: `In Ethos, Settings, Plan, Manage plan, then Manage subscription opens your Apple Account's subscriptions, where you cancel. ${TRIAL_CANCEL_SENTENCE}`,
} as const;

/**
 * What StoreKit's product read says of Premium's introductory offer:
 * "offer" (one exists, whether or not this Apple Account may take it),
 * "none" (no offer, or no such product: nothing here can start a trial),
 * or "unknown" (the read is out, or failed). `undefined` is that unknown;
 * null is a read that found no product.
 */
export type IntroRead = "offer" | "none" | "unknown";

export function introReadOf(product: Pick<StoreProduct, "intro"> | null | undefined): IntroRead {
  if (product === undefined) return "unknown";
  return product?.intro ? "offer" : "none";
}

/** What Terms draw for Billing, Renewal and Cancelling (components/TermsBilling.tsx). */
export type TermsLines = "held" | "trial" | "v1";

/** The three leads a held section keeps while its words are bars. */
export const TERMS_HELD_LEADS = ["Billing.", "Renewal.", "Cancelling."] as const;

const NBSP = "\u00A0";
/** Narrow in the body face (Lexend): one no-break space. Wide: three. Everything else: two. */
const NARROW = /[ijlftrI.,:;'’!()]/;
const WIDE = /[mwMW]/;

/**
 * A held line's bar (#801): its words with every character swapped for
 * one, two or three no-break spaces by its width in the body face, and
 * the spaces between words kept, so the bar breaks where the sentence
 * would while the page holds no word to find on the page, select or copy.
 * With components/TermsBilling.tsx's 0.018em tracking, the trial's three
 * lines take as many lines as their words at 320, 375, 390 and 430 wide
 * (measured in fix round 3).
 */
export function heldShape(text: string): string {
  return text
    .split(" ")
    .map((word) => [...word].map((c) => NBSP.repeat(NARROW.test(c) ? 1 : WIDE.test(c) ? 3 : 2)).join(""))
    .join(" ");
}

/** The bars Terms hold: the trial's lines' shapes, the longer answer, so the bars hold the most room either answer takes. */
export const TERMS_HELD_SHAPES = [APP_STORE_TRIAL_TERMS.billing, APP_STORE_TRIAL_TERMS.renewal, APP_STORE_TRIAL_TERMS.cancelling].map(heldShape);

/**
 * Which lines Terms draw (#793, #797), by StoreKit's read and whether it
 * is still out inside its ceiling (`waiting`, lib/native-store.ts
 * `INTRO_READ_TIMEOUT_MS`):
 * - "trial" wherever an offer exists, in any app shell and under any
 *   flag, because StoreKit gives an eligible buyer the free week
 *   whichever sheet sold it, a 1.0.0 shell's v1 sheet during R1 included
 *   (the same capgo 9.0.1 reports `introductoryPrice` in both shells, and
 *   Apple applies the offer at purchase); and once a read has failed or
 *   outlived its ceiling, since the trial's lines are conditional ("if you
 *   start with one") and true with or without an offer;
 * - "v1" where StoreKit says there is none: v1's lines, byte for byte, as
 *   1.0.0 was reviewed with them;
 * - "held" while the read is out inside the ceiling: the three lines'
 *   leads over bars the trial's words' shape (#783's pattern, #801), so a
 *   page that will say v1's lines never draws or holds the trial's first.
 */
export function termsLinesFor(read: IntroRead, waiting: boolean): TermsLines {
  if (read === "none") return "v1";
  if (read === "offer") return "trial";
  return waiting ? "held" : "trial";
}
