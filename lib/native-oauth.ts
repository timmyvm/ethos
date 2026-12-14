/**
 * Google sign-in inside the iPhone app (#570).
 *
 * Google refuses to sign anyone in inside an embedded web view
 * (`disallowed_useragent`), and the app is one. So in the app the
 * Supabase OAuth address opens in the system browser's sheet
 * (@capacitor/browser), and Supabase sends the person back to the app's
 * own scheme, `com.speakethos.app://auth/callback`, which iOS hands to
 * the app (`appUrlOpen`, lib/native-shell.ts). The app uses the implicit
 * flow (supabase-js's default), so the tokens ride in that address's
 * fragment: they are set on the web view's session with `setSession`,
 * the sheet closes, and the web view goes to the same /auth/callback the
 * web flow lands on, with the same query (`next`, `linked=google`) and
 * any error Supabase sent, so every screen after it is the web's own.
 * The tokens never reach a URL the page keeps.
 *
 * A browser never takes this path: `oauthOptions` hands it exactly the
 * options it had before, and Supabase navigates the page to Google.
 */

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
  /** Both tokens, or null when Supabase sent none (a cancel, an error). */
  tokens: { access_token: string; refresh_token: string } | null;
  /** What Supabase said went wrong, to hand to /auth/callback as the web gets it. */
  error: { error?: string; error_code?: string; error_description?: string } | null;
}

/** A token as Supabase writes one: printable, no spaces, not absurdly long. */
function token(v: string | null): string | null {
  if (!v || v.length > 8192 || !/^[\x21-\x7e]+$/.test(v)) return null;
  return v;
}

/**
 * Read an address iOS handed the app. Only `com.speakethos.app://auth/callback`
 * is a sign-in return; anything else (another path, another scheme, a
 * malformed address) is null and left alone. Parameters come from the
 * fragment and the query both, the query winning, as Supabase reads them
 * (lib/auth.ts `callbackProblem`).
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
  const access = token(params.get("access_token"));
  const refresh = token(params.get("refresh_token"));
  const error: NonNullable<NativeReturn["error"]> = {};
  for (const k of ["error", "error_code", "error_description"] as const) {
    const v = params.get(k);
    if (v) error[k] = v.slice(0, 500);
  }
  const failed = Object.keys(error).length > 0;
  return {
    tokens: access && refresh && !failed ? { access_token: access, refresh_token: refresh } : null,
    error: failed ? error : null,
  };
}

/**
 * Where the web view goes after the sheet: the kept web callback (or the
 * bare /auth/callback when nothing was kept, a cold start), plus
 * Supabase's error in the query, never the tokens.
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
