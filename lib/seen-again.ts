import { APP_FORWARD_EVENT } from "./native";

/** Several of these come at once: one look for all of them. */
const TOGETHER_MS = 1000;

/**
 * Calls `look` each time this page is looked at again: its tab shown, its window
 * picked, the page brought back by the browser's own back, and in the iPhone app the
 * app coming forward (lib/native-shell.ts), which a web view does not always hear as
 * its page being shown. Returns the way to stop.
 */
export function onSeenAgain(look: () => void): () => void {
  let last = -Infinity;
  const seen = () => {
    if (document.visibilityState !== "visible" || performance.now() - last < TOGETHER_MS) return;
    last = performance.now();
    look();
  };
  document.addEventListener("visibilitychange", seen);
  for (const heard of ["focus", "pageshow", APP_FORWARD_EVENT]) window.addEventListener(heard, seen);
  return () => {
    document.removeEventListener("visibilitychange", seen);
    for (const heard of ["focus", "pageshow", APP_FORWARD_EVENT]) window.removeEventListener(heard, seen);
  };
}
