/**
 * Ethos's own page in the phone's Settings, opened from inside the iPhone app: where a microphone, a
 * camera and notifications that were refused are let back in, because iOS never asks twice.
 *
 * It needs no plugin. `app-settings:` is that page's address, and Capacitor hands iOS any address that
 * is not the app's own (lib/native-rules.ts `linkAction`). Nothing comes back to say it opened, but the
 * app goes behind when it does, so one still on the screen a moment later did not, and whoever asked
 * says how to get there by hand.
 */
export const APP_SETTINGS = "app-settings:";
/** The app is behind Settings well inside this. */
const PATIENCE_MS = 1500;

/** True once Settings is over the app, false where it never came. */
export function openAppSettings(patience = PATIENCE_MS): Promise<boolean> {
  return new Promise((answer) => {
    const over = (opened: boolean) => {
      window.clearTimeout(never);
      document.removeEventListener("visibilitychange", behind);
      answer(opened);
    };
    const behind = () => { if (document.visibilityState === "hidden") over(true); };
    const never = window.setTimeout(() => over(false), patience);
    document.addEventListener("visibilitychange", behind);
    window.location.href = APP_SETTINGS;
  });
}
