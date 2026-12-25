"use client";

import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import { Key } from "@/components/press/Key";
import { useOverlayClose } from "@/components/ui/Overlay";
import { SheetPage } from "@/components/ui/SheetPage";
import { Skeleton } from "@/components/ui/Skeleton";

/** Before this nobody was kept waiting, and nothing is said about it (app/globals.css `--skeleton-wait`). */
const WAIT_MS = 300;

/** What is known of the sheet before its code is here: the ground it stands on, and what it is called. */
interface Ahead {
  label?: string;
  className?: string;
  coloured?: boolean;
}

/**
 * A sheet whose code is fetched apart from the page that opens it (#508). Where that takes longer than
 * nobody would notice, the sheet comes up all the same, with dots where its words will be and its key
 * down with the three of something that is working, and what comes takes their place on the sheet that
 * is already there (Overlay.tsx).
 *
 * And where the code cannot be had, because the signal has gone or a deploy took the file away, that
 * same sheet says so. A lazy component throws there: the page under it went down with whatever was on
 * it, and since a lazy component remembers, no press could bring it up again. This asks each time it is
 * opened, again at Try again, and by itself when the signal is back. Where the file has gone for good
 * only a fresh page knows its new name, so a second miss with a signal loads one.
 */
export function late<P extends { onClose: () => void }>(load: () => Promise<ComponentType<P>>, ahead: Ahead = {}): ComponentType<P> {
  let here: ComponentType<P> | null = null;
  return function Late(props: P) {
    const [Sheet, setSheet] = useState<ComponentType<P> | null>(() => here);
    const [at, setAt] = useState<"soon" | "coming" | "missing">("soon");
    const live = useRef(true);
    const ask = useCallback(() => load().then((it) => {
      here = it;
      if (live.current) setSheet(() => it);
      return true;
    }, () => false), []);
    useEffect(() => {
      live.current = true;
      if (here) return;
      const slow = window.setTimeout(() => setAt((is) => (is === "soon" ? "coming" : is)), WAIT_MS);
      void ask().then((came) => { if (!came && live.current) setAt("missing"); });
      return () => { live.current = false; window.clearTimeout(slow); };
    }, [ask]);
    if (Sheet) return <Sheet {...props} />;
    return at === "soon" ? null : <Coming {...ahead} missing={at === "missing"} onAgain={ask} onClose={props.onClose} />;
  };
}

function Coming({ missing, onAgain, onClose, label, className, coloured }: Ahead & { missing: boolean; onAgain: () => Promise<boolean>; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const go = coloured ? "card" : "go";
  const again = useCallback(async () => {
    setBusy(true);
    if (await onAgain()) return;
    if (navigator.onLine !== false) return window.location.reload();
    setOffline(true);
    setBusy(false);
  }, [onAgain]);
  useEffect(() => {
    if (!missing) return;
    setOffline(navigator.onLine === false);
    const back = () => void again();
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [missing, again]);
  if (!missing) {
    return (
      <SheetPage id="coming" label={label ?? "On its way"} title={<Skeleton now type="text-title" lines={[196]} />} look="coming" className={className} coloured={coloured} onClose={onClose} foot={<Key tone={go} busy>One moment</Key>}>
        <Skeleton now type="text-read" lines={["92%", "78%", "56%"]} />
      </SheetPage>
    );
  }
  const title = offline ? "That needs a signal" : "That didn’t open";
  return (
    <SheetPage id="never-came" label={label ?? title} title={title} say={title} cross={false} look="never-came" className={className} coloured={coloured} onClose={onClose} foot={<><Key tone={go} busy={busy} onClick={() => void again()}>Try again</Key><NotNow onClose={onClose} /></>}>
      <p className="text-body text-ink-2">{offline ? "It opens by itself when you’re online." : "Nothing’s lost."}</p>
    </SheetPage>
  );
}

function NotNow({ onClose }: { onClose: () => void }) {
  return <Key tone="quiet" onClick={useOverlayClose(onClose)}>Not now</Key>;
}
