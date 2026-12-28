/**
 * "Continue with Google" with a Google account that already has Ethos
 * (#414). The account ask links Google to the guest session the phone
 * already holds (lib/auth.ts signInWithGoogle, `linkIdentity`), and when
 * that Google account belongs to an Ethos account already, Supabase says
 * "Identity is already linked to another user" and sends the person back
 * with the error in the URL. Someone who taps Continue with Google with
 * an account means "sign me in", so that is what happens: the sign-in runs
 * with the same Google account, once, and what they recorded as a guest
 * goes with them as it does at every sign-in (lib/bring.ts).
 */
import type { OAuthAttempt } from "./auth";
import { SHEET_CLOSED_EVENT } from "./native";

/** Set by the boot script when the page opened carrying the error. */
export const TAKEN_KEY = "ethos.google-taken";
/** The attempt (its `at`) already switched to a sign-in, so it never loops. */
export const SWITCHED_KEY = "ethos.google-switched";

/** Whether this return should become a Google sign-in. */
export function shouldSwitch(
  taken: boolean,
  attempt: OAuthAttempt | null,
  switchedAt: string | null
): boolean {
  if (!taken || !attempt || attempt.mode !== "signup") return false;
  return switchedAt !== String(attempt.at);
}

let switching = false;
/** True while the switch is leaving for Google; the account gate waits. */
export function googleSwitching(): boolean {
  return switching;
}
export function markGoogleSwitching(on: boolean): void {
  switching = on;
}

/**
 * Calls `release` once, at the first sign the person is back on this
 * page without having finished at Google: the page restored from the
 * back/forward cache, shown again, refocused after a dismissed sheet,
 * the app's sign-in sheet closed (`SHEET_CLOSED_EVENT`, which neither
 * shows nor focuses the web view), or `ms` gone by.
 * The Google buttons (lib/use-oauth-return.ts) and Settings' Link Google
 * read the same signs. Returns the cleanup.
 */
export function onBackWithoutFinishing(release: () => void, ms: number): () => void {
  const onPageShow = (e: Event) => {
    if ((e as PageTransitionEvent).persisted) fire();
  };
  const onVisibility = () => {
    if (document.visibilityState === "visible") fire();
  };
  const stop = () => {
    window.removeEventListener("pageshow", onPageShow);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("focus", fire);
    window.removeEventListener(SHEET_CLOSED_EVENT, fire);
    window.clearTimeout(timer);
  };
  function fire() {
    stop();
    release();
  }
  window.addEventListener("pageshow", onPageShow);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("focus", fire);
  window.addEventListener(SHEET_CLOSED_EVENT, fire);
  const timer = window.setTimeout(fire, ms);
  return stop;
}

/**
 * Before React, before any redirect drops the URL's fragment: note that
 * this page opened with Google's "already linked" error. Plain ES5 in a
 * string, inlined into <head> (see lib/theme-boot.ts for why a string).
 */
export const googleTakenBootScript = `
(function(){try{
  var p = new URLSearchParams(location.hash.replace(/^#/, ''));
  new URLSearchParams(location.search).forEach(function(v, k){ p.set(k, v); });
  var c = p.get('error_code') || '', d = p.get('error_description') || '';
  if (c === 'identity_already_exists' || /already linked/i.test(d)) sessionStorage.setItem('${TAKEN_KEY}', String(Date.now()));
}catch(e){}})();
`;
