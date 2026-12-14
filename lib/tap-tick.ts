"use client";

import { useSyncExternalStore } from "react";
import { hapticEnv } from "./haptics";
import { PREFS_CHANGED, readPrefs } from "./prefs";

/**
 * The tap's haptic, on the controls that carry a TapTick (#449, #571).
 *
 * In an iPhone's Safari a page gets no vibration to ask for:
 * `navigator.vibrate` has never shipped there. The one haptic it can
 * reach is the tick iOS plays when a native switch (`<input
 * type="checkbox" switch>`) is toggled, and since iOS 26.5 only a
 * person's own tap may toggle it: a click made in script is not trusted,
 * and WebKit plays nothing for it. So the tick cannot be asked for. It
 * can only be stood under a finger: a transparent label over a button,
 * wired to a hidden switch, forwards the real tap to the switch as a
 * trusted click, and the phone ticks (components/ui/TapTick.tsx; the
 * technique is ios-haptics', MIT, as it has shipped since its September
 * 2026 rewrite). One fixed tick, at the tap: Safari still lives by that.
 *
 * Everywhere a moment can be asked for (#571, lib/haptics.ts) the same
 * TapTick draws no switch: in the iPhone app and wherever the Vibration
 * API exists, it plays its control's named moment on the press itself,
 * before any `await` in the control's own handler. That is "press".
 */

export { hapticsHere, iosMajor, tapTickOffered, type TickEnv } from "./haptics";

/** Whether this device's tap haptic is the switch under a finger (an iPhone's Safari). */
export function tapTickHere(): boolean {
  return hapticEnv() === "tick";
}

/** What a TapTick draws: the switch ("tick"), a press that plays its moment ("press"), or nothing. */
export type TapMode = "tick" | "press" | null;

/* The switch in Settings, read once and again whenever it changes. */
let mode: TapMode | undefined;
const read = (): TapMode => {
  if (mode === undefined) {
    const env = hapticEnv();
    mode = !readPrefs().haptics ? null : env === "tick" ? "tick" : env === "native" || env === "vibrate" ? "press" : null;
  }
  return mode;
};
function subscribe(changed: () => void): () => void {
  const heard = () => {
    mode = undefined;
    changed();
  };
  window.addEventListener(PREFS_CHANGED, heard);
  window.addEventListener("storage", heard);
  return () => {
    window.removeEventListener(PREFS_CHANGED, heard);
    window.removeEventListener("storage", heard);
  };
}

/**
 * What a TapTick should draw on this device with Haptics as it is. Null
 * on the server and while the server's page hydrates, so the markup
 * always agrees; the overlay or the press arrives a frame later.
 */
export function useTapMode(): TapMode {
  return useSyncExternalStore(subscribe, read, () => null);
}

/** True where the switch should be drawn: an iPhone's Safari with Haptics on. */
export function useTapTick(): boolean {
  return useTapMode() === "tick";
}

/** Tests only. */
export function resetTapTick(): void {
  mode = undefined;
}
