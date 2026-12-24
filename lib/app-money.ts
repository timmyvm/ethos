/**
 * What money looks like inside the iPhone app, against the web (plan P1;
 * App Review 3.1.1, 3.1.3(b); design.md A12).
 *
 * In the app Premium is sold only through Apple's in-app purchase. So the
 * web's own ways to Premium stay on the web: Stripe's checkout and
 * portal, the price ladder, and the invite code (3.1.1 refuses an app's
 * own unlock mechanism). A plan bought on the web still unlocks the app,
 * because Premium belongs to the account.
 *
 * Each answer takes `native` (lib/native.ts `isNativeApp`, or
 * lib/use-native.ts after mount), so the same component draws the web or
 * the app from one place, and a test holds both. The server asks the
 * same questions of a request's user agent (`codeAccepted`), since the
 * shell names itself there (lib/native.ts `inEthosShell`).
 *
 * What asks: the Premium sheet (components/Paywall.tsx), the plan on You and in
 * Settings and your plan (components/premium/), the price drop and the Stripe
 * returns (lib/use-plan.ts, components/LazyPaywall.tsx), the browser's billing
 * calls (lib/billing-client.ts), the code's route (app/api/redeem/route.ts) and
 * Terms (components/TermsBilling.tsx). scripts/check-app-money.mjs walks them in a
 * production build.
 */
import { inEthosShell } from "./native";

/**
 * Whether Premium is offered in the app at all. True on the target path.
 * Fallback B (plan 3.6: no sandbox purchase verified by Fri 18 Dec 12:00)
 * sets it false, which hides every way to Premium in the app, Restore
 * purchases included, so nothing waits for a purchase that cannot happen.
 */
export const PREMIUM_IN_APP = true;

/**
 * Stripe's checkout: on the web, once `NEXT_PUBLIC_CHECKOUT_OPEN` is on
 * (`flag`); never in the app, whatever the flag says.
 */
export function checkoutHere(native: boolean, flag: boolean): boolean {
  return flag && !native;
}

/** The invite code's field and "I have a code": on the web only. */
export function codeHere(native: boolean): boolean {
  return !native;
}

/** Our own price, which goes down every month (the price line, "price drops", any A$ figure from lib/pricing.ts): on the web only. */
export function ladderHere(native: boolean): boolean {
  return !native;
}

/**
 * Stripe's portal (a web plan's card and receipts, "Update card") and
 * Keep my plan (resuming a web plan set to end): on the web only. Each
 * pays, or agrees to pay, outside the App Store (3.1.1, 3.1.3). Cancel
 * plan stays in the app: it is a server call that sells nothing.
 */
export function portalHere(native: boolean): boolean {
  return !native;
}

/**
 * The server's half of `codeHere`: /api/redeem takes a code from a
 * browser, never from the app's shell, whose user agent names it.
 */
export function codeAccepted(userAgent: string | null | undefined): boolean {
  return !inEthosShell(userAgent);
}

/** Any way to Premium (the paywall's doors, See Premium, Restore purchases): always on the web; in the app unless fallback B. */
export function premiumOffered(native: boolean): boolean {
  return !native || PREMIUM_IN_APP;
}

/** What a public page may say Premium costs: our price once somebody can pay it, that it is not on sale until then, the App Store's own word in the app, and nothing where nothing is sold. */
export function priceHere(native: boolean, flag: boolean): "web" | "shut" | "app" | "none" {
  if (!native) return checkoutHere(native, flag) ? "web" : "shut";
  return premiumOffered(native) ? "app" : "none";
}

const TRIAL_COPY = process.env.NEXT_PUBLIC_APP_TRIAL_COPY;

/**
 * Whether the app's sheet may offer the free trial StoreKit says somebody can
 * have. `NEXT_PUBLIC_APP_TRIAL_COPY=off` takes it back: the sheet sells the plan
 * with no trial whatever StoreKit says, set and deployed before an offer is
 * deleted. A purchase the server verifies as a free trial is still said as one:
 * that is true. Unset, or any other value, is on. `flag` is the build's; a test
 * passes its own.
 */
export function trialCopyOn(flag: string | null | undefined = TRIAL_COPY): boolean {
  return (flag ?? "").trim().toLowerCase() !== "off";
}
