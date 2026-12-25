"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Strip } from "@/components/ui/Strip";
import { forgetTries } from "@/lib/again";
import { saidYes } from "@/lib/ai-consent";
import { NO_SIGNAL_MS } from "@/lib/load";
import { useOnline } from "@/lib/use-online";

/** A page has said it by now, if it is going to: Today and the Log read what is waiting first, and one that could not open gives up on its read (lib/load.ts). */
const SOON_MS = NO_SIGNAL_MS + 900;
/** And one that takes longer than that is looked for while the strip is up. */
const LOOK_MS = 300;
/** Something on the page says it: the row or the box of the recording that waits, or a page that could not open. */
const saidHere = () => !!document.querySelector("[data-says=\"offline\"]");

/**
 * The connection has gone. It is said once, on the strip over the tabs, and leaves by
 * itself: the app still opens (public/sw.js), and what they record is kept
 * (lib/rep-outbox.ts), so there is nothing for them to do about it. That it sends itself
 * is only said to somebody it is true of: without their yes to the two services it is kept,
 * and waits for them (lib/ai-consent.ts). Coming back is not news.
 *
 * Only where nothing on the page says it better. What waits says so itself, and so does
 * a page that needs a signal.
 */
export function OfflineNote() {
  const online = useOnline();
  const path = usePathname();
  const told = useRef(false);
  const [shown, setShown] = useState(false);
  /* there is a signal again, or the page has come to say it itself */
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (online) { told.current = false; setDone(true); return; }
    /* once, however it was said */
    const id = window.setTimeout(() => {
      if (!told.current && !saidHere()) { setDone(false); setShown(true); }
      told.current = true;
    }, SOON_MS);
    return () => window.clearTimeout(id);
  }, [online, path]);

  useEffect(() => {
    if (!shown || done) return;
    const id = window.setInterval(() => { if (saidHere()) setDone(true); }, LOOK_MS);
    return () => window.clearInterval(id);
  }, [shown, done]);

  /* they have left the page: what did not load there is opened for the first time again (lib/again.ts) */
  useEffect(() => forgetTries, [path]);

  return shown ? <Strip look="offline" title="You’re offline, but talk anyway" line={saidYes() ? "It sends itself when you’re online" : "It’s kept on this phone"} done={done} onGone={() => setShown(false)} /> : null;
}
