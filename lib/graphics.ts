/**
 * Lite graphics (#412). Testers' iPhones went black and the app closed on
 * the recording screen (Nick, Vincent, 5 Nov; Alan's page reloaded mid
 * take on 3 Nov), and Timothy: "optimise for low graphics". A phone that
 * runs out of memory or loses its graphics chip mid recording loses the
 * recording, so on a phone that shows it cannot carry the decoration, the
 * decoration goes: Demos holds still, the interview's room does too, and
 * the camera is not offered.
 *
 * It is not "less motion". It used to be, when the motion was a WebGL
 * panda behind glass, and it took the press off every key on every iPhone
 * SE, XR and 11. There is nothing like that in the app now: a key going
 * down and a star landing are one layer moved for a tenth of a second, and
 * those phones get them like any other. Only somebody who asks for less
 * motion loses it (lib/prefs.ts, components/Theme.tsx).
 *
 * Lite is on when this device says so in Settings, or, while the setting
 * has never been touched (`liteGraphics: null`), when this device has
 * shown it needs it:
 *   crash   the page died while it was on screen (the boot script finds
 *           the "alive" mark the last page never took down),
 *   gpu     its graphics gave out, in a version of the app that drew with them (nothing does now, so nothing writes it).
 * A phone with little memory is noted too (`device`: an iPhone drawing at 2x,
 * which is the SE, XR, 11 and older, or a browser that reports 3 GB or less),
 * and only the camera is kept from it (`roomForCamera`). Demos breathes there
 * as he does anywhere: he is a flat drawing the phone moves without painting
 * him again, and an iPhone 11 is not a phone that struggles.
 * Why is kept in `ethos.lite`; Settings says it, and turning the switch off
 * there is a choice the app keeps.
 *
 * Device-local, like every pref (lib/prefs.ts): it is about this phone.
 */

import { phoneStore } from "./store";

/** Set while a page of the app is on screen; taken down when it hides. */
export const ALIVE_KEY = "ethos.alive";
/** Why lite came on by itself, when it did. */
export const LITE_WHY_KEY = "ethos.lite";
/** A crash the boot script found, waiting for tester collection to report it. */
export const CRASHED_KEY = "ethos.crashed";

export type LiteWhy = "crash" | "gpu" | "device";

function readLiteSetting(): boolean | null {
  try {
    const p = JSON.parse(phoneStore.getItem("ethos.prefs") ?? "{}") as { liteGraphics?: unknown };
    return p.liteGraphics === true ? true : p.liteGraphics === false ? false : null;
  } catch {
    return null;
  }
}

/** Why this device is lite by itself, or null. */
export function liteWhy(): LiteWhy | null {
  const v = phoneStore.getItem(LITE_WHY_KEY);
  return v === "crash" || v === "gpu" || v === "device" ? v : null;
}

/** Whether this device draws lite now. */
export function liteGraphics(): boolean {
  const chosen = readLiteSetting();
  if (chosen !== null) return chosen;
  const why = liteWhy();
  return why !== null && why !== "device";
}

/** Whether this phone has the memory for the camera and the model that reads a face, the heaviest thing the app can ask of one (app/rep/page.tsx). */
export function roomForCamera(): boolean {
  const chosen = readLiteSetting();
  return chosen !== null ? !chosen : liteWhy() === null;
}

/** Stamp the answer on <html>, where the stylesheet reads it. */
export function applyGraphics(lite: boolean): void {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-graphics", lite ? "lite" : "full");
}

/** This page is on screen: if it dies before it hides, the next open knows. */
export function markAlive(path: string): void {
  phoneStore.setItem(ALIVE_KEY, JSON.stringify({ path: path.slice(0, 120), at: Date.now() }));
}

/** The page hid or is going: an end the app saw. */
export function markGone(): void {
  phoneStore.removeItem(ALIVE_KEY);
}

/** A crash the boot script found, once: tester collection reports it. */
export function takeCrash(): { path: string; at: number } | null {
  const raw = phoneStore.getItem(CRASHED_KEY);
  if (!raw) return null;
  phoneStore.removeItem(CRASHED_KEY);
  try {
    const v = JSON.parse(raw) as { path?: unknown; at?: unknown };
    if (typeof v.path !== "string" || typeof v.at !== "number") return null;
    return { path: v.path, at: v.at };
  } catch {
    return null;
  }
}

/**
 * The boot half, inlined into <head> by lib/theme-boot.ts so the page a
 * crash reloads is lite from its first paint. Plain ES5 in a string, for
 * the reason theme-boot gives. Reads: the alive mark the last page left
 * up (it died on screen), the setting, the device; writes the why, the
 * crash for tester collection, the alive mark for this page, and
 * `data-graphics`.
 *
 * It takes the mark down again itself when the page goes. Theme.tsx does the
 * same once the page has woken, but a page somebody leaves before that never
 * gets there: the next one read a crash, went lite for good, and Settings told
 * them Ethos had closed on their phone when nothing had.
 */
export const graphicsBootScript = `
(function(){try{
  var S = localStorage, d = document.documentElement;
  var p = {}; try { p = JSON.parse(S.getItem('ethos.prefs')||'{}') || {}; } catch(e) {}
  var prev = S.getItem('${ALIVE_KEY}');
  if (prev) {
    var o = {}; try { o = JSON.parse(prev) || {}; } catch(e) {}
    S.setItem('${CRASHED_KEY}', JSON.stringify({ path: String(o.path||'/').slice(0,120), at: +o.at || Date.now() }));
    if ((S.getItem('${LITE_WHY_KEY}')||'device') === 'device') S.setItem('${LITE_WHY_KEY}', 'crash');
  }
  if (!S.getItem('${LITE_WHY_KEY}')) {
    var n = navigator, ua = n.userAgent || '', r = window.devicePixelRatio || 1, m = n.deviceMemory;
    if ((typeof m === 'number' && m > 0 && m <= 3) || (/\\biPhone\\b/.test(ua) && r < 2.5)) S.setItem('${LITE_WHY_KEY}', 'device');
  }
  var why = S.getItem('${LITE_WHY_KEY}');
  var lite = p.liteGraphics === true || (p.liteGraphics !== false && !!why && why !== 'device');
  d.setAttribute('data-graphics', lite ? 'lite' : 'full');
  if (document.visibilityState !== 'hidden') S.setItem('${ALIVE_KEY}', JSON.stringify({ path: location.pathname.slice(0,120), at: Date.now() }));
  if (window.addEventListener) window.addEventListener('pagehide', function(){ try { S.removeItem('${ALIVE_KEY}'); } catch(e) {} });
}catch(e){}})();
`;
