/**
 * The iPhone app's side of the page (#570), loaded only inside the app
 * (components/NativeShell.tsx imports this file after asking
 * lib/native.ts), so no browser ever downloads it or the plugins it
 * imports. Started once a page has hydrated:
 *
 *   - the status bar follows the app's theme, light and dark, as
 *     `data-theme` changes (Settings, Appearance, or the OS);
 *   - the native splash goes once the page is drawn under it, handing
 *     over to the web's own splash (components/Splash.tsx), the same face
 *     at the same place;
 *   - a sign-in coming back from the system browser's sheet, one this
 *     web view started, has its code exchanged for this web view's
 *     session and lands on /auth/callback (lib/native-oauth.ts); the
 *     sheet closed by the person tells the page (`SHEET_CLOSED_EVENT`)
 *     and ends the attempt;
 *   - a link to another site opens in the system browser's sheet over
 *     the app; mail and phone links go to iOS (lib/native-rules.ts `linkAction`);
 *   - the App Store (lib/native-store.ts `startStore`): every transaction
 *     StoreKit hands the app is sent to the server and finished once it
 *     answers, and a purchase whose confirm never landed is sent again;
 *     Restore itself runs only from a tap (the paywall, Settings, Plan),
 *     never from here;
 *   - `<html data-shell="app">`, for the few styles that differ inside the
 *     app (the paragraph links' callout, app/globals.css, plan 3.4);
 *   - the daily reminder is booked on the phone again, at launch and on
 *     each return, and a tap on it opens Today (lib/native-reminders.ts);
 *   - the page is told when the app comes forward out of the background
 *     (`APP_FORWARD_EVENT`, lib/seen-again.ts).
 */

import { APP_FORWARD_EVENT, SHEET_CLOSED_EVENT } from "./native";
import { linkAction, statusBarStyleFor } from "./native-rules";
import { landNativeReturn, nativeAuthClient, takeNativeReturn } from "./native-oauth";
import { startNativeReminders } from "./native-reminders";
import { startStore } from "./native-store";

let started = false;

export function startNativeShell(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  markShell();
  void followTheme();
  void hideSplash();
  void listenForReturns();
  catchLinks();
  startStore();
  startNativeReminders();
}

/** `<html data-shell="app">`: the app's own styles key on it (plan 3.4). */
function markShell(): void {
  try {
    document.documentElement.setAttribute("data-shell", "app");
  } catch {
    /* No document to mark: nothing styles on it. */
  }
}

/** The status bar's text, dark on the light ground and light on the dark one. A game's room has a dark wall right up behind it in both themes, and says so (`data-wall`, components/rep/Room.tsx). */
async function followTheme(): Promise<void> {
  try {
    const { StatusBar, Style } = await import("@capacitor/status-bar");
    const root = document.documentElement;
    let last: string | null = null;
    const apply = () => {
      const style = statusBarStyleFor(root.getAttribute("data-wall") ?? root.getAttribute("data-theme"));
      if (style === last) return;
      last = style;
      void StatusBar.setStyle({ style: style === "DARK" ? Style.Dark : Style.Light }).catch(() => {});
    };
    apply();
    new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ["data-theme", "data-wall"] });
  } catch {
    /* No plugin in this build: the status bar keeps the system's style. */
  }
}

/**
 * The native splash leaves once the page has painted, two frames after
 * hydration. It also leaves by itself after its cap
 * (capacitor.config.ts), so a page that never gets here is never stuck
 * behind it.
 */
async function hideSplash(): Promise<void> {
  try {
    const { SplashScreen } = await import("@capacitor/splash-screen");
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        void SplashScreen.hide({ fadeOutDuration: 200 }).catch(() => {});
      })
    );
  } catch {}
}

/**
 * Sign-in returns, while the app runs. Not the launch address: the sheet
 * lives inside the app, so a return never cold-starts it, and the launch
 * address is the same on every page load of the process, so reading it
 * would sign in again on each one. And the sheet closed by the person:
 * the attempt is over, so a return after it is nobody's, and a Google
 * button held for it gives itself back.
 */
async function listenForReturns(): Promise<void> {
  try {
    const { App } = await import("@capacitor/app");
    await App.addListener("appUrlOpen", ({ url }) => void land(url));
    await App.addListener("resume", () => void window.dispatchEvent(new Event(APP_FORWARD_EVENT)));
  } catch {}
  try {
    const { Browser } = await import("@capacitor/browser");
    await Browser.addListener("browserFinished", () => {
      takeNativeReturn();
      window.dispatchEvent(new Event(SHEET_CLOSED_EVENT));
    });
  } catch {}
}

let landing = false;

async function land(href: string): Promise<void> {
  if (landing) return;
  landing = true;
  const went = await landNativeReturn(href, {
    closeSheet: () => {
      void import("@capacitor/browser").then(({ Browser }) => Browser.close()).catch(() => {});
    },
    exchange: async (code) => {
      const client = nativeAuthClient();
      if (!client) return { error: true };
      return client.auth.exchangeCodeForSession(code);
    },
    go: (to) => window.location.assign(to),
  }).catch(() => null);
  // Nothing landed (not a return, or nobody's): the next one may be.
  if (!went) landing = false;
}

/** Another site's link opens over the app; mail and phone go to iOS. */
function catchLinks(): void {
  document.addEventListener(
    "click",
    (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      /* `data-outside`: it has to open where they are signed in, and the browser sheet over the app is signed in to nothing. Left alone, it goes to iOS, which opens its own app or Safari. */
      if (!a || a.hasAttribute("download") || a.hasAttribute("data-outside")) return;
      if (linkAction(a.getAttribute("href"), window.location.origin) !== "sheet") return;
      e.preventDefault();
      void import("@capacitor/browser")
        .then(({ Browser }) => Browser.open({ url: a.href, presentationStyle: "popover" }))
        .catch(() => window.open(a.href, "_blank"));
    },
    true
  );
}
