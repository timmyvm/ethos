"use client";

/**
 * Every number: all of the recording, pulled up over its score and never pushed at anybody. It is
 * the page the Log opens on it (components/RepResult.tsx), so nothing in it is anywhere else the
 * second time somebody looks.
 *
 * The kit's long sheet (components/ui/SheetPage.tsx): its name and its cross stay where they are at
 * every height, and the rest goes under them. The recording's one <audio> stays on the page under it.
 */

import { useEffect, useRef, type ReactNode } from "react";
import { SheetPage } from "@/components/ui/SheetPage";

/** Its head, the dialog's name, and the key that opens it: one string, so every open is filed under one label (lib/tester-collect.ts tapOf). */
export const SHEET_NAME = "Every number";

export function Every({ at = null, onClose, children }: { /** open on the words, for somebody who asked to read all of it */ at?: "said" | null; onClose: () => void; children: ReactNode }) {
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
    <SheetPage id="every" look="every-number" label={SHEET_NAME} title={SHEET_NAME} onClose={onClose}>
      <div ref={parts} className="every-one">{children}</div>
    </SheetPage>
  );
}
