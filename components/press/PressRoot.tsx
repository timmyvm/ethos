"use client";

import { useEffect } from "react";
import { hearBacks } from "@/lib/back-closes";
import { haptic, pressFelt, pressLet, type Moment } from "@/lib/haptics";
import { attachPress } from "./engine";
import { watchTaps } from "./second-tap";

/* as this loads, and so before the router listens: a back that only shuts a sheet is not its business */
hearBacks();

/** What a press feels like, by what is pressed. An element that means something else says so in `data-haptic`; "none" is a control that plays its own. */
function momentOf(el: HTMLElement): Moment | null {
  const said = el.closest<HTMLElement>("[data-haptic]")?.dataset.haptic;
  if (said === "none") return null;
  if (said) return said as Moment;
  if (el.matches(".rec,.rc-disc,.key:not([data-tone='plain'],[data-tone='quiet'],[data-size='s'])")) return "primary";
  if (el.matches(".key")) return "tap";
  if (el.matches("[role='switch']")) return "toggle";
  /* a word in a sentence is read more often than it is pressed */
  if (el.matches("p a, .text-link, .tw")) return null;
  return "select";
}

/**
 * The press, for the whole app (engine.ts). Mounted once in the root layout.
 *
 * It is felt on the way down, as the key hits the bottom: in the iPhone app and
 * on Android. An iPhone's Safari can only tick on release, which is
 * components/ui/TapTick.tsx. What cannot be opened is felt as a no: two taps.
 * Never while a mic is hot (`data-live` on the screen that holds it): the motor
 * is a sound the mic would hear.
 */
export function PressRoot() {
  useEffect(() => {
    (window as unknown as { __press?: boolean }).__press = true;
    const deaf = watchTaps();
    const off = attachPress(
      document,
      (el) => {
        if (document.querySelector("[data-live]")) return;
        const moment = momentOf(el);
        if (moment) pressFelt(moment);
      },
      pressLet,
      () => (document.querySelector("[data-live]") ? undefined : haptic("shut")),
    );
    return () => { off(); deaf(); };
  }, []);
  return null;
}
