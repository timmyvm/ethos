/**
 * Which browser's permission furniture to describe when the mic (or
 * camera) is blocked. The steps differ enough that generic advice
 * ("check your settings") reads as a shrug, and a blocked mic is a
 * moment the user is already annoyed. So they are given the two or three
 * that do it, with that browser's own bar drawn at the first (`micBar`), and
 * what to try when it is blocked all the same only once it is.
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

/** The bar of that browser, where it has one and somebody knows what it looks like. */
export function micBar(family: BrowserFamily, phone = false): BrowserBar | null {
  switch (family) {
    case "ios-safari": return "safari-phone";
    case "safari": return "safari-menu";
    case "chromium": return phone ? "chrome-phone" : "chrome";
    case "firefox": return "firefox";
    default: return null;
  }
}

/**
 * How to let it in again, in the words that browser has on its own buttons: the steps that do it, and,
 * for somebody who has done them and is still blocked, what else it can be. Trying again is not a step:
 * the key under them says it.
 */
export function permissionSteps(family: BrowserFamily, video: boolean, phone = false): { steps: string[]; more: string[] } {
  const it = video ? "Microphone and Camera" : "Microphone";
  switch (family) {
    case "ios-safari":
      return {
        /* Apple calls it the Page Menu: aA before iOS 18, a small page since. Since iOS 26 the settings are one more tap in. */
        steps: ["Tap the button at the left of the address", "Choose Website Settings. It may be behind the three dots", `Set ${it} to Allow`],
        more: [
          `If it isn’t listed there: Settings app → Apps → Safari → ${it}`,
          // #412: iOS 26.3 to 26.6 can hold the mic after a media reset, with
          // Allow already set, until the browser is quit (bugs.webkit.org 319706).
          "Still blocked with Allow set? Swipe Safari (or the app you opened Ethos in) away in the app switcher, then open Ethos again",
        ],
      };
    case "ios-other":
      return {
        steps: ["Open your iPhone’s Settings app", "Tap Apps, then the browser you’re in", `Turn on ${it}`],
        more: [`If it’s on already: in the browser’s menu, open this site’s permissions and set ${it} to Allow`],
      };
    case "ios-installed":
      return {
        steps: ["Close Ethos: swipe up from the bottom edge, then swipe Ethos away", "Open Ethos again and tap Talk", `Tap Allow when your iPhone asks for the ${it.toLowerCase()}`],
        more: [`If it never asks: Settings app → Apps → Safari → ${video ? "Microphone, then Camera" : "Microphone"}, and choose Ask`],
      };
    case "ios-app":
      return { steps: ["Open the Settings app", "Tap Apps, then Ethos", `Turn on ${it}`], more: [] };
    case "safari":
      return { steps: ["In the menu bar, choose Safari → Settings for This Website", `Set ${it} to Allow`], more: ["If it’s on Allow already: reload the page"] };
    case "firefox":
      return { steps: ["Click the permissions icon left of the address bar", `Remove the block next to ${it}`, "Try again, and choose Allow when Firefox asks"], more: ["If it never asks: reload the page"] };
    case "chromium":
      return phone
        ? { steps: ["Tap the icon at the left of the address", "Tap Permissions", `Turn on ${it}`], more: [`If it’s on already: in your phone’s Settings, let this browser use the ${it.toLowerCase()}`] }
        : { steps: ["Click the icon left of the address bar", "Open Site settings", `Set ${it} to Allow`], more: ["If it’s on Allow already: reload the page"] };
    default:
      return { steps: ["Open your browser’s site settings for this page", `Set ${it} to Allow`], more: ["If it’s on Allow already: reload the page"] };
  }
}
