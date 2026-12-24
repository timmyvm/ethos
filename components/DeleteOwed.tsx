"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Key } from "@/components/press/Key";
import { dayKey } from "@/lib/days";
import { GOING_EVENT, going, refuse, takeRefused } from "@/lib/going";
import { dropKept, keptTakes, pastMidnight } from "@/lib/kept-take";

/** Let the page settle first. */
const SOON_MS = 1500;
/** Before it asks again for what is still owed. */
const MINUTE_MS = 61_000;
/** Before it looks again for somewhere to say it. */
const AGAIN_MS = 1200;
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
 * (components/OutboxRetry.tsx). Never over an open mic, a sheet or another strip.
 */
export function DeleteOwed() {
  const path = usePathname();
  const [back, setBack] = useState<string[]>([]);
  const [free, setFree] = useState(false);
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
    window.addEventListener("online", finish);
    document.addEventListener("visibilitychange", finish);
    window.addEventListener(GOING_EVENT, hear);
    return () => {
      window.clearTimeout(soon);
      window.clearTimeout(next);
      window.removeEventListener("online", finish);
      document.removeEventListener("visibilitychange", finish);
      window.removeEventListener(GOING_EVENT, hear);
    };
  }, []);

  const any = back.length > 0;
  useEffect(() => {
    setFree(false);
    if (!any) return;
    let id = 0, up = Infinity;
    const look = () => {
      if (document.querySelector("nav.tabs") && !document.querySelector("[data-live], [role='dialog'], .toast-dock .toast")) {
        up = Date.now();
        return setFree(true);
      }
      id = window.setTimeout(look, AGAIN_MS);
    };
    id = window.setTimeout(look, 400);
    return () => { window.clearTimeout(id); if (Date.now() - up > READ_MS) setBack([]); };
  }, [any, path]);

  async function again() {
    const ids = back;
    setBack([]);
    const m = await deleting().catch(() => null);
    for (const id of ids) {
      const r = m ? await m.deleteRecording(id) : null;
      if (!r || (!r.ok && !r.owed)) refuse(id);
    }
  }

  if (!any || !free) return null;
  return (
    <div className="toast-dock">
      <div role="alert" className="toast" data-delete-refused="">
        <span className="toast-text">{back.length > 1 ? `${back.length} recordings didn’t delete. They’re still in your Log.` : "That recording didn’t delete. It’s still in your Log."}</span>
        <Key tone="plain" size="s" onClick={() => void again()}>Try again</Key>
      </div>
    </div>
  );
}
