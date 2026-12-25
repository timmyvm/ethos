/**
 * Which browser's permission furniture to describe when the mic (or
 * camera) is blocked. The steps differ enough that generic advice
 * ("check your settings") reads as a shrug, and a blocked mic is a
 * moment the user is already annoyed. So they are shown the one place to
 * press (`micFix`), and the steps are there for whoever asks for them.
 */

export type BrowserFamily =
  | "ios-safari"
  /* Chrome, Firefox or another on an iPhone: the phone's own Settings let the mic into it, and its bar is not Safari's. */
  | "ios-other"
  /* Ethos on an iPhone's Home Screen (#440): no address bar, no aA
     button, no Website Settings. The iPhone asks again each time the
     app is opened, so the fix is to open it again. */
  | "ios-installed"
  /* The iPhone app (#570): the mic is the app's own permission, set in
     the phone's Settings under Ethos, not Safari's. */
  | "ios-app"
  | "safari"
  | "firefox"
  | "chromium"
  | "unknown";

export function browserFamily(ua: string, standalone = false): BrowserFamily {
  const u = ua.toLowerCase();
  const apple =
    /iphone|ipad|ipod/.test(u) ||
    // iPadOS reports itself as a Mac with touch; Macs don't have touch.
    (u.includes("macintosh") && typeof navigator !== "undefined" &&
      (navigator.maxTouchPoints ?? 0) > 1);
  if (apple) {
    // The app names itself in its user agent (capacitor.config.ts).
    if (/\bethosapp\//.test(u)) return "ios-app";
    if (standalone) return "ios-installed";
    return /\b(crios|fxios|edgios|opios|opt|gsa|ddg|duckduckgo|brave|ya(browser)?)\//.test(u) ? "ios-other" : "ios-safari";
  }
  if (u.includes("firefox")) return "firefox";
  if (u.includes("safari") && !u.includes("chrome") && !u.includes("chromium")) {
    return "safari";
  }
  if (u.includes("chrome") || u.includes("chromium") || u.includes("edg")) {
    return "chromium";
  }
  return "unknown";
}

/** What is drawn of the browser, with the one place to press ringed (components/PermissionHelp.tsx). */
export type BrowserBar = "safari-phone" | "safari-menu" | "chrome" | "chrome-phone" | "firefox";

/**
 * The shortest way to let the mic in: a drawing of that browser's own bar with one sentence under
 * it, or only the sentence, where there is no bar or nobody knows what it looks like. In the iPhone
 * app there is neither, because its key opens the very page.
 */
export function micFix(family: BrowserFamily, video: boolean, phone = false): { bar: BrowserBar | null; line: string | null } {
  const it = video ? "the microphone and camera" : "the microphone";
  const press = `Press this, then let ${it} in.`;
  switch (family) {
    case "ios-app":
      return { bar: null, line: null };
    case "ios-safari":
      return { bar: "safari-phone", line: press };
    case "safari":
      return { bar: "safari-menu", line: `Press this, choose Settings for This Website, then let ${it} in.` };
    case "chromium":
      return { bar: phone ? "chrome-phone" : "chrome", line: press };
    case "firefox":
      return { bar: "firefox", line: press };
    case "ios-installed":
      return { bar: null, line: "Close Ethos, open it again, and press Allow when your iPhone asks." };
    case "ios-other":
      return { bar: null, line: `In your iPhone’s Settings, find this browser under Apps and turn on ${it}.` };
    default:
      return { bar: null, line: `Open your browser’s settings for this page and let ${it} in.` };
  }
}

/** Step-by-step re-enable instructions, one list per family. */
export function permissionSteps(
  family: BrowserFamily,
  video: boolean
): string[] {
  const device = video ? "Microphone and Camera" : "Microphone";
  switch (family) {
    case "ios-safari":
      return [
        /* Apple calls it the Page Menu: aA before iOS 18, a small page since. Since iOS 26 the settings are one more tap in. */
        `Tap the button at the left of the address`,
        `Choose Website Settings. It may be behind the three dots`,
        `Set ${device} to Allow`,
        `If it isn’t listed there: Settings app → Apps → Safari → ${device}`,
        // #412: iOS 26.3 to 26.6 can hold the mic after a media reset, with
        // Allow already set, until the browser is quit (bugs.webkit.org 319706).
        `Still blocked with Allow set? Swipe Safari (or the app you opened Ethos in) away in the app switcher, then open Ethos again`,
      ];
    case "ios-other":
      return [
        `Open your iPhone’s Settings app`,
        `Tap Apps, then the browser you’re in`,
        `Turn on ${device}`,
        `Come back here and check again`,
        `If it’s on already: in the browser’s menu, open this site’s permissions and set ${device} to Allow`,
      ];
    case "ios-installed":
      return [
        `Close Ethos: swipe up from the bottom edge, then swipe Ethos away`,
        `Open Ethos again and tap Record`,
        `Tap Allow when your iPhone asks for the ${device.toLowerCase()}`,
        `If it never asks: Settings app → Apps → Safari → ${video ? "Microphone, then Camera" : "Microphone"}, and choose Ask`,
      ];
    case "ios-app":
      return [
        `Open the Settings app`,
        `Tap Apps, then Ethos`,
        `Turn on ${video ? "Microphone and Camera" : "Microphone"}`,
        `Come back to Ethos and check again`,
      ];
    case "safari":
      return [
        `In the menu bar, choose Safari → Settings for This Website`,
        `Set ${device} to Allow`,
        `Reload the page`,
      ];
    case "firefox":
      return [
        `Click the permissions icon left of the address bar`,
        `Remove the block next to ${device}`,
        `Reload the page and allow when asked`,
      ];
    case "chromium":
      return [
        `Click the icon left of the address bar`,
        `Open Site settings`,
        `Set ${device} to Allow`,
        `Come back and check again`,
      ];
    default:
      return [
        `Open your browser’s site settings for this page`,
        `Set ${device} to Allow`,
        `Reload and try again`,
      ];
  }
}
