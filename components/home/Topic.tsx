"use client";

import { useLayoutEffect, useRef } from "react";
import { fitTopic } from "@/lib/topic-lines";

/**
 * What to talk about, in the room three lines of it have, so the record is where it is
 * whatever it says. Every one is the same size, and the handful too long for that are the
 * step under it, in three lines as well (scripts/check-today.mjs `still` puts all of them
 * through it, on every width of phone).
 *
 * How big it is, and whether its lines are evened out, is lib/topic-lines.ts: the recorder has the
 * same topic on lines that break in the same places, so it goes over there as one block.
 */
export function Topic({ children }: { children: string }) {
  const el = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const h = el.current, box = h?.parentElement;
    if (!h || !box) return;
    /* less motion makes every change a transition of 1ms (globals.css), and a size read inside one is the size before it */
    h.style.setProperty("transition", "none", "important");
    const fit = () => fitTopic(h);
    fit();
    /* and again in its own letters, if they come after it does */
    document.fonts?.addEventListener("loadingdone", fit);
    const watch = new ResizeObserver(fit);
    watch.observe(box);
    return () => { document.fonts?.removeEventListener("loadingdone", fit); watch.disconnect(); };
  }, [children]);
  return <h1 ref={el} className="head">{children}</h1>;
}
