"use client";

import { useLinkStatus } from "next/link";
import { useEffect, useRef } from "react";

/** A page that is here sooner than this was never on its way. */
const LATE_MS = 300;

/**
 * Inside a link that is pressed. While the page it opens is still on its way it
 * says so on the link (`data-coming`), and the press holds it down for as long as
 * that is true (engine.ts): the band stays lit and the words stay as dark as they
 * were, because a row that goes pale is a row that cannot be pressed. After 300ms
 * (`data-late`) three dots stand where its mark was, and in a key where its word was
 * (app/globals.css `.coming`). It goes last in the link, or, in a picture key, in the line its fact is on.
 */
export function Coming() {
  const { pending } = useLinkStatus();
  const here = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const link = here.current?.closest("a");
    if (!pending || !link) return;
    link.setAttribute("data-coming", "");
    const id = window.setTimeout(() => link.setAttribute("data-late", ""), LATE_MS);
    return () => { window.clearTimeout(id); link.removeAttribute("data-coming"); link.removeAttribute("data-late"); };
  }, [pending]);
  return <span ref={here} className="coming" aria-hidden="true"><i /><i /><i /></span>;
}
