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
 * the app from one place, and a test holds both. P1 owns this file and
 * wires it in.
 */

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

/** The price ladder (the staircase, its readout, "price drops", any A$ figure from lib/pricing.ts): on the web only. */
export function ladderHere(native: boolean): boolean {
  return !native;
}

/** Any way to Premium (the paywall's doors, See Premium, Restore purchases): always on the web; in the app unless fallback B. */
export function premiumOffered(native: boolean): boolean {
  return !native || PREMIUM_IN_APP;
}
