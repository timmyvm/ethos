"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { hapticAt } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/prefs";
import { ringEdge } from "@/lib/ring-edge";
import { playSound } from "@/lib/sound";
import { SOUND_HITS } from "@/lib/sound-recipes";

/**
 * When a closing arc reads as closed, ms after its fill starts: the
 * dash's 900ms ease-out (globals.css, `.ring-loop .ring-arc`) has done
 * 90% of its travel by 400, and the round caps meet over what is left.
 */
export const CLOSE_LANDS_MS = 400;

/**
 * The ring (DECISIONS #252). One closed loop, used everywhere a number
 * has a ceiling: a percentile against the population, the session you
 * are part way through, the streak inside its tier, a challenge that
 * resets tonight.
 *
 * Why a ring rather than a bar, honestly: `docs/closure.md` found no
 * comparative study showing a circle outperforms a line at the same
 * percentage, so the ring is NOT claimed to be more motivating on its
 * own. What it carries is a bounded GAP — the arc that is not drawn is
 * a visible, finite remainder, and the closure literature is about
 * remainders rather than shapes. A bar's remainder runs off the end of
 * its track; a ring's sits in the same glance as the number. That, and
 * it puts a to-go quantity in a square tile beside a value, which a bar
 * cannot do at this size.
 *
 * The rules it holds itself to:
 *
 *  - It animates FROM WHERE IT WAS. The dash is a CSS transition, so a
 *    re-render with a new value travels; it never cuts.
 *  - Closure is a moment: on the EDGE of completing, once, the loop
 *    plays `close` and is felt (`ringClose`) as its arc meets, and never
 *    on arrival at a ring that was already full.
 *  - Reduced motion puts the value there with no travel (globals.css).
 *  - It is `aria-hidden` and always sits with its number in text,
 *    because a ring is a picture of a value and never the value.
 *
 * `pathLength={1}` is what makes it simple: the browser rescales the
 * dash units to the path, so the arc length IS the fraction and no
 * circumference arithmetic appears anywhere.
 */

/**
 * What the ring is drawing. The colour is grammar, not decoration:
 *
 *   measured  sage, the colour this app already uses for what you
 *             earned (stars, the score card, silence that landed). A
 *             percentile is a measurement, so it wears that colour.
 *   open      terracotta. Reserved: no caller since the colour pass
 *             (26 Sep). The daily challenge wears `measured` now, because
 *             a terracotta ring under the floor's terracotta button was
 *             a second tap's colour on Today. Do not put it back there.
 *   quiet     stone, for a ring that is context rather than a target.
 *   trait     the nearest `[data-trait]`'s own tone (the colour pass on
 *             Today): a trait's ring wears the same colour as its
 *             lessons, so blue means pausing on every screen. Picture
 *             colour, never a tap and never earned; the caller sets
 *             `data-trait` on an ancestor and usually a `track`. A
 *             surface may pass `--ring-arc` where the solid tone is too
 *             light to hold 3:1 on its trough (Today's ochre, light).
 */
export type RingTone = "measured" | "open" | "quiet" | "lit" | "dim" | "trait";

const STROKE: Record<RingTone, string> = {
  measured: "var(--color-sage-600)",
  open: "var(--color-terracotta-500)",
  quiet: "var(--color-stone-400)",
  /* Below the median (#293): the same colour, one step lighter, so
     that a ring at the 12th and a ring at the 93rd stop wearing the
     identical green. */
  dim: "var(--color-sage-400)",
  /* On the deep sage card, where sage-600 disappears into the ground
     and `sage-lit` is the token that exists for exactly this. */
  lit: "var(--color-sage-lit)",
  trait: "var(--ring-arc, var(--tone))",
};

export function Ring({
  value,
  size = 72,
  thickness,
  tone = "measured",
  children,
  state = "idle",
  provisional = false,
  className = "",
  delay = 0,
  track,
  closeCue = true,
}: {
  /**
   * 0 to 1. Clamped, because a percentile of 1.02 is a bug, not a
   * flourish. `null` is unknown (loading, failed, never measured): the
   * trough alone, no arc, because unknown is never drawn as zero.
   */
  value: number | null;
  size?: number;
  /** Defaults to a twelfth of the diameter, which holds from 32 to 200px. */
  thickness?: number;
  tone?: RingTone;
  /** The number itself, in the middle. Text, always. */
  children?: ReactNode;
  /**
   * `thinking` breathes while a value is being computed, so a screen
   * that is working never looks like a screen that is broken.
   * `closing` is the one-shot lift when a loop completes.
   */
  state?: "idle" | "thinking" | "closing";
  /**
   * The SCALE is provisional, not the measurement. It used to dash the
   * trough (#264); since #293 it changes nothing drawn, because the
   * dash read as segmented data rather than as an estimate. Kept on the
   * prop so callers still say it, and a screen reader hears "estimate"
   * after the number.
   */
  provisional?: boolean;
  className?: string;
  /** Hold the fill back, so a row of rings lands one at a time. */
  delay?: number;
  /**
   * The trough, when the ring is not standing on paper. `sand` is the
   * app's unfilled-trough colour and it is invisible on the deep card,
   * so that one surface passes its own.
   */
  track?: string;
  /**
   * Off where the caller's own moment carries the closing (the trait
   * page's ding as its ring rises): one moment, one sound.
   */
  closeCue?: boolean;
}) {
  const known = value !== null && Number.isFinite(value);
  const clamped = known ? Math.max(0, Math.min(1, value)) : 0;
  const stroke = thickness ?? Math.max(3, Math.round(size / 12));
  const r = (size - stroke) / 2;

  /*
   * Start empty and travel on the next frame. Rendering the final
   * length immediately paints a finished ring with nothing left to
   * animate, and the arrival IS the information.
   */
  const [drawn, setDrawn] = useState(0);
  /* null until the first value is seen, and that is the whole fix.
     See the buzz effect below. */
  const closed = useRef<boolean | null>(null);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setDrawn(clamped);
      return;
    }
    const t = setTimeout(() => setDrawn(clamped), Math.max(16, delay));
    return () => clearTimeout(t);
  }, [clamped, delay]);

  /*
   * The close fires on the EDGE, once. A ring that is already full when
   * the screen opens has not just closed, and a phone that buzzes on
   * arrival is a phone that buzzes for nothing.
   *
   * That is what this said and not what it did (#281). The ref started
   * at `false`, which is a claim about a ring nobody had seen yet, so a
   * ring mounting at 1 read as a transition from open to closed and
   * buzzed. It has never fired in practice only because the one caller
   * passes a fraction that reaches 1 on a perfect recording alone. The
   * daily challenge ring mounts already full on most evenings, so every
   * visit to Today after closing it would have buzzed again.
   *
   * The first value is a reading, not an edge: it seeds and returns.
   * An unknown one (null while a screen loads) is not even a reading: it
   * seeded as an open ring, so the trait page's stage, mounting null and
   * filling to 1, closed on every visit (lib/ring-edge.ts).
   *
   * On the edge (plan A36): the `close` sound, its second note (its
   * land) on the frame the arc meets, `CLOSE_LANDS_MS` into the fill,
   * and `ringClose` felt on that same note. Under reduced motion the arc
   * is full at once, and so is the moment.
   */
  const cue = useRef(closeCue);
  cue.current = closeCue;
  useEffect(() => {
    const step = ringEdge(closed.current, known ? clamped : null);
    closed.current = step.seen;
    if (!step.edge || !cue.current) return;
    const meets = prefersReducedMotion() ? 0 : Math.max(16, delay) + CLOSE_LANDS_MS;
    const at = Math.max(0, meets - SOUND_HITS.close.land * 1000);
    const sound = playSound("close", { delayS: at / 1000 });
    const felt = hapticAt("ringClose", at);
    return () => {
      sound?.drop();
      felt();
    };
    // The edge is the value's; `delay` is read as it closes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clamped, known]);

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden
        focusable="false"
        /*
         * `ring-loop`, not `ring`: Tailwind ships a `ring` utility that
         * paints a square box-shadow, so the class name alone drew a
         * cream rectangle around every ring in the app. Nothing in the
         * computed border or outline explained it, which is exactly how
         * long that takes to find.
         */
        className={`ring-loop ${state === "thinking" ? "ring-thinking" : ""} ${
          state === "closing" ? "ring-closing" : ""
        }`}
      >
        {/* The trough: the part that is NOT done, drawn, because the
            remainder is what the closure research is actually about. */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          /* Solid whatever the scale's quality (#293): the dashed
             trough read as segmented data, not as "estimating", to
             every cold reader who met it. */
          stroke={track ?? "var(--color-sand)"}
          strokeWidth={stroke}
          pathLength={1}
          strokeLinecap="butt"
        />
        {/* A round cap on a zero-length dash still paints a dot at
            twelve o'clock, which reads as a little progress: an empty
            arc (unknown, a real 0, or the frame before the travel) is
            capped flat, so it draws nothing at all. */}
        <circle
          className="ring-arc"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={STROKE[tone]}
          strokeWidth={stroke}
          strokeLinecap={known && drawn > 0 ? "round" : "butt"}
          pathLength={1}
          strokeDasharray={`${drawn} 1`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      {children !== undefined && (
        <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center leading-none">
          {children}
          {/* practice-detail-21: the number is read with what it is. */}
          {provisional && <span className="sr-only">estimate</span>}
        </span>
      )}
    </span>
  );
}
