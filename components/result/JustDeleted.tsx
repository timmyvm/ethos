"use client";

/**
 * "Deleted" and "Undo", on the strip over the tabs, for as long as they stay on the page a
 * recording was deleted to: the Log. Its own page is gone by then (app/rep/[id]), so what it left
 * is said where it is missing from, and Undo puts the row back where it was.
 *
 *   <JustDeleted />        one line in the Log, and nothing to hand it
 *
 * Leaving is letting it go: another page, or the phone put away, which may be the last this page
 * ever hears. It is written down already (lib/going.ts), so what is not finished here is finished
 * the next time Ethos is open (components/DeleteOwed.tsx).
 */

import { useEffect, useRef, useState } from "react";
import { UndoToast } from "@/components/ui/Toast";
import { GOING_EVENT, going, isOffering, letGo, refuse, stopGoing } from "@/lib/going";

const offered = (): string | null => going().filter((g) => g.offered && isOffering(g.id)).pop()?.id ?? null;

type Deleting = typeof import("@/lib/recording-delete");
/** What asks the server, fetched as soon as there is something to ask for: a page that is on its way out waits for nothing. */
let held: Deleting | null = null;
const hold = () => (held ? Promise.resolve(held) : import("@/lib/recording-delete").then((m) => (held = m)));
const ask = (m: Deleting, id: string) => void m.deleteRecording(id).then((r) => { if (!r.ok && !r.owed) refuse(id); });
/** The offer is let go of before anything is fetched: with no signal the fetching fails, and what is owed is then done as soon as there is one (components/DeleteOwed.tsx), which leaves alone what a page is still offering back. */
const finish = (id: string) => { letGo(id); if (held) ask(held, id); else void hold().then((m) => ask(m, id)).catch(() => {}); };

/** Left and drawn again in the same moment is not left (a page that is drawn twice as it opens). */
let left = 0;

export function JustDeleted() {
  const [id, setId] = useState<string | null>(null);
  const now = useRef(id);
  now.current = id;
  useEffect(() => {
    window.clearTimeout(left);
    const look = () => setId((was) => {
      const next = offered();
      /* another has been deleted since: the one before it has had its chance */
      if (was && next && next !== was && isOffering(was)) finish(was);
      return next;
    });
    look();
    /* and the strip goes with the offer: asked again as they come back, the server may have done it already, and an Undo would put back a row there is nothing behind */
    const go = () => { if (now.current && isOffering(now.current)) { finish(now.current); setId(null); } };
    const away = () => { if (document.visibilityState === "hidden") go(); };
    window.addEventListener(GOING_EVENT, look);
    window.addEventListener("pagehide", go);
    document.addEventListener("visibilitychange", away);
    return () => {
      window.removeEventListener(GOING_EVENT, look);
      window.removeEventListener("pagehide", go);
      document.removeEventListener("visibilitychange", away);
      left = window.setTimeout(go);
    };
  }, []);
  useEffect(() => { if (id) void hold().catch(() => {}); }, [id]);
  if (!id) return null;
  /* it is off this phone, and only a network can take it off ours */
  return <UndoToast key={id} message="Deleted" line={navigator.onLine === false ? "Our copy goes when you’re online" : undefined} onUndo={() => { stopGoing(id); setId(null); }} onDone={() => { finish(id); setId(null); }} />;
}
