"use client";

import { useEffect, useRef } from "react";
import { haptic, type Moment } from "@/lib/haptics";
import { useTapMode } from "@/lib/tap-tick";

/**
 * The haptic under a tap (#449, #571, lib/tap-tick.ts).
 *
 * Put it inside a button as its last child, with the moment the tap
 * means (`tap` unless said: `primary` for the screen's filled tap,
 * `toggle` for a switch, `spin` for a reel's). `moment={null}` is a
 * control whose handler plays its own moment (Stop plays `recordStop`
 * as the mic closes): the switch for Safari, and no press besides.
 *
 * In an iPhone's Safari, where the phone can tick and Haptics is on, it
 * draws a transparent label over the whole button, wired to a hidden
 * native switch. The person's own tap lands on the label; the label
 * hands it to the switch as a trusted click, the switch toggles, and iOS
 * plays its one tick, whatever the moment. The tap still bubbles from
 * the label to the button, so the button's `onClick` runs as it always
 * did, once: the switch's own click stops where it is.
 *
 * In the iPhone app and wherever the Vibration API exists it draws no
 * switch: a hidden marker listens on its button and plays the moment on
 * the press, before React's handler runs and so before any `await` in
 * it. A keyboard's or a screen reader's press (a click with no detail)
 * plays nothing, as on the system's own buttons.
 *
 * Rules it lives by:
 *  - A button, never a link: a label inside an `<a>` keeps the link from
 *    going anywhere.
 *  - The button must be positioned (`relative`): the label covers it.
 *  - Not on a disabled button. A label is not disabled with its button,
 *    and a control that does nothing must not tick.
 *  - The switch keeps its native look (no `appearance: none`): WebKit
 *    plays nothing for a switch that has been restyled. It is hidden
 *    with `visibility`, which leaves it native.
 *
 * Nothing here is for assistive tech or a keyboard: the label is
 * `aria-hidden`, the switch is out of the tab order, and the button
 * under them is still the control.
 */
export function TapTick({ moment = "tap" }: { moment?: Moment | null }) {
  const mode = useTapMode();
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (mode !== "press" || moment === null) return;
    const host = marker.current?.parentElement;
    if (!host) return;
    const press = (e: MouseEvent) => {
      if (e.detail === 0 || (host as HTMLButtonElement).disabled) return;
      haptic(moment);
    };
    host.addEventListener("click", press);
    return () => host.removeEventListener("click", press);
  }, [mode, moment]);
  if (mode === "press") return moment === null ? null : <span ref={marker} hidden data-tap-haptic={moment} />;
  if (mode !== "tick") return null;
  return (
    <label aria-hidden="true" data-tap-tick="" className="tap-tick">
      <input
        type="checkbox"
        tabIndex={-1}
        // React has no name for it yet; the attribute is what WebKit reads.
        {...{ switch: "" }}
        onClick={(e) => e.stopPropagation()}
      />
    </label>
  );
}
