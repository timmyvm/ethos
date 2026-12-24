"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { haptic } from "@/lib/haptics";
import { FIRST_PRICE_CENTS, LADDER_CENTS, formatBare } from "@/lib/pricing";

/**
 * The price that goes down every month you stay (lib/pricing.ts), drawn as the
 * app's own line: a bar a month, each as tall as its price measured from zero,
 * so A$6.99 stands a little over half as tall as A$12.99 and a drop looks like
 * the drop it is. The last month runs on past the edge of the sheet, because
 * from there the price stays.
 *
 * Two things, by whether it answers:
 *  - **a slider** (the Premium sheet, with `onPick`): every bar is a key. Press
 *    one, or run a finger along them, and each goes down under it; the one you
 *    are on turns white. It is one `role="slider"`: the arrow keys move it, and
 *    what it says is `valueText`.
 *  - **a picture** (your plan, the month it drops): flat, because it cannot be
 *    pressed. The months you have paid and the one you are in are in the paid
 *    colour, the ones to come in the ground's grey, and a month a cancelled
 *    plan will not reach is a dot, as anything nobody has said yet is. `label`
 *    is the whole of it in a sentence.
 */
const MONTHS = LADDER_CENTS.length;
/** How tall month 1 stands; every other month is measured against it. On a short screen the whole line stands shorter, all of it by as much (`--k`). */
export const TALL = { l: 92, m: 84, s: 36 } as const;
type LineSize = keyof typeof TALL;
export const barHeight = (size: LineSize, cents: number) => Math.round((TALL[size] * cents) / FIRST_PRICE_CENTS);

/** How far a finger goes sideways before a touch here is a scrub and not the sheet's scroll. */
const SCRUB_PX = 8;
/** A finger that rests on a bar presses it after this long, if it has not become a scroll or a scrub. */
const REST_MS = 90;

const inLine = (n: number) => Math.min(MONTHS, Math.max(1, Math.round(n)));
/** Where a key takes somebody on month `on`; null for a key that is not the slider's. */
export function monthForKey(key: string, on: number): number | null {
  const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, Home: -MONTHS, End: MONTHS }[key];
  return step === undefined ? null : inLine(on + step);
}

export function PriceLine({
  size,
  at,
  onPick,
  never = false,
  names,
  bleed = 0,
  late = 0,
  label,
  valueText,
  summary,
  className = "",
}: {
  size: LineSize;
  /** The month it is on, 1 to 7. Null: nobody is on it yet. */
  at: number | null;
  onPick?: (month: number) => void;
  /** The months after `at` will not come: the plan is set to end. */
  never?: boolean;
  /** What stands under each bar ("Dec"). The small size has none. */
  names?: readonly string[];
  /** How far the last bar runs on, through its parent's gutter. */
  bleed?: number;
  /** ms before the bars stand up: a sheet has to have risen first. */
  late?: number;
  /** The slider's name, or the picture in a sentence. */
  label: string;
  /** What the slider says at a month: "Month 4, from 24 January, A$9.99". */
  valueText?: (month: number) => string;
  /** The whole line in one sentence, for somebody who cannot see it. Read once, before the slider. */
  summary?: string;
  className?: string;
}) {
  const bars = useRef<HTMLDivElement>(null);
  const answers = !!onPick;
  const now = at === null ? null : inLine(at);
  /** The month under the finger. */
  const [down, setDown] = useState<number | null>(null);

  /** The finger: where it started and the month it is on (a ref: a flick is over before React has drawn it). A touch is nobody's until it goes sideways (`ours`) or lifts: it may be the sheet's scroll, and a scroll that began here must never change the price. */
  const hand = useRef<{ id: number; touch: boolean; x: number; y: number; ours: boolean; before: number; at: number } | null>(null);
  const resting = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notResting = () => {
    if (resting.current !== null) clearTimeout(resting.current);
    resting.current = null;
  };
  useEffect(() => notResting, []);

  /* From the first move that leans sideways the finger is this line's, so the browser must not pan with it. React's own touchmove is passive and cannot say so. */
  useEffect(() => {
    const el = bars.current?.parentElement;
    if (!el || !answers) return;
    const hold = (e: TouchEvent) => {
      const h = hand.current;
      if (!h?.touch || e.touches.length !== 1 || !e.cancelable) return;
      if (!h.ours && Math.abs(e.touches[0].clientX - h.x) <= Math.abs(e.touches[0].clientY - h.y)) return;
      e.preventDefault();
    };
    el.addEventListener("touchmove", hold, { passive: false });
    return () => el.removeEventListener("touchmove", hold);
  }, [answers]);

  const monthAt = (clientX: number) => {
    const row = bars.current;
    const [a, b] = Array.from(row?.children ?? []) as HTMLElement[];
    if (!row || !a || !b) return 1;
    return inLine(Math.floor((clientX - row.getBoundingClientRect().left) / (b.offsetLeft - a.offsetLeft)) + 1);
  };
  const go = (to: number, from = now ?? 1) => {
    if (to === from) return;
    /* felt once a month crossed, and never on the way up */
    haptic("detent", { times: Math.min(6, Math.abs(to - from)) });
    onPick?.(to);
  };
  const done = () => {
    notResting();
    hand.current = null;
    setDown(null);
  };

  const slider = answers
    ? {
        role: "slider",
        tabIndex: 0,
        "aria-label": label,
        "aria-valuemin": 1,
        "aria-valuemax": MONTHS,
        "aria-valuenow": now ?? 1,
        "aria-valuetext": valueText?.(now ?? 1),
        "aria-orientation": "horizontal" as const,
        "data-press-ok": "a slider: each month is a key of it",
        onKeyDown: (e: KeyboardEvent) => {
          const to = monthForKey(e.key, now ?? 1);
          if (to === null) return;
          e.preventDefault();
          go(to);
        },
        onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
          const touch = e.pointerType === "touch";
          /* A mouse or a pen chooses as it lands, and is never the sheet's drag. A finger might be, so the sheet hears about it (components/ui/Overlay.tsx). */
          if (!touch) e.stopPropagation();
          if (e.pointerType === "mouse" && e.button !== 0) return;
          const n = monthAt(e.clientX);
          const before = now ?? 1;
          hand.current = { id: e.pointerId, touch, x: e.clientX, y: e.clientY, ours: false, before, at: n };
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // A pointer the browser no longer follows: lifting it still chooses.
          }
          if (!touch) {
            setDown(n);
            go(n, before);
            return;
          }
          notResting();
          const id = e.pointerId;
          resting.current = setTimeout(() => {
            const h = hand.current;
            if (h?.id === id && !h.ours) setDown(h.at);
          }, REST_MS);
        },
        onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
          const h = hand.current;
          if (!h || h.id !== e.pointerId) return;
          const n = monthAt(e.clientX);
          if (h.touch && !h.ours) {
            const x = Math.abs(e.clientX - h.x);
            const y = Math.abs(e.clientY - h.y);
            if (Math.max(x, y) < SCRUB_PX) return;
            /* up or down first: the sheet's, and nothing was chosen */
            if (y >= x) return done();
            notResting();
            h.ours = true;
            h.at = n;
            setDown(n);
            go(n, h.before);
            return;
          }
          if (n === h.at) return;
          const was = h.at;
          h.at = n;
          h.ours = true;
          setDown(n);
          go(n, was);
        },
        onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
          const h = hand.current;
          if (!h || h.id !== e.pointerId) return;
          done();
          if (h.touch && !h.ours) {
            /* a tap: it still goes down and comes up, so it is seen */
            setDown(h.at);
            resting.current = setTimeout(() => setDown(null), REST_MS);
            go(h.at, h.before);
          }
        },
        onPointerCancel: (e: PointerEvent<HTMLDivElement>) => {
          const h = hand.current;
          if (!h || h.id !== e.pointerId) return;
          done();
          /* The browser took it after all. A finger had chosen nothing; what a mouse chose as it landed goes back. */
          if (!h.touch && !h.ours && h.at !== h.before) onPick?.(h.before);
        },
        onLostPointerCapture: () => {
          if (hand.current) done();
        },
      }
    : { role: "img", "aria-label": label };

  return (
    <div className={className} style={{ marginRight: -bleed }}>
      {answers && summary ? <p className="sr-only">{summary}</p> : null}
      <div className="months" data-size={size} data-flat={answers ? undefined : ""} data-bleed={bleed > 0 ? "" : undefined} style={{ "--bleed": `${bleed}px`, "--late": `${late}ms` } as CSSProperties} {...slider}>
        <div ref={bars} aria-hidden="true" className="months-bars" style={{ height: `calc(${TALL[size]}px * var(--k, 1) + var(--depth))` }}>
          {LADDER_CENTS.map((cents, i) => {
            const n = i + 1;
            const state = now === null || n > now ? (never && now !== null ? "never" : "next") : n === now ? "now" : answers ? "next" : "paid";
            return (
              <span key={n} data-month={n} data-state={state} data-down={down === n ? "" : undefined} style={{ "--h": `${barHeight(size, cents)}px`, "--i": i } as CSSProperties}>
                {size === "s" || state === "never" ? null : <b>{formatBare(cents)}</b>}
              </span>
            );
          })}
        </div>
        {size !== "s" && names?.length === MONTHS ? (
          <div aria-hidden="true" className="months-names">
            {names.map((name, i) => <span key={i} data-on={i + 1 === now ? "" : undefined}>{name}</span>)}
          </div>
        ) : null}
      </div>
    </div>
  );
}
