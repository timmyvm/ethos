/**
 * Google sign-in inside the iPhone app (#570).
 *
 * Google refuses to sign anyone in inside an embedded web view
 * (`disallowed_useragent`), and the app is one. So in the app the
 * Supabase OAuth address opens in the system browser's sheet
 * (@capacitor/browser), and Supabase sends the person back to the app's
 * own scheme, `com.speakethos.app://auth/callback`, which iOS hands to
 * the app (`appUrlOpen`, lib/native-shell.ts).
 *
 * That address is not the app's alone: any page (one "Open in Ethos?"
 * tap) or any app can open it, and another app can claim the scheme. So
 * the app's sign-in runs on PKCE (the review of #570), on its own client
 * (`nativeAuthClient`): the address carries a one-time code, never
 * tokens, and only this web view holds the verifier that turns that code
 * into a session (`exchangeCodeForSession`). A return is landed only
 * while a sign-in this web view started is open (`keepNativeReturn`,
 * taken once by `landNativeReturn`), and a return that carries tokens is
 * never set. Then the sheet closes and the web view goes to the same
 * /auth/callback the web flow lands on, with the same query (`next`,
 * `linked=google`) and any error Supabase sent, so every screen after it
 * is the web's own. The code never reaches a URL the page keeps.
 *
 * The browser's own client stays on the implicit flow: PKCE there would
 * break a confirmation link opened on another device (STATE, Security).
 * A browser never takes this path: `oauthOptions` hands it exactly the
 * options it had before, and Supabase navigates the page to Google.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** The app's URL scheme (Info.plist CFBundleURLSchemes), its bundle id. */
export const APP_SCHEME = "com.speakethos.app";
/** Where Supabase sends the app back to. Listed in Supabase's Redirect URLs, exactly. */
export const NATIVE_CALLBACK = `${APP_SCHEME}://auth/callback`;
/** sessionStorage: the web callback's path and query, for after the sheet. */
export const NATIVE_RETURN_KEY = "ethos.native.oauth";

/** The OAuth options a call takes: the page's own in a browser, the app's scheme in the app. */
export function oauthOptions(
  redirectTo: string,
  native: boolean
): { redirectTo: string; skipBrowserRedirect?: boolean } {
  return native ? { redirectTo: NATIVE_CALLBACK, skipBrowserRedirect: true } : { redirectTo };
}

/**
 * The path and query of a web callback address ("/auth/callback?next=…"),
 * or null for anything that is not this app's callback. Kept before the
 * sheet opens so the app lands where the web would.
 */
export function webCallbackPath(redirectTo: string): string | null {
  try {
    const url = new URL(redirectTo, "https://speakethos.com");
    if (url.pathname !== "/auth/callback") return null;
    return `${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

export interface NativeReturn {
  /** The PKCE code, or null when Supabase sent none (a cancel, an error). */
  code: string | null;
  /** What Supabase said went wrong, to hand to /auth/callback as the web gets it. */
  error: { error?: string; error_code?: string; error_description?: string } | null;
}

/** A code as Supabase writes one (a UUID): printable, no spaces, short. */
function authCode(v: string | null): string | null {
  if (!v || v.length > 256 || !/^[\x21-\x7e]+$/.test(v)) return null;
  return v;
}

/**
 * Read an address iOS handed the app. Only `com.speakethos.app://auth/callback`
 * is a sign-in return; anything else (another path, another scheme, a
 * malformed address) is null and left alone. Parameters come from the
 * fragment and the query both, the query winning, as Supabase reads them
 * (lib/auth.ts `callbackProblem`). Tokens in it are never read: the app
 * signs in on PKCE, so a return carrying tokens came from somewhere else.
 */
export function parseNativeReturn(href: string): NativeReturn | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  if (url.protocol !== `${APP_SCHEME}:`) return null;
  // `com.speakethos.app://auth/callback`: "auth" is the host and
  // "/callback" the path; a trailing slash is the same place.
  if (url.host !== "auth" || url.pathname.replace(/\/$/, "") !== "/callback") return null;
  const params = new URLSearchParams(url.hash.replace(/^#/, ""));
  url.searchParams.forEach((v, k) => params.set(k, v));
  const code = authCode(params.get("code"));
  const error: NonNullable<NativeReturn["error"]> = {};
  for (const k of ["error", "error_code", "error_description"] as const) {
    const v = params.get(k);
    if (v) error[k] = v.slice(0, 500);
  }
  const failed = Object.keys(error).length > 0;
  return {
    code: code && !failed ? code : null,
    error: failed ? error : null,
  };
}

/**
 * Where the web view goes after the sheet: the kept web callback (the
 * bare /auth/callback if what was kept is not one), plus Supabase's
 * error in the query, never the code.
 */
export function landingHref(ret: NativeReturn, kept: string | null): string {
  const base = kept && webCallbackPath(kept) ? webCallbackPath(kept)! : "/auth/callback";
  if (!ret.error) return base;
  const url = new URL(base, "https://speakethos.com");
  for (const [k, v] of Object.entries(ret.error)) if (v) url.searchParams.set(k, v);
  return `${url.pathname}${url.search}`;
}

/** Keep the web callback for this sign-in; storage that throws keeps nothing. */
export function keepNativeReturn(redirectTo: string): void {
  const path = webCallbackPath(redirectTo);
  try {
    if (path) sessionStorage.setItem(NATIVE_RETURN_KEY, path);
    else sessionStorage.removeItem(NATIVE_RETURN_KEY);
  } catch {}
}

/** The kept web callback, once: reading it forgets it. */
export function takeNativeReturn(): string | null {
  try {
    const path = sessionStorage.getItem(NATIVE_RETURN_KEY);
    sessionStorage.removeItem(NATIVE_RETURN_KEY);
    return path;
  } catch {
    return null;
  }
}

/**
 * Open Supabase's address in the system browser's sheet, after keeping
 * where the web flow would have landed. The plugin is imported here, in
 * the app only. Throws when the sheet cannot open, so the caller takes
 * its attempt back as it does for any failed call.
 */
export async function openOAuthSheet(url: string | null | undefined, webRedirect: string): Promise<void> {
  if (!url) throw new Error("Google didn't open. Try again.");
  keepNativeReturn(webRedirect);
  const { Browser } = await import("@capacitor/browser");
  await Browser.open({ url, presentationStyle: "popover" });
}

/** The app's sign-in client's options: PKCE, and nothing read from the page's own address. */
export const NATIVE_AUTH_OPTIONS = {
  flowType: "pkce",
  // The web view's address is never a PKCE return: the code comes on the
  // app's scheme, and only `landNativeReturn` exchanges it.
  detectSessionInUrl: false,
  // The page's own client refreshes the shared session; two refreshing
  // one refresh token would race.
  autoRefreshToken: false,
} as const;

let signInClient: SupabaseClient | null | undefined;

/**
 * The app's sign-in client: the same project and the same stored session
 * as the page's (lib/supabase-browser.ts), so a guest's Google link
 * reads the guest and the session it makes is the page's after the
 * landing reloads it, but on PKCE. Made on the first Google tap, in the
 * app only.
 */
export function nativeAuthClient(): SupabaseClient | null {
  if (signInClient !== undefined) return signInClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  signInClient = url && key ? createClient(url, key, { auth: { ...NATIVE_AUTH_OPTIONS } }) : null;
  return signInClient;
}

/** What landing a return needs from the shell, stood in under test. */
export interface LandingDeps {
  /** Close the sign-in sheet. */
  closeSheet: () => void;
  /** Turn the code into this web view's session; an error when the server refuses it. */
  exchange: (code: string) => Promise<{ error: unknown }>;
  /** Take the web view to an address. */
  go: (href: string) => void;
}

/**
 * Land an address iOS handed the app, or leave it alone. It is landed
 * only when it is a sign-in return (a code or Supabase's error) and a
 * sign-in this web view started is open; anything else, tokens included,
 * changes nothing and closes nothing. The code is exchanged with this
 * web view's verifier, so a code minted anywhere else is refused. Returns
 * where the web view went, or null when nothing happened.
 */
export async function landNativeReturn(href: string, deps: LandingDeps): Promise<string | null> {
  const ret = parseNativeReturn(href);
  if (!ret || (!ret.code && !ret.error)) return null;
  const kept = takeNativeReturn();
  if (!kept) return null;
  deps.closeSheet();
  if (ret.code) {
    const { error } = await deps.exchange(ret.code).catch((e: unknown) => ({ error: e ?? true }));
    if (error) {
      // A code the server would not take is a sign-in that did not
      // finish: the callback says so, as the web's does.
      const to = landingHref({ code: null, error: { error: "server_error" } }, kept);
      deps.go(to);
      return to;
    }
  }
  const to = landingHref(ret, kept);
  deps.go(to);
  return to;
}
