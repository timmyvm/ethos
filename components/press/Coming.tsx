"use client";

import { useLinkStatus } from "next/link";
import { useEffect, useRef } from "react";

/**
 * Inside a link that is pressed. While the page it opens is still on its way it
 * says so on the link (`data-coming`), and the press holds it down for as long as
 * that is true (engine.ts) and lets it breathe, as anything still loading does.
 * On a slow signal a row lit, went dark after a second and said nothing more,
 * which is what a press that did not take looks like.
 */
export function Coming() {
  const { pending } = useLinkStatus();
  const here = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const link = here.current?.closest("a");
    if (!pending || !link) return;
    link.setAttribute("data-coming", "");
    return () => link.removeAttribute("data-coming");
  }, [pending]);
  return <span ref={here} hidden />;
}
