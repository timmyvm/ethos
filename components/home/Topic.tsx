"use client";

import { useLayoutEffect, useRef } from "react";

/** How wide each line of it is. */
const lines = (h: HTMLElement): number[] => { const all = document.createRange(); all.selectNodeContents(h); return [...all.getClientRects()].map((r) => r.width); };
/** A last line shorter than this share of the widest is a stub, and so is any other line under the second. */
const STUB = 0.42, THIN = 0.6;

/**
 * What to talk about, in the room three lines of it have, so the record is where it is
 * whatever it says. Every one is the same size, and the handful too long for that are the
 * step under it, in three lines as well (scripts/check-today.mjs `still` puts all of them
 * through it, on every width of phone).
 *
 * The browser breaks it well but for two things: it leaves "by step" under two full lines, or,
 * told to even them out, one word by itself between two. So it is evened out only where that is better.
 */
export function Topic({ children }: { children: string }) {
  const el = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const h = el.current, box = h?.parentElement;
    if (!h || !box) return;
    /* less motion makes every change a transition of 1ms (globals.css), and a size read inside one is the size before it */
    h.style.setProperty("transition", "none", "important");
    const fit = () => {
      h.removeAttribute("data-long");
      h.removeAttribute("data-even");
      const room = box.clientHeight + 1;
      for (const step of ["", "more"]) if (h.offsetHeight > room) h.setAttribute("data-long", step);
      const as = lines(h);
      if (as.length < 2 || as.at(-1)! >= Math.max(...as) * STUB) return;
      h.setAttribute("data-even", "");
      const even = lines(h);
      if (even.length > as.length || Math.min(...even) < Math.max(...even) * THIN) h.removeAttribute("data-even");
    };
    fit();
    /* and again in its own letters, if they come after it does */
    document.fonts?.addEventListener("loadingdone", fit);
    const watch = new ResizeObserver(fit);
    watch.observe(box);
    return () => { document.fonts?.removeEventListener("loadingdone", fit); watch.disconnect(); };
  }, [children]);
  return <h1 ref={el} className="head">{children}</h1>;
}
