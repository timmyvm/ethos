"use client";

import { useLayoutEffect, useRef } from "react";
import { Unread } from "@/components/press/Pitch";
import { still } from "@/components/press/still";

/** Where the landing's booth was as they pressed Get started, and when. */
let left: { at: DOMRect; when: number } | null = null;
/** That booth is this one: hello's comes from where it was, down the page and a little taller, and is never drawn twice (DESIGN.md, section 8). */
export const leaveBooth = (el: Element | null) => { left = el && { at: el.getBoundingClientRect(), when: performance.now() }; };
/** Longer ago than this and it was not the last screen. */
const WAS_MS = 2000;

/**
 * The booth he stands in front of on the pages of the first run that are only something he says:
 * hello, the reminder, and the one for somebody under 16. It is an account page's own
 * (components/auth/Made.tsx `RecordBooth`): 16 under his words and 16 over the key, with a record
 * nobody has said anything on yet behind his head. He is the walk's (components/press/Walk.tsx),
 * which lays its words out by measuring them, so how far down they come on this phone is measured
 * here, and the stylesheet does the rest (app/look/front.css `.his-booth`). It is on the page all
 * the way through, and only seen on those three. On a computer it is seen on every page of the
 * walk, at the left of what there is to answer and as tall as the window: with him in it on the
 * pages he is on, and on the questions between with the record alone.
 */
export function HisBooth({ on }: { /** which of them he is on, or null */ on: string | null }) {
  const booth = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const flow = booth.current?.closest<HTMLElement>(".flow"), room = flow?.querySelector<HTMLElement>(".walk-stage");
    if (!on || !flow || !room) return;
    let words: HTMLElement | null = null;
    const look = () => {
      /* his words now, and never those of the page that is on its way out: come back to, this one is drawn a moment after that one is let go of */
      const now = room.querySelector<HTMLElement>(".walk-scene:not([data-out]) > .walk-says");
      if (now !== words) { if (words) sized.unobserve(words); words = now; if (now) sized.observe(now); }
      if (!now) return;
      flow.style.setProperty("--booth-from", `${room.offsetTop + now.offsetTop + now.offsetHeight}px`);
      flow.style.setProperty("--booth-to", `${room.offsetTop + room.offsetHeight}px`);
    };
    const sized = new ResizeObserver(look), drawn = new MutationObserver(look);
    look();
    sized.observe(room);
    drawn.observe(room, { childList: true });
    const from = left;
    left = null;
    if (from && performance.now() - from.when < WAS_MS && !still()) {
      const page = flow.getBoundingClientRect(), here = booth.current!.getBoundingClientRect();
      /* on a phone the two are as wide as each other; on a computer that one was as wide as the page, and this is one half of it */
      const across = Math.abs(here.width - from.at.width) > 1 ? { left: `${from.at.left - page.left}px`, width: `${from.at.width}px` } : null;
      const frames = [{ top: `${from.at.top - page.top}px`, height: `${from.at.height}px`, ...across, offset: 0 }];
      /* on the one spring (app/globals.css, --move), or the nearest curve on a phone that has not got it; and where it goes across, as he does (components/press/Walk.tsx), so he is in front of it all the way */
      try { booth.current!.animate(frames, across ? { duration: 560, easing: "cubic-bezier(0.5, 0, 0.18, 1)" } : { duration: 400, easing: getComputedStyle(document.documentElement).getPropertyValue("--move").trim() }); }
      catch { booth.current!.animate(frames, { duration: 400, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }); }
      /* what was on it went with the words */
      booth.current!.firstElementChild?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
    }
    return () => { sized.disconnect(); drawn.disconnect(); };
  }, [on]);
  return <span ref={booth} className="his-booth booth" data-dark="" aria-hidden="true"><Unread /></span>;
}
