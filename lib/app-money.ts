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
 * Wired in by P1: the paywall (components/Paywall.tsx), the plan card,
 * Settings' row and the manage sheet (components/premium/), the price
 * drop and the Stripe returns (lib/use-plan.ts, components/LazyPaywall.tsx),
 * the browser's billing calls (lib/billing-client.ts), the code's route
 * (app/api/redeem/route.ts) and Terms (components/TermsBilling.tsx).
 * scripts/check-app-money.mjs walks them in a production build.
 */
import { inEthosShell, shellVersion, versionAtLeast } from "./native";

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

/* ---- Paywall v2 (docs/paywall-v2/plan.md, section 6) ---------------------- */

/**
 * Where the app's Premium sheet v2 is drawn, from
 * `NEXT_PUBLIC_APP_PAYWALL_V2` (Timothy, 17 Dec 2026: v2 is the sheet in
 * the 1.0.0 shell, which replaces #631's staging). Unset, or anything it
 * doesn't name, is "all": v2 in every app shell. "off" (or "v1", "false",
 * "0", "no") is the rollback, v1 in every shell, byte for byte as 1.0.0
 * was built with it (check-app-money's golden). "new-shell" keeps v2 to
 * a shell that names itself 1.0.1 or later (`V2_SHELL`). Never on the
 * web. Inlined at build time, read once here as CHECKOUT_OPEN is in the
 * paywall: a change is a Vercel variable plus a deploy.
 */
export type PaywallV2Mode = "off" | "new-shell" | "all";

/** The first shell version that may draw v2 under "new-shell". */
export const V2_SHELL = "1.0.1";

/** The values that roll the sheet back to v1. */
const ROLLBACK = new Set(["off", "v1", "false", "0", "no"]);

/** A flag's value as a mode: whitespace and case forgiven; a rollback value "off"; "new-shell" itself; anything else, unset included, "all". */
export function paywallV2Mode(flag: string | null | undefined): PaywallV2Mode {
  const v = (flag ?? "").trim().toLowerCase();
  if (ROLLBACK.has(v)) return "off";
  return v === "new-shell" ? "new-shell" : "all";
}

const PAYWALL_V2 = paywallV2Mode(process.env.NEXT_PUBLIC_APP_PAYWALL_V2);

/**
 * Whether the Premium sheet here is v2: in the app (`native`), on the
 * flag's stage, for the shell `userAgent` names. `mode` is the build's
 * flag; a test passes its own.
 */
export function paywallV2Here(native: boolean, userAgent: string, mode: PaywallV2Mode = PAYWALL_V2): boolean {
  if (!native) return false;
  if (mode === "all") return true;
  if (mode === "new-shell") return versionAtLeast(shellVersion(userAgent), V2_SHELL);
  return false;
}

const TRIAL_COPY = process.env.NEXT_PUBLIC_APP_TRIAL_COPY;

/**
 * Whether v2's shelf may offer the free trial StoreKit says the person is
 * eligible for. `NEXT_PUBLIC_APP_TRIAL_COPY=off` is the rollback: v2 shows
 * its no-trial shelf whatever StoreKit says, set and deployed before an
 * offer is deleted (plan section 6, Rollback). A purchase the server
 * verifies as a free trial is still said as one: that is true. Unset, or
 * any other value, is on. `flag` is the build's; a test passes its own.
 */
export function trialCopyOn(flag: string | null | undefined = TRIAL_COPY): boolean {
  return (flag ?? "").trim().toLowerCase() !== "off";
}
