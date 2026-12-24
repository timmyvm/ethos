"use client";

import { useEffect, useRef } from "react";
import type { Moment } from "@/lib/haptics";
import { useTapMode } from "@/lib/tap-tick";

/**
 * The haptic under a tap, where a phone only gives it on release
 * (lib/tap-tick.ts).
 *
 * In the iPhone app and on Android a press is felt on the way down
 * (components/press/PressRoot.tsx), and all this does is tell it which moment
 * this control means: `tap` unless said, `toggle` for a switch, `spin` for a
 * reel's, `null` for one whose handler plays its own (Stop).
 *
 * In an iPhone's Safari nothing but a native switch can make the phone tick, so
 * there it draws a transparent label over the whole button, wired to a hidden
 * one. The person's own tap lands on the label; the label hands it to the
 * switch as a trusted click, the switch toggles, and iOS plays its one tick. The
 * tap still bubbles from the label to the button, so its `onClick` runs as it
 * always did, once: the switch's own click stops where it is.
 *
 * Rules it lives by:
 *  - A button, never a link: a label inside an `<a>` keeps the link from going
 *    anywhere.
 *  - Never over a button that sends a form (`sends`). By the standard a tap on a
 *    label is the label's own, and the form is not sent. WebKit passes it on, so it
 *    works on an iPhone today (18.0 and 26.6, tried); signing in does not lean on
 *    that for the sake of a tick.
 *  - The button must be positioned (`relative`): the label covers it.
 *  - Not on a disabled button. A label is not disabled with its button, and a
 *    control that does nothing must not tick.
 *  - The switch keeps its native look (no `appearance: none`): WebKit plays
 *    nothing for one that has been restyled. It is hidden with `visibility`.
 *
 * `Key` puts one in by itself. None of it is for assistive tech or a keyboard:
 * the label is `aria-hidden` and the switch is out of the tab order.
 */
export function TapTick({ moment = "tap", sends = false }: { moment?: Moment | null; /** the button is a form's: `type="submit"` or `"reset"` */ sends?: boolean }) {
  const mode = useTapMode();
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const host = marker.current?.parentElement;
    if (mode !== "press" || !host) return;
    host.dataset.haptic = moment ?? "none";
    return () => { delete host.dataset.haptic; };
  }, [mode, moment]);
  if (mode === "press") return <span ref={marker} hidden data-tap-haptic={moment ?? "none"} />;
  if (mode !== "tick" || sends) return null;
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
