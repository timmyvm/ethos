"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * The foot of a page that scrolls and has one key of its own: a lesson, the
 * tester's door. It sticks to the bottom on the ground's own colour, so the page
 * runs under it and the key never moves, and it stands where every key in the app
 * does, 50 from the bottom of the phone (DESIGN.md, section 5). A flow has its own
 * (components/press/Flow.tsx).
 *
 * It reaches out over the gutter by itself, so a page drops it in as the last thing
 * in its column. `mt-auto` takes it down to the foot of a page that is shorter than
 * the phone.
 *
 *   hairline="under"  the rule is there only while something runs under it
 *   sticky={false}    at the foot of a short page, and after everything on a long
 *                     one, for a key that must come after what is above it: nobody
 *                     agrees to a consent whose last line they cannot see yet
 */
export function FooterShelf({
  children,
  hairline = true,
  sticky = true,
}: {
  children: ReactNode;
  hairline?: boolean | "under";
  sticky?: boolean;
}) {
  const [under, setUnder] = useState(false);
  const watches = hairline === "under";
  useEffect(() => {
    if (!watches) return;
    const page = document.documentElement;
    const look = () => setUnder(page.scrollHeight - window.innerHeight - window.scrollY > 1);
    const watch = new ResizeObserver(look);
    watch.observe(document.body);
    window.addEventListener("scroll", look, { passive: true });
    look();
    return () => { watch.disconnect(); window.removeEventListener("scroll", look); };
  }, [watches]);
  return (
    <div
      /* The floor scripts/check-gaps.mjs measures the last band to. */
      data-footer-shelf=""
      data-shelf=""
      data-ruled={watches && under ? "" : undefined}
      className={`${sticky ? "sticky bottom-0 z-10" : ""} -mx-4 mt-auto bg-ground px-4 pt-4 pb-[calc(16px+var(--safe-b))] ${
        hairline === true ? "border-t border-edge" : watches ? "border-t border-transparent data-ruled:border-edge" : ""
      }`}
    >
      {children}
    </div>
  );
}
