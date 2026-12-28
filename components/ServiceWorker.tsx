"use client";

import { useEffect } from "react";
import { OfflineNote } from "@/components/OfflineNote";
import { afterFirstScreen, drawExpected, onDrawn, whenIdle } from "@/lib/first-draw";

/**
 * The app without a network: the worker that keeps its pages and pictures, and
 * the strip that says the connection has gone (components/OfflineNote.tsx).
 * Silent when unsupported. A new version of the worker takes over by itself and
 * is not announced: there is nothing for anybody to do about it.
 *
 * After the first screen, never beside it (#508): the install pre-caches
 * the shell (public/sw.js), and on a first open it used to start on the
 * page's `load` and share the link with Today's reads and its art. It now
 * waits for the screen's numbers to be drawn (Today says so,
 * lib/first-draw.ts; any other screen counts as drawn at `load`) and
 * then for the browser to be idle. A phone that already has the worker
 * loses nothing: registering again is a no-op, and the worker already
 * serves the page.
 */
/** The longest the install waits on a screen that said it would be drawn, from `load`. */
const LATEST_MS = 10_000;

/**
 * Whether more may be asked of this link than the screen needs: not of one that is paid
 * for by the megabyte, nor of one that is barely there. Safari never says, and is taken
 * to be neither.
 */
function goodLink(): boolean {
  const link = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !link?.saveData && (link?.effectiveType ?? "4g") === "4g";
}

/**
 * Hands the worker the build files this page loaded before it was there
 * (#516 review): the screen's stylesheet, fonts and scripts came before
 * the install and never passed through it, so offline after one visit the
 * pages drew with no CSS or JS. Once the worker is active it keeps them
 * (public/sw.js, `keep-static`). A page the worker already serves posts
 * the same list and the worker finds every file held.
 *
 * `ahead` has it fetch the recorder and the rest of the shell as well, so that
 * a phone that has been here once can record in a tunnel.
 */
export function keepStatic(): Promise<void> {
  return navigator.serviceWorker.ready.then((reg) => {
    const urls = performance
      .getEntriesByType("resource")
      .map((r) => r.name)
      .filter((u) => u.startsWith(`${location.origin}/_next/static/`));
    if (urls.length > 0) reg.active?.postMessage({ type: "keep-static", urls, ahead: goodLink() });
  });
}

export function ServiceWorker() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    let cancelIdle = () => {};
    let stopDraw = () => {};
    let latest = 0;
    let asked = false;
    /* A new version of the worker has emptied what the last one kept, this page's files with it. */
    let cancelAgain = () => {};
    const taken = () => {
      cancelAgain();
      cancelAgain = afterFirstScreen(() => void keepStatic().catch(() => {}), 3000);
    };
    navigator.serviceWorker.addEventListener("controllerchange", taken);
    const register = () => {
      if (asked) return;
      asked = true;
      window.clearTimeout(latest);
      cancelIdle = whenIdle(() => {
        navigator.serviceWorker.register("/sw.js").then(keepStatic).catch(() => {});
      }, 3000);
    };
    const onLoad = () => {
      if (!drawExpected()) return register();
      stopDraw = onDrawn(register);
      // A screen left before its numbers landed never says so: the shell still installs.
      latest = window.setTimeout(register, LATEST_MS);
    };
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad);
    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", taken);
      cancelAgain();
      window.removeEventListener("load", onLoad);
      window.clearTimeout(latest);
      stopDraw();
      cancelIdle();
    };
  }, []);
  return <OfflineNote />;
}
