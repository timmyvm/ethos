"use client";

/**
 * What made the score, pulled up over it and never pushed at anybody: a row for each thing behind it,
 * the one to work on first, and then what they said. It is the page the Log opens on the same
 * recording (components/RepResult.tsx), so nothing in it is anywhere else the second time somebody looks.
 *
 * The kit's long sheet (components/ui/SheetPage.tsx): its name and its cross stay where they are at
 * every height, and the rest goes under them. The recording's one <audio> stays on the page under it.
 */

import { useEffect, useRef, type ReactNode } from "react";
import { SheetPage } from "@/components/ui/SheetPage";

/** Its head, the dialog's name, and the key that opens it: "What made 746", and where there is no score, what it is all the same. */
export const sheetName = (score: number | null): string => (score === null ? "What I counted" : `What made ${score}`);

export function Every({ name, at = null, onClose, children }: { name: string;  /** open on the words, for somebody who asked to read all of it */ at?: "said" | null; onClose: () => void; children: ReactNode }) {
  const parts = useRef<HTMLDivElement>(null);
  /* A frame later: the sheet has taken the focus by then, and that puts it at its top. */
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const scroll = parts.current?.parentElement;
      const to = at ? parts.current?.querySelector<HTMLElement>(`[data-${at}]`) : null;
      if (to && scroll) scroll.scrollTop += to.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 8;
    });
    return () => cancelAnimationFrame(id);
  }, [at]);
  return (
    <SheetPage id="every" look="every-number" label={name} title={name} onClose={onClose}>
      <div ref={parts} className="every-one">{children}</div>
    </SheetPage>
  );
}
