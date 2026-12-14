"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { EASE_IN_OUT, EASE_OUT, SPIN, spinAt, spinStop, spinTicks } from "@/lib/motion";
import { haptic } from "@/lib/haptics";
import { prefersReducedMotion } from "@/lib/prefs";
import { SPRING, springEasing, springMs } from "@/lib/spring";

/**
 * The reel (DECISIONS #278, lengthened by the first-user feedback round).
 *
 * Two screens drew a topic at random and both called what they did "a
 * reel, not a swap" while doing neither: six `setState` swaps 70ms
 * apart with the text held at 40% opacity. Nothing travelled. #278 made
 * it one strip in a fixed window, but kept it inside 300ms with three
 * candidates, "fast, on purpose". A first-time user asked for a longer
 * spin: at that speed the draw is over before it reads as a draw.
 *
 * So it is a slot reel now (`SPIN` and `spinAt` in lib/motion.ts):
 * about twenty candidates, fast off the mark and braking steadily, so
 * the last few tick past late; it arrives still moving, bounces a few
 * pixels past and back, and the landed prompt lifts from dim to full
 * and pops. `transform` and `opacity` only.
 *
 * In the hand it is two touches, no more (#306, the YAY wave's plan C):
 * the spin tap's own TapTick (`spin`, drawn by the caller's button) and
 * one tick at the stop (`reelLand`). No tick per candidate: a reel that
 * buzzes as each cell passes is a slot machine in the hand, and the reel
 * only picks a topic.
 *
 * The bounce is why there is a frame AFTER the one it settles on.
 * Without something under the landing frame the swing shows the empty
 * bottom of the window, which looks like a bug rather than a wheel.
 * That frame fades out as the reel arrives, so what peeks up during the
 * bounce is a dim edge, never a row of stray ascenders.
 *
 * `data-motion="reduce"` never starts: the draw is handed back
 * immediately.
 *
 * `land()` (D14) is a tap that will not wait for the wheel: the reel
 * settles on the topic it already drew, from wherever it is on screen,
 * on --spring-snappy (354ms), hands the topic back, and then calls the
 * caller's `then` once, so Start takes the topic it shows. A second tap
 * while it settles does nothing.
 */

/** How dim a candidate is while it flashes past. The landing lifts to 1. */
const PASSING = 0.42;

export interface ReelState<T> {
  /** The strip, or null when the wheel is at rest. */
  strip: T[] | null;
  /** Index within `strip` the wheel settles on. */
  landing: number;
  rolling: boolean;
  /** `land()` has the wheel: it is settling on the snappy spring. */
  settling: boolean;
  spin: () => void;
  /**
   * Settle now on the drawn topic and call `then` with it once the
   * spring is at rest; at rest already, `then` runs at once with the
   * current one. Returns false when a settle is already under way.
   */
  land: (then?: (item: T) => void) => boolean;
}

/** How long `land()` takes: the snappy spring, critically damped. */
export const LAND_MS = springMs(SPRING.snappy);

/**
 * Owns the draw and the timing; the caller owns the button and what a
 * drawn item looks like.
 *
 * `draw` takes the id to exclude, which is the signature both existing
 * pools already have (`spin` in lib/topics.ts, the boss's own picker).
 * It is called once a spin, for the landing. `pass` fills the strip that
 * flashes past, as often as it takes; without one it is `draw`. A draw
 * with a memory (Today's topics, #473) passes a plain one, so twenty
 * candidates nobody reads are not remembered as shown, and the strip is
 * not drawn from the few topics a walk has left near its end.
 */
export function useReel<T extends { id: string }>({
  current,
  draw,
  pass = draw,
  onLand,
}: {
  current: T;
  draw: (excludeId: string | null) => T;
  pass?: (excludeId: string | null) => T;
  onLand: (item: T) => void;
}): ReelState<T> {
  const [strip, setStrip] = useState<T[] | null>(null);
  const [settling, setSettling] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  /* The spin's draw, and whether it has been handed back yet: `land()`
     hands it back itself when it beats the stop. */
  const drawn = useRef<{ item: T; handed: boolean } | null>(null);
  /* Two taps in one frame both see `settling` false; the ref does not. */
  const settlingNow = useRef(false);

  useEffect(
    () => () => {
      for (const t of timers.current) clearTimeout(t);
    },
    []
  );

  function spin() {
    if (strip) return;
    /* Felt as the spin tap's TapTick, under the finger: nothing here. */
    const landed = draw(current.id);
    if (prefersReducedMotion()) {
      onLand(landed);
      return;
    }
    /* Where it is now, the candidates, where it stops, and one under
       that for the bounce to show. No two neighbours repeat, and
       neither the prompt it leaves nor the one it lands on flashes past
       mid-spin: seeing the landing a cell early, in the slowest part,
       reads as a stutter. `pass` only excludes one id, so the rest is a
       retry; the pools run to fifty and more, so it rarely takes two. */
    const avoid = (...ids: string[]) => {
      let t = pass(ids[0]);
      for (let tries = 0; tries < 8 && ids.includes(t.id); tries++) t = pass(ids[0]);
      return t;
    };
    const lead: T[] = [];
    let last = current.id;
    for (let i = 0; i < SPIN.lead; i++) {
      const t = avoid(last, landed.id, current.id);
      lead.push(t);
      last = t.id;
    }
    const next = [current, ...lead, landed, avoid(landed.id, last)];
    drawn.current = { item: landed, handed: false };
    setStrip(next);

    /* On the stop, its one tick and the hand-back together, so the
       screen's labels (the shape, "The wheel says") change as it lands
       rather than a beat after. The buttons wait for the settle:
       `rolling` holds until the strip clears. */
    const stop = spinStop();
    timers.current = [
      setTimeout(() => {
        haptic("reelLand");
        if (drawn.current) drawn.current.handed = true;
        onLand(landed);
      }, stop),
      setTimeout(() => {
        timers.current = [];
        drawn.current = null;
        setStrip(null);
      }, SPIN.ms),
    ];
  }

  function land(then?: (item: T) => void): boolean {
    if (settlingNow.current) return false;
    const d = drawn.current;
    if (!strip || !d) {
      then?.(current);
      return true;
    }
    settlingNow.current = true;
    for (const t of timers.current) clearTimeout(t);
    haptic("reelLand");
    if (!d.handed) {
      d.handed = true;
      onLand(d.item);
    }
    setSettling(true);
    timers.current = [
      setTimeout(() => {
        timers.current = [];
        drawn.current = null;
        settlingNow.current = false;
        setSettling(false);
        setStrip(null);
        then?.(d.item);
      }, LAND_MS),
    ];
    return true;
  }

  return {
    strip,
    landing: strip ? strip.length - 2 : 0,
    rolling: strip !== null,
    settling,
    spin,
    land,
  };
}

/**
 * The window. Fixed height, one cell per frame, the whole column
 * translated by whole cells.
 */
export function Reel<T extends { id: string }>({
  state,
  current,
  render,
  className = "",
}: {
  state: ReelState<T>;
  current: T;
  render: (item: T) => ReactNode;
  className?: string;
}) {
  const { strip, landing, settling } = state;
  const win = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLDivElement>(null);
  const landed = useRef<HTMLDivElement>(null);
  /* The spin's animations, so a settle can take over from them. */
  const running = useRef<Animation[]>([]);

  /*
   * The spin runs on the Web Animations API, started in a LAYOUT effect:
   * the animation exists before the strip's first paint, so that paint
   * is keyframe 0 (the current prompt, in place) and never the resting
   * transform. That replaces #278's two-render dance, which mounted the
   * strip at rest and set the transform on the next frame.
   *
   * Pixels, measured off the window, because a keyframe cannot lean on
   * `--reel-cell` the way the resting transform does.
   */
  useLayoutEffect(() => {
    if (!strip || !win.current || !column.current) return;
    /* `offsetHeight`, the layout size: a bounding rect includes ancestor
       transforms, and the roulette arrives scaled to 0.985, so a Spin
       tapped during that entrance would measure every cell short and
       snap by twenty-odd pixels when the animation hands back. */
    const cell = win.current.offsetHeight;
    const { ms, pop } = SPIN;
    const stop = spinStop();
    const at = (t: number) => Math.min(1, t / ms);
    /* The path, sampled about once a frame from `spinAt`, linear in
       between. One function drives this and the haptic ticks. */
    const path: Keyframe[] = [];
    for (let t = 0; t < ms; t += 16) {
      path.push({ offset: at(t), transform: `translateY(${-spinAt(t, landing) * cell}px)` });
    }
    path.push({ offset: 1, transform: `translateY(${-landing * cell}px)` });
    /* The last candidate taking the window: from here the landed prompt
       brightens, and the one under it fades, both done by the stop. */
    const ticks = spinTicks(landing);
    const arriving = at(ticks[ticks.length - 1] ?? stop * 0.9);
    const live = [
      column.current.animate(path, { duration: ms }),
      /* The pop: the window lifts a few percent at the stop, and back. */
      win.current.animate(
        [
          { offset: 0, transform: "scale(1)" },
          { offset: at(stop), transform: "scale(1)", easing: EASE_OUT },
          { offset: at(stop + pop * 0.35), transform: "scale(1.045)", easing: EASE_IN_OUT },
          { offset: at(stop + pop), transform: "scale(1)" },
          { offset: 1, transform: "scale(1)" },
        ],
        { duration: ms }
      ),
    ];
    /* The highlight: the landed prompt arrives dim like every other
       candidate and comes up to full as it stops. */
    const fade = (el: Element | null | undefined, from: number, to: number) => {
      if (!el) return;
      live.push(
        el.animate(
          [
            { offset: 0, opacity: from },
            { offset: arriving, opacity: from, easing: EASE_OUT },
            { offset: at(stop), opacity: to },
            { offset: 1, opacity: to },
          ],
          { duration: ms }
        )
      );
    };
    fade(landed.current, PASSING, 1);
    fade(landed.current?.nextElementSibling, PASSING, 0);
    running.current = live;
    return () => {
      for (const a of running.current) a.cancel();
      running.current = [];
    };
  }, [strip, landing]);

  /*
   * The settle (`land()`, D14): read where the column and the landed
   * prompt are on screen this frame, drop the spin, and carry them to
   * rest on the snappy spring, so the wheel never jumps.
   */
  useLayoutEffect(() => {
    if (!settling || !strip || !win.current || !column.current) return;
    const cell = win.current.offsetHeight;
    const col = column.current;
    const from = new DOMMatrixReadOnly(getComputedStyle(col).transform).m42;
    const lit = landed.current;
    const under = lit?.nextElementSibling ?? null;
    const opacity = (el: Element | null) => (el ? Number(getComputedStyle(el).opacity) : 1);
    const [litFrom, underFrom] = [opacity(lit), opacity(under)];
    for (const a of running.current) a.cancel();
    const timing = { duration: LAND_MS, easing: springEasing(SPRING.snappy), fill: "forwards" as const };
    const next = [
      col.animate(
        [{ transform: `translateY(${from}px)` }, { transform: `translateY(${-landing * cell}px)` }],
        timing
      ),
    ];
    if (lit) next.push(lit.animate([{ opacity: litFrom }, { opacity: 1 }], timing));
    if (under) next.push(under.animate([{ opacity: underFrom }, { opacity: 0 }], timing));
    running.current = next;
  }, [settling, strip, landing]);

  /*
   * `off` is DERIVED rather than stored, which is not a style
   * preference. Resetting it in an effect when the strip clears leaves
   * one painted frame where a one-cell column is still translated
   * twenty cells up, so the window is empty. Derived, the strip and its
   * transform leave in the same commit the landed prompt arrives in.
   * While rolling it is the landing, which is what the animation hands
   * back to when it ends.
   */
  const frames = strip ?? [current];
  const off = strip ? landing : 0;

  return (
    <div
      ref={win}
      className={`relative origin-left overflow-hidden ${className}`}
      /* The WINDOW is one cell tall and clips. Without a height here the
         column simply makes the page grow. */
      style={{ height: CELL }}
      aria-live="polite"
    >
      <div
        ref={column}
        /* Promoted only while it spins. At rest a standing layer is one
           per reel for nothing, and the pop would scale a 1x bitmap of
           the landed prompt, softening it just when it should be crisp. */
        className={strip ? "will-change-transform" : undefined}
        style={{
          /* Cell heights, not percentages. A percentage on a transform
             is a percentage of the moving element's own box, and the
             column is `frames.length` cells tall. */
          transform: `translateY(calc(${CELL} * -${off}))`,
        }}
      >
        {frames.map((item, i) => (
          <div
            key={`${item.id}-${i}`}
            ref={strip && i === landing ? landed : undefined}
            style={{
              height: CELL,
              /* The prompt it leaves stays full, so frame 0 is exactly
                 the card at rest; everything passing is dim. */
              opacity: strip && i !== 0 && i !== landing ? PASSING : undefined,
            }}
            className="overflow-hidden"
            aria-hidden={strip ? i !== landing : undefined}
          >
            {render(item)}
          </div>
        ))}
      </div>
    </div>
  );
}

/** One prompt's worth of window. Overridable per screen with the same
    custom property, because the boss's titles are shorter. */
const CELL = "var(--reel-cell, 5.75rem)";
