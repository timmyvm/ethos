"use client";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { whenIdle } from "@/lib/first-draw";
import { readPrefs } from "@/lib/prefs";

/**
 * The kit's app-wide hands (plan.md 5.2, WP2). Renders nothing.
 *
 * - Every tap with Sound on wakes the one audio context (lib/sound.ts
 *   `wakeSound`), in the capture phase so it runs inside the gesture,
 *   before the tap's own work (the /welcome pattern, #501). A sound a
 *   screen plays later, outside any tap, now has a context a tap
 *   started: XP counting up on a You opened cold, a ding on Say it
 *   better's test. A tap never changes the phone's audio session (a tap
 *   may be Stop, with the mic still open); the first sound asks for it.
 * - With Sound on, `air`'s bytes are fetched once the browser is idle,
 *   so the huge tier's layer is decoded long before it is needed. Sound
 *   off fetches nothing.
 * - A route change silences what the last screen left playing or
 *   waiting (`silenceAll`), and so does the page going hidden. Mounted
 *   before the page in the layout, so its layout effect runs before the
 *   new screen's own and never calls off the new screen's first sounds.
 *
 * The kit itself is not in the layout's bundle (#508): it loads when the
 * browser is idle, with Sound on, or on the first tap. Until it has
 * loaded nothing can be playing, so there is nothing to silence; a tap
 * that comes first starts the load on its pointerdown, and the same
 * tap's click, a few frames on, wakes the context inside the gesture.
 *
 * A finger going down never waits for any of it: the context is made while
 * the browser is idle, or once the press has been drawn, and woken as the
 * finger lifts, which is what a phone counts as the gesture.
 */

type Kit = typeof import("@/lib/sound");

let kit: Kit | null = null;
let loading: Promise<Kit> | null = null;

/** The kit, loaded once. */
export function loadKit(load: () => Promise<Kit> = () => import("@/lib/sound")): Promise<Kit> {
  if (!loading) {
    loading = load().then(
      (k) => (kit = k),
      (e) => {
        loading = null;
        throw e;
      }
    );
  }
  return loading;
}

/** The kit if it has loaded; null before. */
function loadedKit(): Kit | null {
  return kit;
}

/** The press is drawn, and then this. */
const behindThePress = (fn: () => void) => {
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => setTimeout(fn, 0));
  else setTimeout(fn, 0);
};

/** The events a tap is made of, heard in the capture phase. */
const TAP_EVENTS = ["pointerdown", "touchend", "click", "keydown"] as const;

const soundOn = () => {
  try {
    return readPrefs().sound;
  } catch {
    return false;
  }
};

/**
 * The listeners, on any window and document (a test passes stand-ins).
 * Returns their removal.
 */
export function installSoundUnlock(
  win: Pick<Window, "addEventListener" | "removeEventListener">,
  doc?: Pick<Document, "addEventListener" | "removeEventListener" | "visibilityState">,
  load: () => Promise<Kit> = loadKit
): () => void {
  const tap = (e?: { type?: string }) => {
    if (!soundOn()) return;
    const k = loadedKit();
    if (e?.type === "pointerdown") {
      if (!k) void load().then((made) => behindThePress(made.makeSound)).catch(() => {});
      else if (!k.soundContext()) behindThePress(k.makeSound);
    } else if (k) k.wakeSound();
    else void load().catch(() => {});
  };
  const hidden = () => {
    if (doc && doc.visibilityState !== "hidden") return;
    loadedKit()?.silenceAll();
  };
  for (const k of TAP_EVENTS) win.addEventListener(k, tap, true);
  win.addEventListener("pagehide", hidden);
  doc?.addEventListener("visibilitychange", hidden);
  return () => {
    for (const k of TAP_EVENTS) win.removeEventListener(k, tap, true);
    win.removeEventListener("pagehide", hidden);
    doc?.removeEventListener("visibilitychange", hidden);
  };
}

/** Tests only: forget the loaded kit. */
export function resetSoundUnlockForTests(): void {
  kit = null;
  loading = null;
}

export function SoundUnlock() {
  useEffect(() => installSoundUnlock(window, document), []);

  useEffect(() => {
    if (!soundOn()) return;
    return whenIdle(() => {
      void loadKit()
        .then((k) => {
          k.prefetchSamples();
          /* not while a mic is open: nothing here may touch a phone's audio then */
          if (!document.querySelector("[data-live]")) k.makeSound();
        })
        .catch(() => {});
    }, 4000);
  }, []);

  const path = usePathname();
  const last = useRef(path);
  useLayoutEffect(() => {
    if (last.current === path) return;
    last.current = path;
    loadedKit()?.silenceAll();
  }, [path]);

  return null;
}
