"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Strip } from "@/components/ui/Strip";
import { dayKey } from "@/lib/days";
import { GOING_EVENT, beginGoing, going, isOffering, refuse, takeRefused } from "@/lib/going";
import { dropKept, keptTakes, pastMidnight } from "@/lib/kept-take";

/** Let the page settle first. */
const SOON_MS = 1500;
/** Before it asks again for what is still owed. */
const MINUTE_MS = 61_000;
/** How often one that is still being offered back here says so: well inside the minute another tab gives it (lib/recording-delete.ts OFFER_MS). */
const STILL_MS = 25_000;
/** Up for less than this as they moved on, it has not been read. */
const READ_MS = 2000;

const deleting = () => import("@/lib/recording-delete");

/**
 * What was promised to go and has not yet, on every page. Recordings somebody has deleted
 * that the server still has (lib/going.ts) are finished when Ethos opens, when the network
 * is back, and when they come back to it; and one they left part way goes from the phone
 * once it is past its midnight, whichever page is opened first (lib/kept-take.ts). Nothing
 * is said about either: they were told already.
 *
 * What they are told is when the server will not. "Deleted" has been said by then, on a
 * page that has gone, so it is said wherever they are now, on the strip over the tabs. It
 * stands until it is pressed or they leave, as the one for a recording that landed does
 * (components/OutboxRetry.tsx).
 */
export function DeleteOwed() {
  const path = usePathname();
  const [back, setBack] = useState<string[]>([]);
  useEffect(() => {
    let next = 0;
    /* and again in a minute, while anything is: one that was still being offered back is left until then (lib/recording-delete.ts finishOwed) */
    const arm = () => {
      window.clearTimeout(next);
      if (going().length) next = window.setTimeout(finish, MINUTE_MS);
    };
    const finish = () => {
      arm();
      if (document.visibilityState === "hidden" || navigator.onLine === false || !going().length) return;
      void deleting().then((m) => m.finishOwed()).catch(() => {});
    };
    const hear = () => {
      const more = takeRefused();
      if (more.length) setBack((was) => [...new Set([...was, ...more])]);
      arm();
    };
    hear();
    const soon = window.setTimeout(() => {
      finish();
      void keptTakes().then((all) => { for (const t of pastMidnight(all, dayKey(new Date()))) void dropKept(t.id); });
    }, SOON_MS);
    /* the offer stands for as long as they are on its page (components/ui/Toast.tsx), and no other tab finishes it under them */
    const still = window.setInterval(() => { for (const g of going()) if (isOffering(g.id)) beginGoing(g.id, g.sent); }, STILL_MS);
    window.addEventListener("online", finish);
    document.addEventListener("visibilitychange", finish);
    window.addEventListener(GOING_EVENT, hear);
    return () => {
      window.clearInterval(still);
      window.clearTimeout(soon);
      window.clearTimeout(next);
      window.removeEventListener("online", finish);
      document.removeEventListener("visibilitychange", finish);
      window.removeEventListener(GOING_EVENT, hear);
    };
  }, []);

  /* they have moved on: what they had the time to read is not said again */
  const up = useRef(Infinity);
  useEffect(() => () => { if (Date.now() - up.current > READ_MS) setBack([]); up.current = Infinity; }, [path]);

  async function again() {
    const ids = back;
    setBack([]);
    const m = await deleting().catch(() => null);
    for (const id of ids) {
      const r = m ? await m.deleteRecording(id) : null;
      if (!r || (!r.ok && !r.owed)) refuse(id);
    }
  }

  if (!back.length) return null;
  const many = back.length > 1;
  return (
    <Strip
      key={back.join()}
      alert
      stays
      look="refused"
      title={many ? `${back.length} recordings didn’t delete` : "That recording didn’t delete"}
      line={many ? "They’re still in your Log" : "It’s still in your Log"}
      act={{ says: "Try again", onPress: () => void again() }}
      onUp={() => { up.current = Date.now(); }}
      onGone={() => setBack([])}
    />
  );
}
