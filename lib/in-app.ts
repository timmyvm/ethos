/**
 * The app inside another app's browser (#412). Testers open the link
 * Timothy sends in an Instagram group chat, and it opens in Instagram's
 * own browser: a web view with a tighter memory budget than Safari, its
 * own storage (a sign-in there is not Safari's, and the app can clear
 * it), and a camera and mic it asks for again. Vincent made both his
 * recordings there and the second was cut off at 4.5 seconds. The
 * recording screen says so and how to leave; nothing is blocked.
 *
 * Each entry is the app's own mark in its user agent, never a guess from
 * the engine: Ethos's own shell is a WKWebView too (EthosApp/1.0, no
 * Safari/ token), so a generic "iPhone without Safari/" rule would catch
 * it, and Instagram's iOS browser keeps "Safari/604.1" at its end, so
 * that rule would miss it. Markers: inapp-spy v5.0.10 src/regexAppName.ts
 * and HackerNoon, 25 Nov 2026 (the launch round's research.md, 6.1).
 */
import { inEthosShell } from "./native";

const APPS: [RegExp, string][] = [
  // Before Instagram: Threads is Meta's app on Instagram's code.
  [/\bBarcelona\b/, "Threads"],
  [/\bInstagram\b/, "Instagram"],
  // Before Facebook: Messenger's browser carries Facebook's marks too
  // (FBAN/MessengerForiOS, FB_IAB/Orca-Android), and was named Facebook.
  [/\bFBAN\/Messenger|\bFB_IAB\/Orca|\bMessenger\b/, "Messenger"],
  [/\bFBAN\/|\bFBAV\/|\bFB_IAB\b/, "Facebook"],
  // TikTok, its Lite build (AppName/ultralite, no musical_ly) and Douyin's
  // regional builds (trill_) all carry BytedanceWebview.
  [/musical_ly|BytedanceWebview|\bAppName\/ultralite\b|\bTikTok\b/, "TikTok"],
  [/\bSnapchat\b/, "Snapchat"],
  [/\bLinkedInApp\b/, "LinkedIn"],
  // X's own browser: "Twitter for iPhone" on iOS, a closing
  // "TwitterAndroid" on Android (review R2-3). Twitterbot, the link
  // previewer, matches neither.
  [/\bTwitter(?:Android)?\b/, "X"],
];

/** The app whose browser this is, or null in a real browser. */
export function inAppBrowser(ua: string): string | null {
  for (const [re, name] of APPS) if (re.test(ua)) return name;
  return null;
}

/** What the recording screen says under the toggle. */
export function inAppLine(app: string): string {
  return `Recording is steadier in your browser than inside ${app}. Open the ••• menu and choose your browser.`;
}

/**
 * Another app's browser, where Google refuses to sign anyone in: its
 * policy blocks OAuth in embedded web views (`disallowed_useragent`,
 * Google Developers Blog, 29 Jun 2021). Null in Safari, Chrome and every
 * real browser, and always null in Ethos's own shell, by its agent or by
 * its bridge (`native`, lib/native.ts isNativeApp), so the iPhone app
 * never changes here. Web only, read after mount.
 */
export function socialBrowser(ua: string | null | undefined, native: boolean): string | null {
  if (native || !ua || inEthosShell(ua)) return null;
  const app = inAppBrowser(ua);
  if (app) return app;
  for (const [re, name] of OTHER_VIEWS) if (re.test(ua)) return name;
  return null;
}

/**
 * Embedded browsers Google refuses that the recording screen does not
 * name (review R1-7): Pinterest, LINE and WeChat by their own marks, and
 * any other Android app's WebView by the `; wv)` that closes its
 * agent's platform part (Chrome, Firefox and Samsung Internet carry
 * none). Sign-up only: inAppLine is about recording, and no one has
 * measured these there. The shell is ruled out above, before any of
 * these is read, so a future Android shell stays out.
 */
const OTHER_VIEWS: [RegExp, string][] = [
  [/\[Pinterest\/(?:iOS|Android)\]/, "Pinterest"],
  [/\bLine\/\d/, "LINE"],
  [/\bMicroMessenger\//, "WeChat"],
  [/;\s*wv\)/, "an app"],
];

/**
 * Under the email tap where Google is not offered, in another app's
 * browser (the launch round, site audit F1). The recording screen's
 * instruction, for the same menu; "the ••• menu" holds together on one
 * line (no-break spaces), so the dots never end a line alone.
 */
export const GOOGLE_IN_BROWSER = "Google sign-in works in your browser. Open the\u00a0•••\u00a0menu and choose your browser.";
