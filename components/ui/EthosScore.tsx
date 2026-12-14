"use client";

import { useState, type CSSProperties } from "react";
import { CountUp } from "@/components/CountUp";

/**
 * The Ethos number, drawn one way (#493). The morning tour found it three
 * ways: "665 /1000" bare on the glance, "Your Ethos 662 / 1000" on the
 * Log's stage and "616 your Ethos /1000" on a stored recording. Now it is
 * always the number in the display face and "/1000", one word, 4px after
 * it on the number's baseline. Where the screen needs to say what it is,
 * "Your Ethos" is an eyebrow above it (the Log's stage, a stored
 * recording), never a label beside it. Its change goes under it, through
 * `Trend` (components/ui/TrendMark.tsx).
 *
 * Presence, the app's other number out of 1000, is drawn by the same
 * line under its own "Your Presence" eyebrow (the #493 review). Today's
 * This week tile went with #500.
 *
 * `value` null is unknown, a dash, never zero (E33). `count` rolls it up
 * on arrival (#245); `still` draws the number as it is, for a glance
 * holding its place before it counts.
 */
export const OUT_OF = "/1000";

const SIZE = {
  /** The glance's 72, the results score step only. */
  xl: "text-num-xl",
  /** The screen's one big number: a stored recording. */
  hero: "text-num-hero",
  /** The Log's stage (#506): the glance's 72, the hero's 56 on a short or narrow phone (.log-number). */
  log: "log-number",
} as const;

export function EthosScore({
  value,
  size,
  count = false,
  durationMs,
  from,
  line,
  crossAt = null,
  onCount,
  onStage = false,
  srLabel,
  className = "",
}: {
  value: number | null;
  size: keyof typeof SIZE;
  /** Count up to the number on arrival. */
  count?: boolean;
  durationMs?: number;
  /** Where the count starts (CountUp `from`). */
  from?: number;
  /**
   * The turn's track (#537): a hairline under the digits, 0 to 1000, with
   * a notch at this line; its fill runs with the count. Unset, no track.
   */
  line?: number | null;
  /**
   * When the count passes the line, in ms from its start (lib/turn.ts
   * `turnCross`; the YAY wave, plan row 4): a 10 px sage dot pops at the
   * notch on that frame, with the line's note. Unset or null, the notch
   * stays the ink tick: a take under its line, or a number drawn still.
   */
  crossAt?: number | null;
  /**
   * Told when the count starts (CountUp's `onClimb`): the glance's clock
   * starts there, so its sounds, haptics and frames keep the digits' time.
   */
  onCount?: () => void;
  /** On a HeroStage: "/1000" takes the stage's ink. */
  onStage?: boolean;
  /** Words a screen reader hears before the number where no eyebrow says them. */
  srLabel?: string;
  className?: string;
}) {
  /* The turn's hairline and its dot start with the digits (the YAY wave):
     a count held back (the splash, a busy mount) holds them too. */
  const [turning, setTurning] = useState(false);
  const counting = count && line != null;
  const climb = counting || onCount ? () => {
    setTurning(true);
    onCount?.();
  } : undefined;
  return (
    <span data-ethos-score className={`flex items-baseline gap-1 ${className}`}>
      {srLabel && <span className="sr-only">{srLabel}</span>}
      {value === null ? (
        <span className={`font-display ${SIZE[size]} font-extrabold tabular-nums`}>{"—"}</span>
      ) : (
        <span data-score className={`font-display ${SIZE[size]} ${line != null ? "relative " : ""}font-extrabold tabular-nums`}>
          {count ? <CountUp value={value} durationMs={durationMs} from={from} onClimb={climb} /> : value}
          {line != null && (
            <span aria-hidden data-turn className="turn-track">
              <span
                className="turn-fill"
                data-turning={counting && turning ? "" : undefined}
                style={{ "--to": counting && !turning ? 0 : Math.min(1, value / 1000) } as CSSProperties}
              />
              <span className="turn-notch" style={{ left: `${Math.min(100, Math.max(0, line / 10))}%` }} />
              {crossAt != null && (!counting || turning) && (
                <span
                  data-notch-dot
                  className="notch-dot"
                  style={{ left: `${Math.min(100, Math.max(0, line / 10))}%`, "--pop-at": `${Math.max(0, crossAt)}ms` } as CSSProperties}
                />
              )}
            </span>
          )}
        </span>
      )}
      <span className={`whitespace-nowrap text-body font-normal ${onStage ? "stage-ink" : "text-stone-500"}`}>
        {OUT_OF}
      </span>
    </span>
  );
}
