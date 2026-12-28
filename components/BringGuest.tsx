"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { forgetLeft, leftBehind, type Left } from "@/lib/left-guest";
import type { LeftRecording } from "@/lib/left-recording";
import { phoneAccount } from "@/lib/phone-session";

/** Let the page settle first. */
const SOON_MS = 1500;
/** Before it asks again, and looks again for somewhere to ask them. */
const AGAIN_MS = 20_000;
const LOOK_MS = 1200;
const TRIES = 4;

/** The pages that sign somebody in bring it themselves, and say so in their own words. */
const signing = (path: string) => /^\/(?:auth|signin|signup)(?:\/|$)/.test(path);

const Nothing = () => null;
const FromBefore = dynamic(() => import("@/components/auth/FromBefore").then((m) => m.FromBefore, () => Nothing), { ssr: false });

/**
 * What somebody recorded as a guest, and has not followed them yet to the account they
 * signed in to (lib/bring.ts): asked for each time Ethos opens and when the network is back,
 * until the server has it. When it comes, the strip at the top says so.
 *
 * And one that nobody was told would come, because the account came in a link: they are asked
 * whose it is, once each time Ethos is open, on a page with the tabs, nothing over it and no
 * microphone open. It is shown to them, so it is read first (lib/left-recording.ts); and where
 * there turns out to be nothing, nobody is asked about it. Everybody else pays one look at the
 * phone.
 */
export function BringGuest() {
  const path = usePathname();
  const [whose, setWhose] = useState<{ left: Left; was: LeftRecording | undefined } | null>(null);
  const asked = useRef(false);

  useEffect(() => {
    if (signing(path)) return;
    let live = true, timer = 0, tries = 0;
    const waits = () => leftBehind().some((l) => l.sure && l.to === phoneAccount());
    const go = async () => {
      window.clearTimeout(timer);
      if (!waits() || navigator.onLine === false) return;
      tries += 1;
      await import("@/lib/bring").then((m) => m.bringNow()).catch(() => {});
      if (live && tries < TRIES && waits()) timer = window.setTimeout(go, AGAIN_MS);
    };
    timer = window.setTimeout(go, SOON_MS);
    window.addEventListener("online", go);
    return () => { live = false; window.clearTimeout(timer); window.removeEventListener("online", go); };
  }, [path]);

  useEffect(() => {
    if (asked.current || signing(path)) return;
    let timer = 0, live = true;
    let was: LeftRecording | null | undefined, read = false;
    const look = async () => {
      const one = leftBehind().find((l) => !l.sure && l.to === phoneAccount());
      if (!one) return;
      if (!read) {
        was = await import("@/lib/left-recording").then((m) => m.leftRecording(one)).catch(() => undefined);
        read = true;
        /* nothing of theirs is anywhere, so there is nobody to ask about, and their session does not stay on this phone */
        if (was === null) forgetLeft(one.id);
        if (!live || was === null) return;
      }
      if (!document.querySelector("nav.tabs") || document.querySelector("[data-live], [role='dialog']")) { timer = window.setTimeout(look, LOOK_MS); return; }
      asked.current = true;
      setWhose({ left: one, was: was ?? undefined });
    };
    timer = window.setTimeout(look, SOON_MS);
    return () => { live = false; window.clearTimeout(timer); };
  }, [path]);

  return whose ? <FromBefore left={whose.left} was={whose.was} onClose={() => setWhose(null)} /> : null;
}
