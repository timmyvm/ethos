/**
 * The iPhone app (#570): Ethos inside its Capacitor shell, which loads
 * https://speakethos.com in a WKWebView and names itself in the user
 * agent ("EthosApp/1.0.1", capacitor.config.ts). The shell injects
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
type BridgeHost = { Capacitor?: Bridge } | null | undefined;

type NativePlatform = "ios" | "android" | "web";

/** The first shell whose launch screen, icon and offline page are the flat ones (native/ios, native/www): the way in meets it on the same orange (components/Splash.tsx). */
export const LAUNCH_SHELL = "1.0.1";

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
 * Sent on `window` when the person closes the system browser's sheet
 * (Done, or a swipe down) in the app (lib/native-shell.ts). A Google
 * button held while the sign-in sheet was up gives itself back on it
 * (lib/use-oauth-return.ts, lib/google-taken.ts `onBackWithoutFinishing`).
 */
export const SHEET_CLOSED_EVENT = "ethos:sheet-closed";

/** Sent on `window` when the app comes forward out of the background (lib/native-shell.ts; heard by lib/seen-again.ts). */
export const APP_FORWARD_EVENT = "ethos:forward";

/** The app's URL scheme (Info.plist CFBundleURLSchemes, scripts/ios-plist.mjs), its bundle id. */
export const APP_SCHEME = "com.speakethos.app";

/**
 * The app's own address, for a key in Safari that opens it: iOS asks "Open in
 * Ethos?" and it comes forward where it was left. Null where the app cannot be, a
 * letter read on a computer. An iPad calls itself a Mac, with fingers.
 */
export function appAddress(userAgent: string, fingers = 0): string | null {
  return /\b(?:iPhone|iPad|iPod)\b/.test(userAgent) || (/\bMacintosh\b/.test(userAgent) && fingers > 1) ? `${APP_SCHEME}://` : null;
}
