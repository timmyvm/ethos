/**
 * The iPhone app (#570): Ethos inside its Capacitor shell, which loads
 * https://speakethos.com in a WKWebView and names itself in the user
 * agent ("EthosApp/1.0", capacitor.config.ts). The shell injects
 * `window.Capacitor` before the page's first script runs, so the page
 * asks that object whether it is native and never imports
 * @capacitor/core to find out: a browser downloads no native code.
 * Every plugin is imported dynamically, inside the app only
 * (lib/native-shell.ts, lib/native-oauth.ts).
 *
 * Read after mount, never during render: the server has no window, and
 * a guess there would hydrate a browser and the app differently.
 */

/** What the shell's injected bridge offers the page (a subset). */
type Bridge = {
  isNativePlatform?: () => boolean;
  getPlatform?: () => string;
};

/** Anything with the bridge on it: the window, or a stand-in under test. */
export type BridgeHost = { Capacitor?: Bridge } | null | undefined;

export type NativePlatform = "ios" | "android" | "web";

/** The app's own name in its user agent (capacitor.config.ts `appendUserAgent`). */
export const SHELL_AGENT = "EthosApp/1.0";

function host(w?: BridgeHost): BridgeHost {
  if (w !== undefined) return w;
  return typeof window === "undefined" ? null : (window as unknown as BridgeHost);
}

/**
 * Inside the native app. False on the server, in every browser, and in
 * a browser where @capacitor/core was loaded by the page (its web
 * build answers false), and false if the bridge throws.
 */
export function isNativeApp(w?: BridgeHost): boolean {
  try {
    return host(w)?.Capacitor?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
}

/** Which shell: "ios" in the iPhone app, "web" everywhere else. */
export function nativePlatform(w?: BridgeHost): NativePlatform {
  if (!isNativeApp(w)) return "web";
  try {
    const p = host(w)?.Capacitor?.getPlatform?.();
    return p === "ios" || p === "android" ? p : "web";
  } catch {
    return "web";
  }
}

/**
 * The shell, read from a user agent alone (the server's request, or a
 * page before the bridge is asked). The same test Settings' Restore
 * purchases uses (lib/settings-index.ts `restoreOffered`).
 */
export function inEthosShell(userAgent: string | null | undefined): boolean {
  return /\bEthosApp\//.test(userAgent ?? "");
}

/**
 * The shell's version, read off its user agent: "1.0" from today's
 * "EthosApp/1.0", "1.0.1" once 1.0.1's shell names itself that way
 * (paywall v2 plan, section 6). Null outside the shell, and inside one
 * whose name carries no version: a feature waiting for a newer shell
 * stays off there. Synchronous and plugin-free, so a page can ask it
 * before the bridge answers anything.
 */
export function shellVersion(userAgent: string | null | undefined): string | null {
  return /\bEthosApp\/(\d+(?:\.\d+)*)/.exec(userAgent ?? "")?.[1] ?? null;
}

/**
 * Whether dotted version `v` is `min` or later, part by part as numbers,
 * a missing part counting as 0: "1.0" is before "1.0.1", "1.0.10" after
 * it, "1.1" and "2" after both. Null is never late enough.
 */
export function versionAtLeast(v: string | null, min: string): boolean {
  if (v === null) return false;
  const a = v.split(".").map(Number);
  const b = min.split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) return x > y;
  }
  return true;
}

/**
 * Sent on `window` when the person closes the system browser's sheet
 * (Done, or a swipe down) in the app (lib/native-shell.ts). A Google
 * button held while the sign-in sheet was up gives itself back on it
 * (lib/use-oauth-return.ts, lib/google-taken.ts `onBackWithoutFinishing`).
 */
export const SHEET_CLOSED_EVENT = "ethos:sheet-closed";
