"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DURATION } from "@/lib/motion";
import { useOnline } from "@/lib/use-online";

/** Long enough to read twice. */
const OFFLINE_NOTE_MS = 5000;
/** Before it looks again for somewhere to say it. */
const AGAIN_MS = 1200;

/**
 * The connection has gone. It is said once, on the strip over the tabs where
 * everything that happens without somebody is said, and it leaves by itself:
 * the app still opens (public/sw.js), and what they record is kept
 * (lib/rep-outbox.ts), so there is nothing for them to do about it.
 *
 * Only on a screen with the tab bar, which it comes out from behind, and never over
 * another strip or an open microphone. The recorder and the games say it themselves,
 * where it stops something. It waits for one if it has to, and says nothing if the
 * connection is back by then. Coming back is not news.
 */
export function OfflineNote() {
  const online = useOnline();
  const path = usePathname();
  const told = useRef(false);
  const [shown, setShown] = useState<"up" | "leaving" | null>(null);

  useEffect(() => {
    if (online) {
      told.current = false;
      setShown(null);
      return;
    }
    if (told.current) return;
    let id = 0;
    const say = () => {
      const free = document.querySelector("nav.tabs") && !document.querySelector("[data-live], [role='dialog'], .toast-dock .toast");
      if (!free) { id = window.setTimeout(say, AGAIN_MS); return; }
      told.current = true;
      setShown("up");
    };
    id = window.setTimeout(say, 400);
    return () => window.clearTimeout(id);
  }, [online, path]);

  /* and it does not follow anybody to a screen without one, where it would lie over the key */
  useEffect(() => { if (!document.querySelector("nav.tabs")) setShown(null); }, [path]);

  useEffect(() => {
    if (!shown) return;
    const id = window.setTimeout(() => setShown(shown === "up" ? "leaving" : null), shown === "up" ? OFFLINE_NOTE_MS : DURATION.base);
    return () => window.clearTimeout(id);
  }, [shown]);

  /* The status is on the page before the line is, or a screen reader would not say it. */
  return (
    <div className="toast-dock" role="status" data-offline-note="">
      {shown ? <div className="toast" data-note="" data-leaving={shown === "leaving" || undefined}><span className="toast-text">You’re offline. What you record is kept here until you’re back.</span></div> : null}
    </div>
  );
}
